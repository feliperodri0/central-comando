begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ana@example.com'),
  ('00000000-0000-4000-8000-00000000000b', 'bia@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

select results_eq(
  'select id, name from public.profiles',
  $$values ('00000000-0000-4000-8000-00000000000a'::uuid, ''::text)$$,
  'a conta nova recebe um perfil sem nome e só lê o próprio');

select results_eq($$
  insert into public.profiles (id, name, edited_at)
  values ('00000000-0000-4000-8000-00000000000a', 'Ana', '2026-01-10 10:00+00')
  on conflict (id) do update set name = excluded.name, edited_at = excluded.edited_at
  returning name
$$, array['Ana'], 'o primeiro nome vence o perfil vazio, mesmo com o relógio atrasado');

select is_empty($$
  update public.profiles set name = 'Antiga', edited_at = '2026-01-10 09:00+00' returning id
$$, 'uma edição mais antiga é ignorada');

select lives_ok($$
  update public.profiles set name = repeat('a', 30), edited_at = '2026-01-10 11:00+00'
$$, 'o nome aceita 30 caracteres');

select throws_ok($$
  update public.profiles set name = repeat('a', 31), edited_at = '2026-01-10 12:00+00'
$$, '23514', null, 'o nome não passa de 30 caracteres');

select throws_ok($$
  delete from public.profiles
$$, '42501', null, 'a exclusão definitiva é negada');

select throws_ok($$
  update public.profiles set id = '00000000-0000-4000-8000-00000000000c', edited_at = clock_timestamp()
$$, '42501', null, 'a conta não transfere o perfil');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);

select is_empty($$
  select id from public.profiles where id = '00000000-0000-4000-8000-00000000000a'
$$, 'outra conta não lê o perfil');

select is_empty($$
  update public.profiles set name = 'Invadido', edited_at = clock_timestamp()
  where id = '00000000-0000-4000-8000-00000000000a' returning id
$$, 'outra conta não altera o perfil');

select throws_ok($$
  insert into public.profiles (id, name, edited_at)
  values ('00000000-0000-4000-8000-00000000000c', 'Forjado', now())
$$, '42501', null, 'uma conta não cria perfil em nome de outra');

set local role anon;
select throws_ok('select id from public.profiles', '42501', null, 'sem login não há leitura');

reset role;
delete from auth.users where id = '00000000-0000-4000-8000-00000000000a';
select is_empty($$
  select id from public.profiles where id = '00000000-0000-4000-8000-00000000000a'
$$, 'apagar a conta apaga o perfil');

select * from finish();
rollback;
