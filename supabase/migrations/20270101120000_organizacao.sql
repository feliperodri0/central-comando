create table public.topics (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  image_key text check (image_key in ('rotina', 'estudos', 'criancas', 'financas', 'rede-social')),
  position integer not null default 0,
  edited_at timestamptz not null,
  server_updated_at timestamptz not null default clock_timestamp(),
  deleted_at timestamptz,
  unique (user_id, id)
);

create table public.pages (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  topic_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  type text not null check (type in ('lista', 'notas', 'financas', 'posts')),
  position integer not null default 0,
  edited_at timestamptz not null,
  server_updated_at timestamptz not null default clock_timestamp(),
  deleted_at timestamptz,
  unique (user_id, id),
  foreign key (user_id, topic_id) references public.topics (user_id, id) on delete cascade
);

create table public.items (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  page_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  detail text not null default '' check (char_length(detail) <= 10000),
  due_date date,
  due_time time,
  done boolean not null default false,
  amount_cents bigint check (amount_cents >= 0),
  flow text check (flow in ('entrada', 'saida')),
  post_status text check (post_status in ('ideia', 'rascunho', 'publicado')),
  edited_at timestamptz not null,
  server_updated_at timestamptz not null default clock_timestamp(),
  deleted_at timestamptz,
  foreign key (user_id, page_id) references public.pages (user_id, id) on delete cascade,
  constraint items_time_needs_date check (due_time is null or due_date is not null),
  constraint items_amount_needs_flow check ((amount_cents is null) = (flow is null)),
  constraint items_amount_needs_date check (amount_cents is null or due_date is not null)
);

create index topics_sync_idx on public.topics (user_id, server_updated_at);
create index pages_sync_idx on public.pages (user_id, server_updated_at);
create index pages_topic_idx on public.pages (user_id, topic_id);
create index items_sync_idx on public.items (user_id, server_updated_at);
create index items_page_idx on public.items (user_id, page_id);

create schema private;
revoke all on schema private from public, anon, authenticated;

create function private.keep_latest_edit() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- A device clock set in the future would otherwise win every later conflict.
  new.edited_at := least(new.edited_at, clock_timestamp());
  if tg_op = 'UPDATE' and new.edited_at <= old.edited_at then
    return null;
  end if;
  new.server_updated_at := clock_timestamp();
  return new;
end;
$$;

create trigger keep_latest_edit before insert or update on public.topics
  for each row execute function private.keep_latest_edit();
create trigger keep_latest_edit before insert or update on public.pages
  for each row execute function private.keep_latest_edit();
create trigger keep_latest_edit before insert or update on public.items
  for each row execute function private.keep_latest_edit();

alter table public.topics enable row level security;
alter table public.pages enable row level security;
alter table public.items enable row level security;

revoke all on public.topics, public.pages, public.items from anon, authenticated;
grant select, insert, update on public.topics, public.pages, public.items to authenticated;

create policy "read own topics" on public.topics for select to authenticated
  using (user_id = (select auth.uid()));
create policy "create own topics" on public.topics for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "edit own topics" on public.topics for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "read own pages" on public.pages for select to authenticated
  using (user_id = (select auth.uid()));
create policy "create own pages" on public.pages for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "edit own pages" on public.pages for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "read own items" on public.items for select to authenticated
  using (user_id = (select auth.uid()));
create policy "create own items" on public.items for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "edit own items" on public.items for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
