import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env and fill both values.',
  );
}

export const SESSION_KEY = 'central-comando-session';

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: AsyncStorage,
    storageKey: SESSION_KEY,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/**
 * Client for checking an e-mailed code. Its session lives only in memory, so a code alone never
 * signs the person in on this device.
 */
export const createCodeClient = () =>
  createClient(url, anonKey, {
    auth: { storageKey: 'central-comando-code', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

/** Forgets the session on the device right away and revokes it on the server when possible. */
export async function forgetSession(): Promise<void> {
  const saved = await AsyncStorage.getItem(SESSION_KEY);
  await AsyncStorage.removeItem(SESSION_KEY);
  const token = saved ? JSON.parse(saved)?.access_token : null;
  // `auth.signOut` would first try to renew an expired session, for up to 30 seconds without network.
  if (token) supabase.auth.admin.signOut(token, 'local').catch(() => undefined);
}

/** Reads the signed-in user from the device, without touching the network. */
export async function readSavedUser(): Promise<{ id: string; email: string } | null> {
  const saved = await AsyncStorage.getItem(SESSION_KEY);
  const user = saved ? JSON.parse(saved)?.user : null;
  return user?.id ? { id: user.id, email: user.email ?? '' } : null;
}
