import type { Database } from '@/sync/database';

/** Opens a real SQLite database with Node. Pass a path to reopen the same data later. */
export function openTestDatabase(path = ':memory:'): Database {
  const { DatabaseSync } = jest.requireActual('node:sqlite');
  const db = new DatabaseSync(path);
  return {
    exec: (sql) => db.exec(sql),
    run: (sql, params = []) => void db.prepare(sql).run(...params),
    all: (sql, params = []) => db.prepare(sql).all(...params),
    transaction: (task) => {
      db.exec('begin');
      try {
        task();
        db.exec('commit');
      } catch (error) {
        db.exec('rollback');
        throw error;
      }
    },
    close: () => db.close(),
  };
}
