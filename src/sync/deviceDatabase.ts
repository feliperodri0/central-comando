import { openDatabaseSync } from 'expo-sqlite';

import type { Database } from './database';

/** Each account has its own file, so one never sees what another left on the device. */
export function openDeviceDatabase(accountId: string): Database {
  const db = openDatabaseSync(`conta-${accountId}.db`);
  return {
    exec: (sql) => db.execSync(sql),
    run: (sql, params = []) => void db.runSync(sql, params),
    all: <Row>(sql: string, params: (string | number | null)[] = []) => db.getAllSync<Row>(sql, params),
    transaction: (task) => db.withTransactionSync(task),
    close: () => db.closeSync(),
  };
}
