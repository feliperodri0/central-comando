import type { Database } from './database';
import { RemoteError, type Position, type Remote, type RemoteRow } from './remote';
import { COLUMNS, SCHEMA, TABLES, type Table, type Tables, type Value } from './schema';

export type Change = {
  [T in Table]: { table: T; id: string; values?: Partial<Omit<Tables[T], 'id'>>; deleted?: true };
}[Table];
export type Problem = { table: Table; id: string; message: string };
export type Status = { state: 'idle' | 'syncing' | 'offline'; pending: number; problems: Problem[] };

export type Sync = {
  /** Saves every change, or none, and queues them to be sent. */
  write(changes: Change[]): void;
  /** Sends the queue and then receives what changed. Never rejects: see `status`. */
  syncNow(): Promise<void>;
  status(): Status;
  /** Erases the data on this device, including what is still queued. Ignores a sync already running. */
  clear(): void;
  /** Drops a sync already running and keeps the data and the queue. A later `syncNow` starts over. */
  stop(): void;
  /** Called after any change to the data or to the status. */
  subscribe(listener: () => void): () => void;
};

type Options = { db: Database; remote: Remote; now?: () => number };

const PAGE_SIZE = 500;
const PUSH_SIZE = 200;
/** Concurrent server transactions can become visible out of order, so each pull looks back a little. */
const OVERLAP_MS = 60_000;

const toSqlite = (value: Value | boolean | undefined): Value =>
  typeof value === 'boolean' ? Number(value) : (value ?? null);

class Stopped extends Error {}

export function createSync({ db, remote, now = Date.now }: Options): Sync {
  db.exec(SCHEMA);

  const listeners = new Set<() => void>();
  let state: Status['state'] = 'idle';
  let snapshot: Status | null = null;
  let running: Promise<void> | null = null;
  let again = false;
  let generation = 0;
  let roundGeneration = 0;
  /** Divides the size of each request after a timeout, so a slow network can still finish one in time. */
  let shrink = 1;

  /** Waits for the server, and stops the sync if it was told to meanwhile. */
  const reply = async <T>(request: Promise<T>): Promise<T> => {
    try {
      return await request;
    } finally {
      // A refusal must end the round too, or it would go on with whoever is signed in now.
      if (roundGeneration !== generation) throw new Stopped();
    }
  };

  const changed = () => {
    snapshot = null;
    listeners.forEach((listener) => listener());
  };

  const find = (table: Table, id: string) =>
    db.all<Record<string, Value>>(`select * from ${table} where id = ?`, [id])[0];

  const isQueued = (table: Table, id: string) =>
    db.all('select 1 from outbox where table_name = ? and row_id = ?', [table, id]).length > 0;

  const store = (table: Table, row: Record<string, Value | boolean>) => {
    const columns = ['id', ...Object.keys(COLUMNS[table]), 'edited_at', 'deleted_at'];
    const updates = columns.slice(1).map((column) => `${column} = excluded.${column}`);
    db.run(
      `insert into ${table} (${columns.join(', ')}) values (${columns.map(() => '?').join(', ')})
       on conflict (id) do update set ${updates.join(', ')}`,
      columns.map((column) => toSqlite(row[column])),
    );
  };

  const write = (changes: Change[]) => {
    db.transaction(() => {
      for (const { table, id, values, deleted } of changes) {
        const current = find(table, id);
        // A slow clock must not make this edit look older than the one it replaces.
        const editedAt = Math.max(now(), current ? Date.parse(String(current.edited_at)) + 1 : 0);
        const timestamp = new Date(editedAt).toISOString();
        store(table, {
          ...COLUMNS[table],
          deleted_at: null,
          ...current,
          ...values,
          ...(deleted ? { deleted_at: timestamp } : {}),
          id,
          edited_at: timestamp,
        });
        db.run(
          `insert into outbox (table_name, row_id, error) values (?, ?, null)
           on conflict (table_name, row_id) do update set error = null`,
          [table, id],
        );
      }
    });
    changed();
  };

  const toRemote = (table: Table, row: Record<string, Value>): RemoteRow =>
    ({ ...row, ...(table === 'items' ? { done: row.done === 1 } : {}) }) as RemoteRow;

  /** Takes a sent row off the queue, unless it was edited again while it was being sent. */
  const settle = (table: Table, sent: RemoteRow, kept: RemoteRow) => {
    if (find(table, sent.id)?.edited_at !== sent.edited_at) return;
    store(table, kept);
    db.run('delete from outbox where table_name = ? and row_id = ?', [table, sent.id]);
  };

  const send = async (table: Table, rows: RemoteRow[]) => {
    const kept = new Map((await reply(remote.upsert(table, rows))).map((row) => [row.id, row]));
    const ignored = rows.filter((row) => !kept.has(row.id)).map((row) => row.id);
    if (ignored.length > 0) {
      for (const row of await reply(remote.fetchByIds(table, ignored))) kept.set(row.id, row);
    }
    db.transaction(() => {
      for (const row of rows) {
        const result = kept.get(row.id);
        if (result) settle(table, row, result);
      }
    });
  };

  const push = async (table: Table) => {
    const queued = db
      .all<Record<string, Value>>(
        `select t.* from ${table} t join outbox o on o.table_name = ? and o.row_id = t.id order by t.edited_at, t.id`,
        [table],
      )
      .map((row) => toRemote(table, row));

    const size = Math.ceil(PUSH_SIZE / shrink);
    for (let start = 0; start < queued.length; start += size) {
      const batch = queued.slice(start, start + size);
      try {
        await send(table, batch);
      } catch (error) {
        if (!(error instanceof RemoteError) || error.kind !== 'rejected') throw error;
        for (const row of batch) await sendAlone(table, row);
      }
    }
  };

  const sendAlone = async (table: Table, row: RemoteRow) => {
    try {
      await send(table, [row]);
    } catch (error) {
      if (!(error instanceof RemoteError) || error.kind !== 'rejected') throw error;
      if (find(table, row.id)?.edited_at !== row.edited_at) return;
      db.run('update outbox set error = ? where table_name = ? and row_id = ?', [error.message, table, row.id]);
    }
  };

  const pull = async (table: Table) => {
    const [saved] = db.all<{ server_updated_at: string }>(
      'select server_updated_at from cursors where table_name = ?',
      [table],
    );
    let after: Position | null = saved
      ? { server_updated_at: new Date(Date.parse(saved.server_updated_at) - OVERLAP_MS).toISOString(), id: '' }
      : null;
    const size = Math.ceil(PAGE_SIZE / shrink);
    for (;;) {
      const rows = await reply(remote.fetchAfter(table, after, size));
      const last = rows.at(-1);
      if (!last) return;
      db.transaction(() => {
        for (const row of rows) {
          // A queued row is newer here. The server decides when it is sent.
          if (!isQueued(table, row.id)) store(table, row);
        }
        if (!saved || Date.parse(last.server_updated_at) > Date.parse(saved.server_updated_at)) {
          db.run(
            `insert into cursors (table_name, server_updated_at) values (?, ?)
             on conflict (table_name) do update set server_updated_at = excluded.server_updated_at`,
            [table, last.server_updated_at],
          );
        }
      });
      if (rows.length < size) return;
      after = { server_updated_at: last.server_updated_at, id: last.id };
    }
  };

  const round = async () => {
    for (const table of TABLES) await push(table);
    for (const table of TABLES) await pull(table);
  };

  const run = async () => {
    state = 'syncing';
    changed();
    do {
      again = false;
      state = 'syncing';
      roundGeneration = generation;
      try {
        await round();
        state = 'idle';
        shrink = 1;
      } catch (error) {
        if (!(error instanceof RemoteError || error instanceof Stopped)) console.error('Sync failed', error);
        state = error instanceof Stopped ? 'idle' : 'offline';
        if (error instanceof RemoteError && error.kind === 'timeout') shrink = Math.min(shrink * 2, PUSH_SIZE);
      }
      // Asked again meanwhile: an edit was made, or the network came back during a failure.
    } while (again);
    running = null;
    changed();
  };

  const stop = () => {
    generation += 1;
    again = false;
  };

  return {
    write,
    stop,
    syncNow: () => {
      if (running) {
        again = true;
        return running;
      }
      running = run();
      return running;
    },
    status: () => {
      if (!snapshot) {
        const queued = db.all<{ table_name: Table; row_id: string; error: string | null }>(
          'select table_name, row_id, error from outbox order by rowid',
        );
        const problems = queued.flatMap(({ table_name, row_id, error }) =>
          error === null ? [] : [{ table: table_name, id: row_id, message: error }],
        );
        snapshot = { state, pending: queued.length, problems };
      }
      return snapshot;
    },
    clear: () => {
      stop();
      db.transaction(() => {
        for (const table of [...TABLES, 'outbox', 'cursors']) db.run(`delete from ${table}`);
      });
      changed();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
