import { RemoteError, type PulledRow, type Remote, type RemoteRow } from '@/sync/remote';
import { COLUMNS, type Table } from '@/sync/schema';

const PARENT = { profiles: null, topics: null, pages: ['topics', 'topic_id'], items: ['pages', 'page_id'] } as const;

/** Follows the rules of the real tables: latest edit wins, parents must exist, names cannot be blank. */
export function createFakeRemote(now: () => number = Date.now) {
  const tables: Record<Table, Map<string, PulledRow>> = { topics: new Map(), pages: new Map(), items: new Map(), profiles: new Map() };
  const requests: { kind: string; table: Table; ids: string[] }[] = [];
  let online = true;
  let loseNextReply = false;
  let clock = 0;

  const stamp = () => new Date(now() + ++clock).toISOString();
  const connect = (kind: string, table: Table, ids: string[] = []) => {
    if (!online) throw new RemoteError('unavailable', 'offline');
    requests.push({ kind, table, ids });
  };
  const check = (table: Table, row: RemoteRow) => {
    if (table === 'profiles') {
      if (String(row.name).length > 30) throw new RemoteError('rejected', 'check constraint');
      return;
    }
    const label = table === 'items' ? row.title : row.name;
    if (!String(label ?? '').trim()) throw new RemoteError('rejected', 'check constraint');
    const parent = PARENT[table];
    if (parent && !tables[parent[0]].has(String(row[parent[1]]))) throw new RemoteError('rejected', 'foreign key');
  };
  const save = (table: Table, row: RemoteRow) => {
    const saved = { ...tables[table].get(row.id), ...row, server_updated_at: stamp() } as PulledRow;
    tables[table].set(row.id, saved);
    return saved;
  };

  const remote: Remote = {
    async upsert(table, rows) {
      connect('upsert', table, rows.map((row) => row.id));
      rows.forEach((row) => check(table, row));
      const kept = rows
        .filter((row) => {
          const current = tables[table].get(row.id);
          return !current || Date.parse(row.edited_at) > Date.parse(current.edited_at);
        })
        .map((row) => save(table, row));
      if (loseNextReply) {
        loseNextReply = false;
        throw new RemoteError('unavailable', 'connection lost');
      }
      return kept;
    },
    async fetchByIds(table, ids) {
      connect('fetchByIds', table, ids);
      return ids.flatMap((id) => tables[table].get(id) ?? []);
    },
    async fetchAfter(table, after, limit) {
      connect('fetchAfter', table);
      const key = (row: { server_updated_at: string; id: string }) => `${row.server_updated_at} ${row.id}`;
      return [...tables[table].values()]
        .sort((a, b) => (key(a) < key(b) ? -1 : 1))
        .filter((row) => !after || key(row) > key(after))
        .slice(0, limit);
    },
  };

  return {
    remote,
    requests,
    row: (table: Table, id: string) => tables[table].get(id),
    /** An edit made on another device that already reached the server. */
    edit: (table: Table, row: Partial<RemoteRow> & { id: string; edited_at: string }) =>
      save(table, { ...COLUMNS[table], deleted_at: null, ...tables[table].get(row.id), ...row } as RemoteRow),
    setOnline: (value: boolean) => {
      online = value;
    },
    loseNextReply: () => {
      loseNextReply = true;
    },
  };
}
