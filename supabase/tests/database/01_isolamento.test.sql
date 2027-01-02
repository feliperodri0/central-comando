begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ana@example.com'),
  ('00000000-0000-4000-8000-00000000000b', 'bia@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

select lives_ok($$
  insert into public.topics (id, name, edited_at)
  values ('10000000-0000-4000-8000-000000000001', 'Casa', now())
$$, 'a conta cria um tópico próprio');

select lives_ok($$
  insert into public.pages (id, topic_id, name, type, edited_at)
  values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Compras', 'lista', now())
$$, 'a conta cria uma página no próprio tópico');

select lives_ok($$
  insert into public.items (id, page_id, title, edited_at)
  values ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Café', now())
$$, 'a conta cria um item na própria página');

select throws_ok($$
  delete from public.topics where id = '10000000-0000-4000-8000-000000000001'
$$, '42501', null, 'a exclusão definitiva é negada');

select throws_ok($$
  update public.topics set user_id = '00000000-0000-4000-8000-00000000000b', edited_at = clock_timestamp()
  where name = 'Estudos'
$$, '42501', null, 'a conta não transfere um tópico para outra');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);

select is_empty($$
  select id from public.topics where id = '10000000-0000-4000-8000-000000000001'
$$, 'outra conta não lê o tópico');

select is_empty($$
  select id from public.items where id = '30000000-0000-4000-8000-000000000001'
$$, 'outra conta não lê o item');

select is_empty($$
  select id from public.pages where id = '20000000-0000-4000-8000-000000000001'
$$, 'outra conta não lê a página');

select is_empty($$
  update public.pages set name = 'Invadida', edited_at = clock_timestamp()
  where id = '20000000-0000-4000-8000-000000000001' returning id
$$, 'outra conta não altera a página');

select is_empty($$
  update public.items set title = 'Invadido', edited_at = clock_timestamp()
  where id = '30000000-0000-4000-8000-000000000001' returning id
$$, 'outra conta não altera o item');

select is_empty($$
  update public.topics set name = 'Invadido', edited_at = now() + interval '1 second'
  where id = '10000000-0000-4000-8000-000000000001' returning id
$$, 'outra conta não altera o tópico');

select throws_ok($$
  insert into public.topics (id, user_id, name, edited_at)
  values ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-00000000000a', 'Forjado', now())
$$, '42501', null, 'uma conta não cria tópico em nome de outra');

select throws_ok($$
  insert into public.pages (id, topic_id, name, type, edited_at)
  values ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Forjada', 'lista', now())
$$, '23503', null, 'uma conta não cria página no tópico de outra');

select throws_ok($$
  insert into public.items (id, page_id, title, edited_at)
  values ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'Forjado', now())
$$, '23503', null, 'uma conta não cria item na página de outra');

set local role anon;
select throws_ok('select id from public.topics', '42501', null, 'sem login não há leitura');

select * from finish();
rollback;
