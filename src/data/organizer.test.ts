import { createFakeRemote } from '@/testing/fakeRemote';
import { openTestDatabase } from '@/testing/memoryDatabase';
import { createSync } from '@/sync/sync';

import { createOrganizer } from './organizer';

function setup() {
  let time = Date.parse('2027-01-10T12:00:00Z');
  let sequence = 0;
  const db = openTestDatabase();
  const server = createFakeRemote(() => time);
  const sync = createSync({ db, remote: server.remote, now: () => (time += 1000) });
  const organizer = createOrganizer({ db, sync, accountId: 'user-1', newId: () => `id-${++sequence}`, today: () => '2027-01-10' });
  const must = (result: ReturnType<typeof organizer.saveTopic>) => {
    if (!result.ok) throw new Error(result.message);
    return result.id;
  };
  return { organizer, sync, server, must };
}

const ITEM = { title: 'Café', detail: '', dueDate: null, dueTime: null };

describe('perfil', () => {
  const blank = { id: 'user-1', name: '', edited_at: '1970-01-01T00:00:00Z' };

  it('é desconhecido até chegar do servidor, e então vem sem nome', async () => {
    const { organizer, sync, server } = setup();
    expect(organizer.profile()).toBeNull();
    server.edit('profiles', blank);
    await sync.syncNow();
    expect(organizer.profile()).toEqual({ name: '' });
  });

  it('guarda o nome sem espaços sobrando e o envia', async () => {
    const { organizer, sync, server } = setup();
    server.edit('profiles', blank);
    expect(organizer.saveName('  Maria Clara ').ok).toBe(true);
    expect(organizer.profile()).toEqual({ name: 'Maria Clara' });
    await sync.syncNow();
    expect(server.row('profiles', 'user-1')?.name).toBe('Maria Clara');
    expect(organizer.profile()).toEqual({ name: 'Maria Clara' });
  });

  it('exige um nome de até 30 caracteres', () => {
    const { organizer } = setup();
    expect(organizer.saveName('   ')).toEqual({ ok: false, message: 'Digite seu nome ou apelido.' });
    expect(organizer.saveName('a'.repeat(31))).toEqual({ ok: false, message: 'Use até 30 caracteres no nome.' });
    expect(organizer.profile()).toBeNull();
    expect(organizer.saveName('a'.repeat(30)).ok).toBe(true);
  });
});

describe('tópicos e páginas', () => {
  it('aparecem na ordem em que foram criados', () => {
    const { organizer, must } = setup();
    const casa = must(organizer.saveTopic({ name: ' Casa ' }));
    must(organizer.saveTopic({ name: 'Aulas' }));
    must(organizer.savePage({ topicId: casa, name: 'Mercado', type: 'lista' }));
    must(organizer.savePage({ topicId: casa, name: 'Ideias', type: 'notas' }));
    expect(organizer.topics().map((topic) => [topic.name, topic.pages.map((page) => page.name)])).toEqual([
      ['Casa', ['Mercado', 'Ideias']],
      ['Aulas', []],
    ]);
  });

  it('exigem um nome, com limite de tamanho', () => {
    const { organizer } = setup();
    expect(organizer.saveTopic({ name: '  ' })).toEqual({ ok: false, message: 'Dê um nome antes de salvar.' });
    expect(organizer.saveTopic({ name: 'a'.repeat(81) })).toEqual({ ok: false, message: 'Use até 80 caracteres no nome.' });
    expect(organizer.topics()).toEqual([]);
  });

  it('podem ser renomeados sem mudar de lugar', () => {
    const { organizer, must } = setup();
    const first = must(organizer.saveTopic({ name: 'Casa' }));
    must(organizer.saveTopic({ name: 'Aulas' }));
    must(organizer.saveTopic({ id: first, name: 'Lar' }));
    expect(organizer.topics().map((topic) => topic.name)).toEqual(['Lar', 'Aulas']);
  });

  it('o tipo da página só muda enquanto ela não tem itens', () => {
    const { organizer, must } = setup();
    const topicId = must(organizer.saveTopic({ name: 'Casa' }));
    const id = must(organizer.savePage({ topicId, name: 'Mercado', type: 'lista' }));
    must(organizer.savePage({ id, topicId, name: 'Mercado', type: 'notas' }));
    must(organizer.savePage({ id, topicId, name: 'Mercado', type: 'lista' }));
    const item = must(organizer.saveItem({ pageId: id, ...ITEM }));
    expect(organizer.savePage({ id, topicId, name: 'Mercado', type: 'notas' })).toEqual({
      ok: false,
      message: 'O tipo só pode mudar enquanto a página não tem itens.',
    });
    must(organizer.savePage({ id, topicId, name: 'Compras', type: 'lista' }));
    organizer.deleteItem(item);
    must(organizer.savePage({ id, topicId, name: 'Compras', type: 'notas' }));
    expect(organizer.page(id)).toMatchObject({ name: 'Compras', type: 'notas', topicName: 'Casa' });
  });

  it('excluir um tópico exclui as páginas e os itens também no servidor', async () => {
    const { organizer, sync, server, must } = setup();
    const topicId = must(organizer.saveTopic({ name: 'Casa' }));
    const pageId = must(organizer.savePage({ topicId, name: 'Mercado', type: 'lista' }));
    const itemId = must(organizer.saveItem({ pageId, ...ITEM }));
    await sync.syncNow();
    organizer.deleteTopic(topicId);
    await sync.syncNow();
    expect(organizer.topics()).toEqual([]);
    expect(organizer.page(pageId)).toBeNull();
    expect([
      server.row('topics', topicId)?.deleted_at,
      server.row('pages', pageId)?.deleted_at,
      server.row('items', itemId)?.deleted_at,
    ]).toEqual([expect.any(String), expect.any(String), expect.any(String)]);
  });
});

describe('itens de uma lista', () => {
  function list() {
    const context = setup();
    const topicId = context.must(context.organizer.saveTopic({ name: 'Casa' }));
    const pageId = context.must(context.organizer.savePage({ topicId, name: 'Mercado', type: 'lista' }));
    return { ...context, topicId, pageId };
  }

  it('ficam em ordem de data e hora, com os sem data no fim', () => {
    const { organizer, pageId, must } = list();
    must(organizer.saveItem({ pageId, ...ITEM, title: 'Sem data' }));
    must(organizer.saveItem({ pageId, ...ITEM, title: 'Dia 12', dueDate: '2027-01-12' }));
    must(organizer.saveItem({ pageId, ...ITEM, title: 'Dia 11 à noite', dueDate: '2027-01-11', dueTime: '20:00' }));
    must(organizer.saveItem({ pageId, ...ITEM, title: 'Dia 11 cedo', dueDate: '2027-01-11', dueTime: '07:00' }));
    expect(organizer.items(pageId).map((item) => item.title)).toEqual([
      'Dia 11 cedo',
      'Dia 11 à noite',
      'Dia 12',
      'Sem data',
    ]);
  });

  it('exigem título, e horário exige data', () => {
    const { organizer, pageId } = list();
    expect(organizer.saveItem({ pageId, ...ITEM, title: '' })).toMatchObject({ ok: false });
    expect(organizer.saveItem({ pageId, ...ITEM, dueTime: '10:00' })).toEqual({
      ok: false,
      message: 'Escolha uma data para usar o horário.',
    });
    expect(organizer.saveItem({ pageId, ...ITEM, title: 'a'.repeat(201) })).toMatchObject({ ok: false });
    expect(organizer.saveItem({ pageId, ...ITEM, detail: 'a'.repeat(10_001) })).toMatchObject({ ok: false });
    expect(organizer.items(pageId)).toEqual([]);
  });

  it('marcar como feito vale também depois de editar', () => {
    const { organizer, pageId, must } = list();
    const id = must(organizer.saveItem({ pageId, ...ITEM }));
    organizer.setDone(id, true);
    must(organizer.saveItem({ id, pageId, ...ITEM, title: 'Café em grão', dueDate: '2027-01-11', dueTime: '09:00' }));
    expect(organizer.item(id)).toEqual({
      id,
      pageId,
      title: 'Café em grão',
      detail: '',
      dueDate: '2027-01-11',
      dueTime: '09:00',
      done: true,
      postStatus: null,
      amountCents: null,
      flow: null,
    });
  });
});

describe('início', () => {
  it('resume cada tópico e mostra as próximas tarefas', () => {
    const { organizer, must } = setup();
    const casa = must(organizer.saveTopic({ name: 'Casa' }));
    const notas = must(organizer.saveTopic({ name: 'Notas' }));
    must(organizer.saveTopic({ name: 'Vazio' }));
    const pageId = must(organizer.savePage({ topicId: casa, name: 'Mercado', type: 'lista' }));
    const notesId = must(organizer.savePage({ topicId: notas, name: 'Ideias', type: 'notas' }));
    must(organizer.saveItem({ pageId: notesId, ...ITEM, title: 'Uma ideia' }));
    organizer.setDone(must(organizer.saveItem({ pageId, ...ITEM, title: 'Feito' })), true);
    for (const day of [6, 5, 4, 3, 2, 1]) {
      must(organizer.saveItem({ pageId, ...ITEM, title: `Dia ${day}`, dueDate: `2027-02-0${day}` }));
    }
    expect(organizer.summaries().map(({ name, stat, caption, firstPageId }) => [name, stat, caption, firstPageId])).toEqual([
      ['Casa', '1 de 7', 'tarefas feitas', pageId],
      ['Notas', '1', 'anotação', notesId],
      ['Vazio', '0', 'páginas', null],
    ]);
    expect(organizer.todos().map((todo) => todo.title)).toEqual(['Dia 1', 'Dia 2', 'Dia 3', 'Dia 4', 'Dia 5']);
    expect(organizer.todos()[0].pageName).toBe('Mercado');
  });
});

describe('posts', () => {
  function posts() {
    const context = setup();
    const topicId = context.must(context.organizer.saveTopic({ name: 'Rede social' }));
    const pageId = context.must(context.organizer.savePage({ topicId, name: 'Calendário', type: 'posts' }));
    return { ...context, pageId };
  }

  it('começam como ideia e guardam a situação escolhida', () => {
    const { organizer, pageId, must } = posts();
    const id = must(organizer.saveItem({ pageId, ...ITEM, title: 'Foto' }));
    expect(organizer.item(id)?.postStatus).toBe('ideia');
    must(organizer.saveItem({ id, pageId, ...ITEM, title: 'Foto', postStatus: 'rascunho' }));
    expect(organizer.item(id)?.postStatus).toBe('rascunho');
  });

  it('o resumo conta os que faltam publicar', () => {
    const { organizer, pageId, must } = posts();
    must(organizer.saveItem({ pageId, ...ITEM, title: 'Um' }));
    must(organizer.saveItem({ pageId, ...ITEM, title: 'Dois', postStatus: 'publicado' }));
    expect(organizer.summaries()[0]).toMatchObject({ stat: '1', caption: 'post a publicar' });
    must(organizer.saveItem({ pageId, ...ITEM, title: 'Três', postStatus: 'rascunho' }));
    expect(organizer.summaries()[0]).toMatchObject({ stat: '2', caption: 'posts a publicar' });
  });
});

it('itens de outros tipos de página não têm situação', () => {
  const { organizer, must } = setup();
  const topicId = must(organizer.saveTopic({ name: 'Casa' }));
  const pageId = must(organizer.savePage({ topicId, name: 'Ideias', type: 'notas' }));
  const id = must(organizer.saveItem({ pageId, ...ITEM, postStatus: 'publicado' }));
  expect(organizer.item(id)?.postStatus).toBeNull();
});

describe('finanças', () => {
  function finances() {
    const context = setup();
    const topicId = context.must(context.organizer.saveTopic({ name: 'Finanças' }));
    const pageId = context.must(context.organizer.savePage({ topicId, name: 'Contas', type: 'financas' }));
    const add = (title: string, dueDate: string, flow: 'entrada' | 'saida', amountCents: number) =>
      context.must(context.organizer.saveItem({ pageId, ...ITEM, title, dueDate, flow, amountCents }));
    return { ...context, topicId, pageId, add };
  }

  it('soma entradas, saídas e saldo só do mês pedido', () => {
    const { organizer, pageId, add } = finances();
    add('Salário', '2027-01-05', 'entrada', 300000);
    add('Mercado', '2027-01-31', 'saida', 45090);
    add('Luz', '2027-01-01', 'saida', 9910);
    add('Aluguel', '2027-02-01', 'saida', 100000);
    add('Presente', '2026-12-31', 'saida', 5000);
    const january = organizer.month(pageId, '2027-01');
    expect(january).toMatchObject({ income: 300000, expense: 55000, balance: 245000 });
    expect(january.entries.map((entry) => entry.title)).toEqual(['Luz', 'Salário', 'Mercado']);
    expect(organizer.month(pageId, '2027-02').balance).toBe(-100000);
    expect(organizer.month(pageId, '2027-03')).toEqual({ income: 0, expense: 0, balance: 0, entries: [] });
  });

  it('exigem valor e data', () => {
    const { organizer, pageId } = finances();
    const entry = { pageId, ...ITEM, dueDate: '2027-01-05', flow: 'saida', amountCents: 100 } as const;
    expect(organizer.saveItem({ ...entry, dueDate: null })).toEqual({ ok: false, message: 'Escolha a data do lançamento.' });
    expect(organizer.saveItem({ ...entry, amountCents: null })).toEqual({
      ok: false,
      message: 'Informe um valor, como 45,90.',
    });
    expect(organizer.items(pageId)).toEqual([]);
  });

  it('o início mostra o saldo do mês atual, mesmo se o tópico tiver listas', () => {
    const { organizer, topicId, add, must } = finances();
    must(organizer.savePage({ topicId, name: 'Pagar', type: 'lista' }));
    add('Salário', '2027-01-05', 'entrada', 300000);
    add('Antigo', '2026-12-05', 'entrada', 999);
    expect(organizer.summaries()[0]).toMatchObject({ stat: 'R$ 3.000,00', caption: 'saldo do mês' });
  });

  it('o valor só existe em lançamentos', () => {
    const { organizer, topicId, must } = finances();
    const pageId = must(organizer.savePage({ topicId, name: 'Pagar', type: 'lista' }));
    const id = must(organizer.saveItem({ pageId, ...ITEM, flow: 'saida', amountCents: 100 }));
    expect(organizer.item(id)).toMatchObject({ flow: null, amountCents: null });
  });
});

describe('algo excluído enquanto o formulário estava aberto', () => {
  function removed() {
    const context = setup();
    const { organizer, must } = context;
    const topicId = must(organizer.saveTopic({ name: 'Casa' }));
    const pageId = must(organizer.savePage({ topicId, name: 'Mercado', type: 'lista' }));
    const id = must(organizer.saveItem({ pageId, ...ITEM }));
    return { ...context, topicId, pageId, id };
  }

  it('recusa salvar e explica', () => {
    const { organizer, topicId, pageId, id } = removed();
    organizer.deleteItem(id);
    expect(organizer.saveItem({ id, pageId, ...ITEM })).toEqual({ ok: false, message: 'Este item foi excluído.' });
    organizer.deleteTopic(topicId);
    expect(organizer.saveItem({ pageId, ...ITEM })).toEqual({ ok: false, message: 'Esta página foi excluída.' });
    expect(organizer.savePage({ topicId, name: 'Nova', type: 'lista' })).toEqual({
      ok: false,
      message: 'Escolha um tópico que ainda existe.',
    });
    expect(organizer.saveTopic({ id: topicId, name: 'Lar' })).toEqual({ ok: false, message: 'Este tópico foi excluído.' });
  });

  it('marcar como feito não muda nada', () => {
    const { organizer, sync, id } = removed();
    organizer.deleteItem(id);
    const before = sync.status();
    organizer.setDone(id, true);
    expect(sync.status()).toBe(before);
  });
});

it('excluir algo que não existe não põe nada na fila', () => {
  const { organizer, sync } = setup();
  organizer.deleteItem('nada');
  organizer.deletePage('nada');
  organizer.deleteTopic('nada');
  expect(sync.status().pending).toBe(0);
});

it('um tópico com tipos misturados resume listas antes de posts, e posts antes de anotações', () => {
  const { organizer, must } = setup();
  const topicId = must(organizer.saveTopic({ name: 'Casa' }));
  const caption = () => organizer.summaries()[0].caption;
  must(organizer.savePage({ topicId, name: 'Ideias', type: 'notas' }));
  expect(caption()).toBe('anotações');
  must(organizer.savePage({ topicId, name: 'Fotos', type: 'posts' }));
  expect(caption()).toBe('posts a publicar');
  must(organizer.savePage({ topicId, name: 'Mercado', type: 'lista' }));
  expect(caption()).toBe('tarefas feitas');
  must(organizer.savePage({ topicId, name: 'Contas', type: 'financas' }));
  expect(caption()).toBe('saldo do mês');
});
