import { supabase } from '@/lib/supabase';
import { withTimeout } from '@/lib/withTimeout';

const TIMEOUT_MS = 30_000;

export type UnlockResult = 'unlocked' | 'wrong' | 'rate_limited' | 'unavailable' | 'offline';

/** Whether this account is unlocked, or null when the server could not be asked. */
export const readUnlock = (): Promise<boolean | null> =>
  withTimeout(
    supabase
      .from('theme_unlocks')
      .select('user_id')
      .then(({ data, error }) => (error ? null : data.length > 0)),
    TIMEOUT_MS,
    () => null,
  );

/** The server never says whether the password was right. The answer is in the unlock it records. */
export const unlock = (password: string): Promise<UnlockResult> =>
  withTimeout(tryPassword(password), TIMEOUT_MS, () => 'offline');

async function tryPassword(password: string): Promise<UnlockResult> {
  const { data, error, status } = await supabase.rpc('unlock_secret_theme', { password });
  if (error) return status === 0 ? 'offline' : 'unavailable';
  if (data !== 'checked') return data === 'rate_limited' ? 'rate_limited' : 'unavailable';
  const unlocked = await readUnlock();
  if (unlocked === null) return 'offline';
  return unlocked ? 'unlocked' : 'wrong';
}

export const lock = (): Promise<boolean> =>
  withTimeout(
    supabase.rpc('lock_secret_theme').then(({ error }) => !error),
    TIMEOUT_MS,
    () => false,
  );
