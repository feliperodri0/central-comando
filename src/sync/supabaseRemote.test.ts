import type { SupabaseClient } from '@supabase/supabase-js';

import type * as SupabaseRemote from './supabaseRemote';

const { createSupabaseRemote } = jest.requireActual<typeof SupabaseRemote>('./supabaseRemote');

const never = new Promise<never>(() => {});
const clientWith = (reply: Promise<unknown>) =>
  ({ from: () => ({ select: () => ({ in: () => reply }) }) }) as unknown as SupabaseClient;

it.each([
  ['o servidor não responde', clientWith(never), async () => true],
  ['o aparelho não informa a rede', clientWith(Promise.resolve({ data: [], error: null, status: 200 })), () => never],
])('desiste quando %s', async (_, client, isOnline) => {
  const remote = createSupabaseRemote(client, isOnline, 20);
  await expect(remote.fetchByIds('topics', ['t1'])).rejects.toMatchObject({ kind: 'unavailable' });
});
