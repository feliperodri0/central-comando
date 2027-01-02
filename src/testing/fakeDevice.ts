import type { Database } from '@/sync/database';

import { createFakeRemote } from './fakeRemote';
import { openTestDatabase } from './memoryDatabase';

const databases = new Map<string, Database>();

/** What the phone and the server hold while a test runs. Replaces SQLite, the network and the data API. */
export const fakeDevice = {
  server: createFakeRemote(),
  get remote() {
    return this.server.remote;
  },
  /** Secret theme images saved on the phone. */
  images: {} as Record<string, string>,
  imagesAvailable: true,
  /** Keeps the image download waiting until it resolves. */
  imagesArrive: Promise.resolve(),
  imagesCanBeDeleted: true,
  networkListeners: new Set<(state: { isConnected: boolean }) => void>(),
  setOnline(online: boolean) {
    this.server.setOnline(online);
    this.networkListeners.forEach((listener) => listener({ isConnected: online }));
  },
};

export function databaseFor(accountId: string): Database {
  const db = databases.get(accountId) ?? openTestDatabase();
  databases.set(accountId, db);
  return db;
}

export function resetFakeDevice() {
  databases.clear();
  fakeDevice.networkListeners.clear();
  fakeDevice.images = {};
  fakeDevice.imagesAvailable = true;
  fakeDevice.imagesArrive = Promise.resolve();
  fakeDevice.imagesCanBeDeleted = true;
  fakeDevice.server = createFakeRemote();
}
