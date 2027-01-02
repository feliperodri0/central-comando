import type { Table, Value } from './schema';

export type RemoteRow = { id: string; edited_at: string; deleted_at: string | null } & Record<string, Value | boolean>;
export type PulledRow = RemoteRow & { server_updated_at: string };
export type Position = { server_updated_at: string; id: string };

/** `unavailable` and `timeout` can work later without changes; `rejected` needs the person to change the data. */
export class RemoteError extends Error {
  constructor(
    readonly kind: 'unavailable' | 'timeout' | 'rejected',
    message: string,
  ) {
    super(message);
  }
}

export type Remote = {
  /** Returns only the rows the server kept. A row older than the server's is left out. */
  upsert(table: Table, rows: RemoteRow[]): Promise<RemoteRow[]>;
  fetchByIds(table: Table, ids: string[]): Promise<RemoteRow[]>;
  /** Rows after a position, ordered by `server_updated_at` and then `id`. */
  fetchAfter(table: Table, after: Position | null, limit: number): Promise<PulledRow[]>;
};
