import type { Value } from './schema';

/** The small part of SQLite the app needs, so tests can run on Node's own SQLite. */
export type Database = {
  exec(sql: string): void;
  run(sql: string, params?: Value[]): void;
  all<Row>(sql: string, params?: Value[]): Row[];
  transaction(task: () => void): void;
  close(): void;
};
