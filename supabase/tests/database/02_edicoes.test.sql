begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ana@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

insert into public.topics (id, name, edited_at)
values ('10000000-0000-4000-8000-000000000001', 'Original', '2026-01-10 10:00+00');

update public.topics set name = 'Antiga', edited_at = '2026-01-10 09:00+00'
where id = '10000000-0000-4000-8000-000000000001';
select is(
  (select name from public.topics where id = '10000000-0000-4000-8000-000000000001'),
  'Original', 'uma edição mais antiga é ignorada');

update public.topics set name = 'Nova', edited_at = '2026-01-10 11:00+00'
where id = '10000000-0000-4000-8000-000000000001';
select is(
  (select name from public.topics where id = '10000000-0000-4000-8000-000000000001'),
  'Nova', 'uma edição mais nova vence');

insert into public.topics (id, name, edited_at)
values ('10000000-0000-4000-8000-000000000001', 'Reenvio antigo', '2026-01-10 10:30+00')
on conflict (id) do update set name = excluded.name, edited_at = excluded.edited_at;
select is(
  (select name from public.topics where id = '10000000-0000-4000-8000-000000000001'),
  'Nova', 'um envio mais antigo é ignorado');

insert into public.topics (id, name, edited_at)
values ('10000000-0000-4000-8000-000000000001', 'Envio novo', '2026-01-10 12:00+00')
on conflict (id) do update set name = excluded.name, edited_at = excluded.edited_at;
select is(
  (select name from public.topics where id = '10000000-0000-4000-8000-000000000001'),
  'Envio novo', 'um envio mais novo vence');

update public.topics set name = 'Futuro', edited_at = '2999-01-01 00:00+00', server_updated_at = '2999-01-01 00:00+00'
where id = '10000000-0000-4000-8000-000000000001';
select ok(
  (select edited_at <= clock_timestamp() from public.topics where id = '10000000-0000-4000-8000-000000000001'),
  'um relógio adiantado é limitado ao horário do servidor');
select ok(
  (select server_updated_at <= clock_timestamp() from public.topics where id = '10000000-0000-4000-8000-000000000001'),
  'o cliente não escolhe o horário do servidor');

insert into public.pages (id, topic_id, name, type, edited_at)
values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Contas', 'financas', now());

select lives_ok($$
  insert into public.items (id, page_id, title, due_date, amount_cents, flow, edited_at)
  values ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Mercado', '2026-01-06', 32000, 'saida', now())
$$, 'um lançamento completo é aceito');

update public.pages set name = 'Antiga', edited_at = '2026-01-01 00:00+00'
where id = '20000000-0000-4000-8000-000000000001';
select is(
  (select name from public.pages where id = '20000000-0000-4000-8000-000000000001'),
  'Contas', 'uma edição antiga de página é ignorada');

update public.items set title = 'Antigo', edited_at = '2026-01-01 00:00+00'
where id = '30000000-0000-4000-8000-000000000001';
select is(
  (select title from public.items where id = '30000000-0000-4000-8000-000000000001'),
  'Mercado', 'uma edição antiga de item é ignorada');

select throws_ok($$
  insert into public.items (id, page_id, title, amount_cents, flow, edited_at)
  values ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'Sem data', 100, 'saida', now())
$$, '23514', null, 'um lançamento exige data');

select throws_ok($$
  insert into public.items (id, page_id, title, due_date, amount_cents, edited_at)
  values ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'Sem sentido', '2026-01-06', 100, now())
$$, '23514', null, 'um valor exige o sentido');

select throws_ok($$
  insert into public.items (id, page_id, title, due_time, edited_at)
  values ('30000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000001', 'Só hora', '10:00', now())
$$, '23514', null, 'um horário exige data');

select throws_ok($$
  insert into public.topics (id, name, edited_at)
  values ('10000000-0000-4000-8000-000000000003', '   ', now())
$$, '23514', null, 'um nome em branco é recusado');

select * from finish();
rollback;
