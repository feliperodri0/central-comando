import type { SupabaseClient } from '@supabase/supabase-js';

import { RemoteError, type PulledRow, type Remote, type RemoteRow } from './remote';
import { COLUMNS, type Table } from './schema';

type Reply = { data: unknown; error: { message: string } | null; status: number };

/** Statuses that say nothing about the data: no network, expired access, timeout, rate limit. */
const TEMPORARY = [0, 401, 408, 429];

const TIMEOUT_MS = 30_000;

/** React Native sets no time limit, and a dead connection would hold the sync forever. */
async function withTimeout<T>(task: Promise<T>, limit: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new RemoteError('timeout', 'no reply in time')), limit);
  });
  try {
    return await Promise.race([task, expired]);
  } finally {
    clearTimeout(timer);
  }
}

const columnsOf = (table: Table) =>
  ['id', ...Object.keys(COLUMNS[table]), 'edited_at', 'deleted_at', 'server_updated_at'].join(',');

export function createSupabaseRemote(
  client: SupabaseClient,
  isOnline: () => Promise<boolean>,
  timeout = TIMEOUT_MS,
): Remote {
  const attempt = async <Row>(send: () => PromiseLike<Reply>): Promise<Row[]> => {
    // Without this check an expired session would be retried for up to 30 seconds.
    if (!(await isOnline())) throw new RemoteError('unavailable', 'offline');
    let reply: Reply;
    try {
      reply = await send();
    } catch (error) {
      throw new RemoteError('unavailable', String(error));
    }
    if (reply.error) {
      const temporary = TEMPORARY.includes(reply.status) || reply.status >= 500;
      throw new RemoteError(temporary ? 'unavailable' : 'rejected', reply.error.message);
    }
    return (reply.data ?? []) as Row[];
  };
  const request = <Row>(send: () => PromiseLike<Reply>) => withTimeout(attempt<Row>(send), timeout);

  return {
    upsert: (table, rows) =>
      request<RemoteRow>(() => client.from(table).upsert(rows, { onConflict: 'id' }).select(columnsOf(table))),
    fetchByIds: (table, ids) => request<RemoteRow>(() => client.from(table).select(columnsOf(table)).in('id', ids)),
    fetchAfter: (table, after, limit) =>
      request<PulledRow>(() => {
        const query = client.from(table).select(columnsOf(table));
        const filtered = !after
          ? query
          : after.id
            ? query.or(
                `server_updated_at.gt."${after.server_updated_at}",and(server_updated_at.eq."${after.server_updated_at}",id.gt.${after.id})`,
              )
            : query.gte('server_updated_at', after.server_updated_at);
        return filtered.order('server_updated_at').order('id').limit(limit);
      }),
  };
}
