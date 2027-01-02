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

/** Reads the signed-in user from the device, without touching the network. */
export async function readSavedUser(): Promise<{ id: string; email: string } | null> {
  const saved = await AsyncStorage.getItem(SESSION_KEY);
  const user = saved ? JSON.parse(saved)?.user : null;
  return user?.id ? { id: user.id, email: user.email ?? '' } : null;
}
