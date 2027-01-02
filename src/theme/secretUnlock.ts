import { supabase } from '@/lib/supabase';

export type UnlockResult = 'unlocked' | 'wrong' | 'rate_limited' | 'unavailable' | 'offline';

/** Whether this account is unlocked, or null when the server could not be asked. */
export async function readUnlock(): Promise<boolean | null> {
  const { data, error } = await supabase.from('theme_unlocks').select('user_id');
  return error ? null : data.length > 0;
}

/** The server never says whether the password was right. The answer is in the unlock it records. */
export async function unlock(password: string): Promise<UnlockResult> {
  const { data, error, status } = await supabase.rpc('unlock_secret_theme', { password });
  if (error) return status === 0 ? 'offline' : 'unavailable';
  if (data !== 'checked') return data === 'rate_limited' ? 'rate_limited' : 'unavailable';
  const unlocked = await readUnlock();
  if (unlocked === null) return 'offline';
  return unlocked ? 'unlocked' : 'wrong';
}

export async function lock(): Promise<boolean> {
  const { error } = await supabase.rpc('lock_secret_theme');
  return !error;
}
