export type Value = string | number | null;

export type Topic = {
  id: string;
  name: string;
  image_key: string | null;
  position: number;
};
export type Page = {
  id: string;
  topic_id: string;
  name: string;
  type: 'lista' | 'notas' | 'financas' | 'posts';
  position: number;
};
export type Item = {
  id: string;
  page_id: string;
  title: string;
  detail: string;
  due_date: string | null;
  due_time: string | null;
  done: boolean;
  amount_cents: number | null;
  flow: 'entrada' | 'saida' | null;
  post_status: 'ideia' | 'rascunho' | 'publicado' | null;
};
/** One per account, with the same id. The name is blank until the person gives one. */
export type Profile = { id: string; name: string };
export type Tables = { topics: Topic; pages: Page; items: Item; profiles: Profile };
export type Table = keyof Tables;

/** Parents come first: the server rejects a row whose parent it does not have yet. */
export const TABLES: readonly Table[] = ['topics', 'pages', 'items', 'profiles'];

/** Columns the person edits, with the value a new row gets when none is given. */
export const COLUMNS: { [T in Table]: Record<Exclude<keyof Tables[T], 'id'>, Value> } = {
  topics: { name: '', image_key: null, position: 0 },
  pages: { topic_id: '', name: '', type: 'lista', position: 0 },
  items: {
    page_id: '',
    title: '',
    detail: '',
    due_date: null,
    due_time: null,
    done: 0,
    amount_cents: null,
    flow: null,
    post_status: null,
  },
  profiles: { name: '' },
};

export const SCHEMA = `
  create table if not exists topics (
    id text primary key, name text not null, image_key text, position integer not null,
    edited_at text not null, deleted_at text
  );
  create table if not exists pages (
    id text primary key, topic_id text not null, name text not null, type text not null, position integer not null,
    edited_at text not null, deleted_at text
  );
  create index if not exists pages_topic on pages (topic_id);
  create table if not exists items (
    id text primary key, page_id text not null, title text not null, detail text not null,
    due_date text, due_time text, done integer not null, amount_cents integer, flow text, post_status text,
    edited_at text not null, deleted_at text
  );
  create index if not exists items_page on items (page_id);
  create table if not exists profiles (
    id text primary key, name text not null, edited_at text not null, deleted_at text
  );
  create table if not exists outbox (
    table_name text not null, row_id text not null, error text,
    primary key (table_name, row_id)
  );
  create table if not exists cursors (table_name text primary key, server_updated_at text not null);
`;
