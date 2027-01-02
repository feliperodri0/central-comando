import { randomUUID } from 'expo-crypto';
import { addNetworkStateListener, getNetworkStateAsync } from 'expo-network';
import { createContext, use, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase';
import { openDeviceDatabase } from '@/sync/deviceDatabase';
import { createSupabaseRemote } from '@/sync/supabaseRemote';
import { createSync, type Status, type Sync } from '@/sync/sync';
import { toDateKey } from '@/ui/dates';

import { createOrganizer, type Organizer } from './organizer';

const Context = createContext<{ organizer: Organizer; sync: Sync } | null>(null);

const isOnline = async () => {
  try {
    return (await getNetworkStateAsync()).isConnected !== false;
  } catch {
    return true;
  }
};

function open(accountId: string) {
  const db = openDeviceDatabase(accountId);
  const sync = createSync({ db, remote: createSupabaseRemote(supabase, isOnline) });
  const write: Sync['write'] = (changes) => {
    sync.write(changes);
    sync.syncNow();
  };
  const today = () => toDateKey(new Date());
  return { organizer: createOrganizer({ db, sync: { write }, accountId, newId: randomUUID, today }), sync };
}

/** Opens the data of one account. Give it a `key` with the account so it never outlives a change of account. */
export function OrganizerProvider({ accountId, children }: { accountId: string; children: ReactNode }) {
  const [value] = useState(() => open(accountId));

  useEffect(() => {
    const { sync } = value;
    sync.syncNow();
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync.syncNow();
    });
    const network = addNetworkStateListener(({ isConnected }) => {
      if (isConnected) sync.syncNow();
    });
    return () => {
      app.remove();
      network.remove();
      sync.stop();
    };
  }, [value]);

  return <Context value={value}>{children}</Context>;
}

/** Gives the data and re-renders the screen whenever it changes, here or through the sync. */
export function useOrganizer(): { organizer: Organizer; sync: Sync; status: Status } {
  const value = use(Context);
  if (!value) throw new Error('useOrganizer must be used inside OrganizerProvider');
  const status = useSyncExternalStore(value.sync.subscribe, value.sync.status);
  return { ...value, status };
}
