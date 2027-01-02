begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ana@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

select results_eq(
  'select name from public.topics order by position',
  array['Rotina', 'Estudos', 'Finanças'],
  'a conta nova recebe os três tópicos');

select results_eq(
  'select p.name from public.pages p join public.topics t on t.id = p.topic_id order by t.position, p.position',
  array['Meu dia', 'Matérias e prazos', 'Anotações', 'Entradas e saídas'],
  'a conta nova recebe as páginas');

select results_eq(
  $$select t.name, count(i.id) from public.topics t
    join public.pages p on p.topic_id = t.id
    left join public.items i on i.page_id = p.id
    group by t.name, t.position order by t.position$$,
  $$values ('Rotina'::text, 2::bigint), ('Estudos', 3), ('Finanças', 0)$$,
  'só Rotina e Estudos têm exemplos');

update public.topics set name = 'Meu ritmo', edited_at = clock_timestamp() where name = 'Rotina';
select isnt_empty($$select id from public.topics where name = 'Meu ritmo'$$, 'o conteúdo inicial pode ser editado');

update public.topics set deleted_at = now(), edited_at = clock_timestamp() where name = 'Estudos';
select isnt_empty($$select id from public.topics where name = 'Estudos' and deleted_at is not null$$, 'o conteúdo inicial pode ser excluído');

select * from finish();
rollback;
