import { randomUUID } from 'crypto';

import { createClient } from '@supabase/supabase-js';

import { openTestDatabase } from '@/testing/memoryDatabase';
import { nodeFetch } from '@/testing/nodeFetch';

import type * as SupabaseRemote from './supabaseRemote';
import { createSync } from './sync';

const { createSupabaseRemote } = jest.requireActual<typeof SupabaseRemote>('./supabaseRemote');

/** Runs only with LOCAL_SUPABASE_KEY set, against `npx supabase start`. See the README. */
const key = process.env.LOCAL_SUPABASE_KEY;
const URL = 'http://127.0.0.1:54321';
const MAIL = 'http://127.0.0.1:54324/api/v1';

async function signedInClient(email: string, password: string) {
  const client = createClient(URL, key!, { auth: { persistSession: false, storageKey: randomUUID() }, global: { fetch: nodeFetch } });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

async function createAccount() {
  const email = `sync-${randomUUID()}@example.com`;
  const client = createClient(URL, key!, { auth: { persistSession: false }, global: { fetch: nodeFetch } });
  await client.auth.signUp({ email, password: 'Senha-de-teste-1' });
  for (let attempt = 0; attempt < 20; attempt++) {
    const found = await (await nodeFetch(`${MAIL}/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    if (found.messages?.length) {
      const mail = await (await nodeFetch(`${MAIL}/message/${found.messages[0].ID}`)).json();
      const token = mail.HTML.match(/>(\d{6})</)[1];
      const { error } = await client.auth.verifyOtp({ email, token, type: 'email' });
      if (error) throw error;
      return email;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('No confirmation e-mail');
}

(key ? describe : describe.skip)('com o Supabase local', () => {
  it('sincroniza dois aparelhos da mesma conta', async () => {
    const email = await createAccount();
    const device = async () => {
      const db = openTestDatabase();
      const client = await signedInClient(email, 'Senha-de-teste-1');
      return { db, sync: createSync({ db, remote: createSupabaseRemote(client, async () => true) }) };
    };
    const a = await device();
    const b = await device();
    await a.sync.syncNow();
    await b.sync.syncNow();
    expect(a.sync.status()).toEqual({ state: 'idle', pending: 0, problems: [] });
    expect(a.db.all<{ name: string }>('select name from topics order by position').map((row) => row.name)).toEqual([
      'Rotina',
      'Estudos',
      'Finanças',
    ]);

    const [profile] = a.db.all<{ id: string; name: string }>('select id, name from profiles');
    expect(profile.name).toBe('');
    a.sync.write([{ table: 'profiles', id: profile.id, values: { name: 'Ana' } }]);
    await a.sync.syncNow();
    await b.sync.syncNow();
    expect(b.db.all('select name from profiles')).toEqual([{ name: 'Ana' }]);

    const [topic, page] = [randomUUID(), randomUUID()];
    const items = Array.from({ length: 620 }, (_, n) => ({
      table: 'items' as const,
      id: randomUUID(),
      values: { page_id: page, title: `Item ${n}`, due_date: '2027-01-10', due_time: '07:30', done: n % 2 === 0 },
    }));
    a.sync.write([
      ...items,
      { table: 'pages', id: page, values: { topic_id: topic, name: 'Compras', type: 'lista' } },
      { table: 'topics', id: topic, values: { name: 'Casa' } },
    ]);
    await a.sync.syncNow();
    expect(a.sync.status()).toEqual({ state: 'idle', pending: 0, problems: [] });
    await b.sync.syncNow();
    expect(b.db.all('select id from items where page_id = ?', [page])).toHaveLength(620);

    const [{ id: rotina }] = a.db.all<{ id: string }>("select id from topics where name = 'Rotina'");
    a.sync.write([{ table: 'topics', id: rotina, values: { name: 'Do A' } }]);
    await new Promise((resolve) => setTimeout(resolve, 20));
    b.sync.write([{ table: 'topics', id: rotina, values: { name: 'Do B' } }]);
    await b.sync.syncNow();
    await a.sync.syncNow();
    const nameIn = (db: typeof a.db) => db.all<{ name: string }>('select name from topics where id = ?', [rotina])[0].name;
    expect([nameIn(a.db), nameIn(b.db)]).toEqual(['Do B', 'Do B']);
    expect(a.sync.status().pending).toBe(0);

    a.sync.write([{ table: 'topics', id: randomUUID(), values: { name: '   ' } }]);
    await a.sync.syncNow();
    expect(a.sync.status()).toMatchObject({ state: 'idle', pending: 1, problems: [{ table: 'topics' }] });
  }, 40_000);
});
