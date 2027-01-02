import type { Database } from '@/sync/database';
import type { Item, Page, Topic } from '@/sync/schema';
import type { Change, Sync } from '@/sync/sync';

export type PageType = Page['type'];
export type PostStatus = NonNullable<Item['post_status']>;
export type Saved = { ok: true; id: string } | { ok: false; message: string };

export type PageView = { id: string; topicId: string; topicName: string; name: string; type: PageType };
export type TopicView = { id: string; name: string; imageKey: string | null; pages: Omit<PageView, 'topicName'>[] };
export type ItemView = {
  id: string;
  pageId: string;
  title: string;
  detail: string;
  /** `YYYY-MM-DD` */
  dueDate: string | null;
  /** `HH:MM` */
  dueTime: string | null;
  done: boolean;
  /** Only posts have one. */
  postStatus: PostStatus | null;
};
export type Todo = ItemView & { pageName: string };
export type Summary = { id: string; name: string; stat: string; caption: string; firstPageId: string | null };

export type TopicInput = { id?: string; name: string };
export type PageInput = { id?: string; topicId: string; name: string; type: PageType };
export type ItemInput = {
  id?: string;
  pageId: string;
  title: string;
  detail: string;
  dueDate: string | null;
  dueTime: string | null;
  /** Ignored outside posts. A new post without one starts as an idea. */
  postStatus?: PostStatus;
};

const NAME_LIMIT = 80;
const TITLE_LIMIT = 200;
const DETAIL_LIMIT = 10_000;
const TODO_LIMIT = 5;

const ITEM_COLUMNS = `i.id, i.page_id as pageId, i.title, i.detail, i.due_date as dueDate,
  substr(i.due_time, 1, 5) as dueTime, i.done,
  case when p.type = 'posts' then coalesce(i.post_status, 'ideia') end as postStatus`;
const ITEM_ORDER = `i.due_date is null, i.due_date, i.due_time is null, i.due_time, i.title collate nocase, i.id`;

const refuse = (message: string): Saved => ({ ok: false, message });

const checkLabel = (label: string, limit: number): string | null => {
  if (!label) return 'Dê um nome antes de salvar.';
  return label.length > limit ? `Use até ${limit} caracteres no nome.` : null;
};

type Options = { db: Database; sync: Pick<Sync, 'write'>; newId: () => string };

/** Everything the screens read and change. Reads only see what was not deleted. */
export function createOrganizer({ db, sync, newId }: Options) {
  const nextPosition = (table: 'topics' | 'pages') =>
    db.all<{ next: number }>(`select coalesce(max(position), -1) + 1 as next from ${table}`)[0].next;

  const pageRows = (where: string, params: string[] = []) =>
    db.all<PageView>(
      `select p.id, p.topic_id as topicId, t.name as topicName, p.name, p.type
       from pages p join topics t on t.id = p.topic_id
       where p.deleted_at is null and t.deleted_at is null ${where}
       order by t.position, t.id, p.position, p.id`,
      params,
    );

  const itemRows = (where: string, params: string[], tail = '') =>
    db
      .all<Omit<Todo, 'done'> & { done: number }>(
        `select ${ITEM_COLUMNS}, p.name as pageName
         from items i join pages p on p.id = i.page_id join topics t on t.id = p.topic_id
         where i.deleted_at is null and p.deleted_at is null and t.deleted_at is null and ${where}
         order by ${ITEM_ORDER} ${tail}`,
        params,
      )
      .map((row): Todo => ({ ...row, done: row.done === 1 }));

  const itemIds = (pageId: string) =>
    db.all<{ id: string }>('select id from items where page_id = ? and deleted_at is null', [pageId]);

  const pageDeletion = (id: string): Change[] => [
    ...itemIds(id).map((item): Change => ({ table: 'items', id: item.id, deleted: true })),
    { table: 'pages', id, deleted: true },
  ];

  const withoutPageName = ({ pageName: _, ...item }: Todo): ItemView => item;

  const page = (id: string): PageView | null => pageRows('and p.id = ?', [id])[0] ?? null;

  const item = (id: string): ItemView | null => itemRows('i.id = ?', [id]).map(withoutPageName)[0] ?? null;

  const topics = (): TopicView[] => {
    const pages = pageRows('');
    return db
      .all<Pick<Topic, 'id' | 'name' | 'image_key'>>(
        'select id, name, image_key from topics where deleted_at is null order by position, id',
      )
      .map((topic) => ({
        id: topic.id,
        name: topic.name,
        imageKey: topic.image_key,
        pages: pages
          .filter((candidate) => candidate.topicId === topic.id)
          .map(({ id, topicId, name, type }) => ({ id, topicId, name, type })),
      }));
  };

  const topic = (id: string): TopicView | null => topics().find((candidate) => candidate.id === id) ?? null;

  const count = (topicId: string, type: PageType, condition = '1 = 1') =>
    db.all<{ total: number; matching: number }>(
      `select count(*) as total, coalesce(sum(${condition}), 0) as matching
       from items i join pages p on p.id = i.page_id
       where i.deleted_at is null and p.deleted_at is null and p.topic_id = ? and p.type = ?`,
      [topicId, type],
    )[0];

  const summaryOf = (topic: TopicView): Pick<Summary, 'stat' | 'caption'> => {
    if (topic.pages.length === 0) return { stat: '0', caption: 'páginas' };
    if (topic.pages.some((candidate) => candidate.type === 'lista')) {
      const { total, matching } = count(topic.id, 'lista', 'i.done');
      return { stat: `${matching} de ${total}`, caption: 'tarefas feitas' };
    }
    if (topic.pages.some((candidate) => candidate.type === 'posts')) {
      const { matching } = count(topic.id, 'posts', "coalesce(i.post_status, 'ideia') <> 'publicado'");
      return { stat: String(matching), caption: matching === 1 ? 'post a publicar' : 'posts a publicar' };
    }
    const { total } = count(topic.id, 'notas');
    return { stat: String(total), caption: total === 1 ? 'anotação' : 'anotações' };
  };

  return {
    topics,
    page,
    topic,
    items: (pageId: string): ItemView[] => itemRows('i.page_id = ?', [pageId]).map(withoutPageName),
    item,
    hasItems: (pageId: string) => itemIds(pageId).length > 0,
    todos: (): Todo[] => itemRows("p.type = 'lista' and i.done = 0", [], `limit ${TODO_LIMIT}`),
    summaries: (): Summary[] =>
      topics().map((topic) => ({
        id: topic.id,
        name: topic.name,
        firstPageId: topic.pages[0]?.id ?? null,
        ...summaryOf(topic),
      })),

    saveTopic: ({ id, name }: TopicInput): Saved => {
      const label = name.trim();
      const problem = checkLabel(label, NAME_LIMIT);
      if (problem) return refuse(problem);
      if (id && !topic(id)) return refuse('Este tópico foi excluído.');
      const saved = id ?? newId();
      const position = id ? {} : { position: nextPosition('topics') };
      sync.write([{ table: 'topics', id: saved, values: { name: label, ...position } }]);
      return { ok: true, id: saved };
    },

    savePage: ({ id, topicId, name, type }: PageInput): Saved => {
      const label = name.trim();
      const problem = checkLabel(label, NAME_LIMIT);
      if (problem) return refuse(problem);
      if (!topic(topicId)) return refuse('Escolha um tópico que ainda existe.');
      if (id && !page(id)) return refuse('Esta página foi excluída.');
      if (id && page(id)?.type !== type && itemIds(id).length > 0) {
        return refuse('O tipo só pode mudar enquanto a página não tem itens.');
      }
      const saved = id ?? newId();
      const position = id ? {} : { position: nextPosition('pages') };
      sync.write([{ table: 'pages', id: saved, values: { topic_id: topicId, name: label, type, ...position } }]);
      return { ok: true, id: saved };
    },

    saveItem: ({ id, pageId, title, detail, dueDate, dueTime, postStatus }: ItemInput): Saved => {
      if (!page(pageId)) return refuse('Esta página foi excluída.');
      if (id && !item(id)) return refuse('Este item foi excluído.');
      const label = title.trim();
      const problem = checkLabel(label, TITLE_LIMIT);
      if (problem) return refuse(problem);
      if (detail.length > DETAIL_LIMIT) return refuse('Os detalhes ficaram longos demais.');
      if (dueTime && !dueDate) return refuse('Escolha uma data para usar o horário.');
      const saved = id ?? newId();
      const isPost = page(pageId)?.type === 'posts';
      const values = {
        page_id: pageId,
        title: label,
        detail: detail.trim(),
        due_date: dueDate,
        due_time: dueTime,
        post_status: isPost ? (postStatus ?? (id ? item(id)?.postStatus : null) ?? 'ideia') : null,
      };
      sync.write([{ table: 'items', id: saved, values }]);
      return { ok: true, id: saved };
    },

    setDone: (id: string, done: boolean) => {
      if (item(id)) sync.write([{ table: 'items', id, values: { done } }]);
    },

    deleteItem: (id: string) => {
      if (item(id)) sync.write([{ table: 'items', id, deleted: true }]);
    },
    deletePage: (id: string) => {
      if (page(id)) sync.write(pageDeletion(id));
    },
    deleteTopic: (id: string) => {
      if (!topic(id)) return;
      const pages = db.all<{ id: string }>('select id from pages where topic_id = ? and deleted_at is null', [id]);
      sync.write([...pages.flatMap((child) => pageDeletion(child.id)), { table: 'topics', id, deleted: true }]);
    },
  };
}

export type Organizer = ReturnType<typeof createOrganizer>;
