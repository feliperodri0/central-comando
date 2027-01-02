import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { createFakeRemote } from '@/testing/fakeRemote';
import { openTestDatabase } from '@/testing/memoryDatabase';

import type { Database } from './database';
import { RemoteError } from './remote';
import { createSync } from './sync';

const NOW = Date.parse('2027-01-10T12:00:00Z');
let now = NOW;
const clock = () => now;

beforeEach(() => {
  now = NOW;
});

function device(server: ReturnType<typeof createFakeRemote>, db: Database = openTestDatabase()) {
  const sync = createSync({ db, remote: server.remote, now: clock });
  const nameOf = (id: string) => db.all<{ name: string }>('select name from topics where id = ?', [id])[0]?.name;
  return { db, sync, nameOf };
}

const topic = (id: string, name: string) => ({ table: 'topics' as const, id, values: { name } });
const page = (id: string, topic_id: string) => ({ table: 'pages' as const, id, values: { topic_id, name: id } });
const item = (id: string, page_id: string, title = id) => ({
  table: 'items' as const,
  id,
  values: { page_id, title },
});

describe('enviar', () => {
  it('grava no aparelho na hora e envia depois', async () => {
    const server = createFakeRemote(clock);
    const { sync, nameOf } = device(server);
    sync.write([topic('t1', 'Casa')]);
    expect(nameOf('t1')).toBe('Casa');
    expect(sync.status().pending).toBe(1);

    await sync.syncNow();
    expect(server.row('topics', 't1')?.name).toBe('Casa');
    expect(sync.status()).toEqual({ state: 'idle', pending: 0, problems: [] });
  });

  it('envia os pais antes dos filhos', async () => {
    const server = createFakeRemote(clock);
    const { sync } = device(server);
    sync.write([item('i1', 'p1'), page('p1', 't1'), topic('t1', 'Casa')]);
    await sync.syncNow();
    expect(server.row('items', 'i1')?.title).toBe('i1');
    expect(sync.status().pending).toBe(0);
  });

  it('o nome digitado vence o perfil vazio, mesmo com o relógio do aparelho atrasado', async () => {
    const server = createFakeRemote(() => NOW);
    server.edit('profiles', { id: 'u1', name: '', edited_at: '1970-01-01T00:00:00Z' });
    now = NOW - 86_400_000;
    const { db, sync } = device(server);
    sync.write([{ table: 'profiles', id: 'u1', values: { name: 'Ana' } }]);
    await sync.syncNow();
    expect(server.row('profiles', 'u1')?.name).toBe('Ana');
    expect(db.all('select name from profiles')).toEqual([{ name: 'Ana' }]);
  });

  it('sem internet mantém a fila, mesmo depois de fechar o app', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'sync-'));
    const server = createFakeRemote(clock);
    server.setOnline(false);
    const first = device(server, openTestDatabase(join(folder, 'app.db')));
    first.sync.write([topic('t1', 'Casa')]);
    await first.sync.syncNow();
    expect(first.sync.status()).toEqual({ state: 'offline', pending: 1, problems: [] });
    first.db.close();

    server.setOnline(true);
    const second = device(server, openTestDatabase(join(folder, 'app.db')));
    expect(second.nameOf('t1')).toBe('Casa');
    await second.sync.syncNow();
    expect(server.row('topics', 't1')?.name).toBe('Casa');
    second.db.close();
    rmSync(folder, { recursive: true });
  });

  it('reenvia sem duplicar quando a resposta se perde', async () => {
    const server = createFakeRemote(clock);
    const { sync } = device(server);
    sync.write([topic('t1', 'Casa')]);
    server.loseNextReply();
    await sync.syncNow();
    expect(sync.status().pending).toBe(1);
    await sync.syncNow();
    expect(server.row('topics', 't1')?.name).toBe('Casa');
    expect(sync.status()).toEqual({ state: 'idle', pending: 0, problems: [] });
  });

  it('não perde uma edição feita durante o envio', async () => {
    const server = createFakeRemote(clock);
    const { sync, nameOf } = device(server);
    sync.write([topic('t1', 'Primeiro')]);
    const running = sync.syncNow();
    sync.write([topic('t1', 'Segundo')]);
    await running;
    await sync.syncNow();
    expect(nameOf('t1')).toBe('Segundo');
    expect(server.row('topics', 't1')?.name).toBe('Segundo');
    expect(sync.status().pending).toBe(0);
  });

  it('mostra o que o servidor recusa e envia o resto', async () => {
    const server = createFakeRemote(clock);
    const { sync } = device(server);
    sync.write([topic('bad', '   '), topic('good', 'Casa')]);
    await sync.syncNow();
    expect(server.row('topics', 'good')?.name).toBe('Casa');
    expect(sync.status()).toMatchObject({ state: 'idle', pending: 1, problems: [{ table: 'topics', id: 'bad' }] });

    sync.write([topic('bad', 'Corrigido')]);
    expect(sync.status().problems).toEqual([]);
    await sync.syncNow();
    expect(server.row('topics', 'bad')?.name).toBe('Corrigido');
  });
});

describe('receber', () => {
  it('traz as edições de outro aparelho', async () => {
    const server = createFakeRemote(clock);
    const a = device(server);
    const b = device(server);
    a.sync.write([topic('t1', 'Casa'), page('p1', 't1'), item('i1', 'p1')]);
    await a.sync.syncNow();
    await b.sync.syncNow();
    expect(b.nameOf('t1')).toBe('Casa');
    expect(b.db.all('select id, done from items')).toEqual([expect.objectContaining({ id: 'i1', done: 0 })]);
  });

  it('traz mais linhas do que cabem em uma página', async () => {
    const server = createFakeRemote(clock);
    const a = device(server);
    a.sync.write(Array.from({ length: 1203 }, (_, n) => topic(`t${n}`, `Tópico ${n}`)));
    await a.sync.syncNow();
    const b = device(server);
    await b.sync.syncNow();
    expect(b.db.all('select id from topics')).toHaveLength(1203);
  });

  it('recebe uma gravação que ficou visível com atraso', async () => {
    const server = createFakeRemote(clock);
    const { sync, nameOf } = device(server);
    server.edit('topics', { id: 't1', name: 'Depois', edited_at: '2027-01-10T12:00:00Z' });
    await sync.syncNow();
    now = NOW - 5_000;
    server.edit('topics', { id: 't2', name: 'Antes', edited_at: '2027-01-10T11:59:55Z' });
    await sync.syncNow();
    expect(nameOf('t2')).toBe('Antes');
  });
});

describe('conflito', () => {
  it('a última edição vence nos dois aparelhos', async () => {
    const server = createFakeRemote(clock);
    const a = device(server);
    const b = device(server);
    a.sync.write([topic('t1', 'Original')]);
    await a.sync.syncNow();
    await b.sync.syncNow();

    now += 1_000;
    a.sync.write([topic('t1', 'Do A')]);
    now += 1_000;
    b.sync.write([topic('t1', 'Do B')]);
    await b.sync.syncNow();
    await a.sync.syncNow();
    await b.sync.syncNow();
    expect([a.nameOf('t1'), b.nameOf('t1'), server.row('topics', 't1')?.name]).toEqual(['Do B', 'Do B', 'Do B']);
    expect(a.sync.status().pending).toBe(0);
  });

  it('com o relógio atrasado, editar o que já foi baixado ainda vence', async () => {
    const server = createFakeRemote(clock);
    server.edit('topics', { id: 't1', name: 'Inicial', edited_at: '2027-01-10T12:02:00.123456+00:00' });
    const { sync } = device(server);
    await sync.syncNow();
    sync.write([topic('t1', 'Editado')]);
    await sync.syncNow();
    expect(server.row('topics', 't1')?.name).toBe('Editado');
  });

  it('exclui nos outros aparelhos', async () => {
    const server = createFakeRemote(clock);
    const a = device(server);
    const b = device(server);
    a.sync.write([topic('t1', 'Casa')]);
    await a.sync.syncNow();
    await b.sync.syncNow();
    a.sync.write([{ table: 'topics', id: 't1', deleted: true }]);
    await a.sync.syncNow();
    await b.sync.syncNow();
    expect(b.db.all('select id from topics where deleted_at is null')).toEqual([]);
  });
});

it('avisa quem está ouvindo quando os dados mudam', async () => {
  const server = createFakeRemote(clock);
  const { sync } = device(server);
  const listener = jest.fn();
  const stop = sync.subscribe(listener);
  sync.write([topic('t1', 'Casa')]);
  expect(listener).toHaveBeenCalled();
  listener.mockClear();
  stop();
  sync.write([topic('t1', 'Outra')]);
  expect(listener).not.toHaveBeenCalled();
});

it('grava tudo ou nada', () => {
  const { sync, nameOf } = device(createFakeRemote(clock));
  const broken = { table: 'topics' as const, id: 't2', values: { name: null as unknown as string } };
  expect(() => sync.write([topic('t1', 'Casa'), broken])).toThrow();
  expect(nameOf('t1')).toBeUndefined();
  expect(sync.status().pending).toBe(0);
});

it('limpar apaga tudo, inclusive o que chegaria de uma sincronização em andamento', async () => {
  const server = createFakeRemote(clock);
  server.edit('topics', { id: 't1', name: 'Do servidor', edited_at: '2027-01-10T12:00:00Z' });
  const { db, sync } = device(server);
  sync.write([topic('t2', 'Casa')]);
  const running = sync.syncNow();
  sync.clear();
  await running;
  expect(db.all('select id from topics')).toEqual([]);
  expect(sync.status()).toEqual({ state: 'idle', pending: 0, problems: [] });
});

it('repete a rodada quando a rede volta durante uma falha', async () => {
  const server = createFakeRemote(clock);
  const { sync } = device({
    ...server,
    remote: {
      ...server.remote,
      upsert: async (table, rows) => {
        const reply = server.remote.upsert(table, rows);
        await reply.catch(() => undefined);
        server.setOnline(true);
        sync.syncNow();
        return reply;
      },
    },
  });
  sync.write([topic('t1', 'Casa')]);
  server.setOnline(false);
  await sync.syncNow();
  expect(server.row('topics', 't1')?.name).toBe('Casa');
  expect(sync.status()).toEqual({ state: 'idle', pending: 0, problems: [] });
});

it('parar descarta a resposta que ainda viria e mantém os dados e a fila', async () => {
  const server = createFakeRemote(clock);
  server.edit('pages', { id: 'p9', topic_id: 't9', name: 'De outra conta', edited_at: '2027-01-10T12:00:00Z' });
  const { db, sync } = device(server);
  sync.write([topic('t1', 'Casa')]);
  const running = sync.syncNow();
  sync.stop();
  await running;
  expect(db.all('select name from topics')).toEqual([{ name: 'Casa' }]);
  expect(db.all('select name from pages')).toEqual([]);
  expect(sync.status()).toMatchObject({ state: 'idle', pending: 1 });
  await sync.syncNow();
  expect(sync.status().pending).toBe(0);
});

it.each(['stop', 'clear'] as const)('%s encerra a rodada também quando a resposta é uma recusa', async (end) => {
  const server = createFakeRemote(clock);
  const requests: string[] = [];
  const { db, sync } = device({
    ...server,
    remote: {
      ...server.remote,
      upsert: async (table, rows) => {
        requests.push(table);
        if (requests.length === 1) {
          sync[end]();
          throw new RemoteError('rejected', 'check constraint');
        }
        return server.remote.upsert(table, rows);
      },
    },
  });
  server.edit('topics', { id: 't9', name: 'De outra conta', edited_at: '2027-01-10T12:00:00Z' });
  sync.write([topic('t1', 'Casa'), topic('t2', 'Aulas')]);
  await sync.syncNow();
  expect(requests).toEqual(['topics']);
  expect(db.all("select id from topics where id = 't9'")).toEqual([]);
  expect(sync.status().problems).toEqual([]);
});

it('diminui o lote quando o envio não cabe no limite de tempo', async () => {
  const server = createFakeRemote(clock);
  const { sync } = device({
    ...server,
    remote: {
      ...server.remote,
      upsert: async (table, rows) => {
        if (rows.length > 60) throw new RemoteError('timeout', 'timeout');
        return server.remote.upsert(table, rows);
      },
    },
  });
  sync.write(Array.from({ length: 150 }, (_, index) => topic(`t${index}`, 'Casa')));
  for (let round = 0; round < 3; round += 1) await sync.syncNow();
  expect(sync.status()).toEqual({ state: 'idle', pending: 0, problems: [] });
});

it('várias edições sem internet não deixam o envio seguinte mais lento', async () => {
  const server = createFakeRemote(clock);
  const { sync } = device(server);
  server.setOnline(false);
  for (let index = 0; index < 20; index += 1) {
    sync.write([topic(`t${index}`, 'Casa')]);
    await sync.syncNow();
  }
  server.setOnline(true);
  await sync.syncNow();
  expect(sync.status().pending).toBe(0);
  expect(server.requests.filter(({ kind }) => kind === 'upsert')).toHaveLength(1);
});
