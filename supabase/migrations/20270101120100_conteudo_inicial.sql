create function private.create_initial_content() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  routine uuid := gen_random_uuid();
  studies uuid := gen_random_uuid();
  finances uuid := gen_random_uuid();
  my_day uuid := gen_random_uuid();
  deadlines uuid := gen_random_uuid();
  notes uuid := gen_random_uuid();
begin
  insert into public.topics (id, user_id, name, image_key, position, edited_at) values
    (routine, new.id, 'Rotina', 'rotina', 0, now()),
    (studies, new.id, 'Estudos', 'estudos', 1, now()),
    (finances, new.id, 'Finanças', 'financas', 2, now());

  insert into public.pages (id, user_id, topic_id, name, type, position, edited_at) values
    (my_day, new.id, routine, 'Meu dia', 'lista', 0, now()),
    (deadlines, new.id, studies, 'Matérias e prazos', 'lista', 0, now()),
    (notes, new.id, studies, 'Anotações', 'notas', 1, now()),
    (gen_random_uuid(), new.id, finances, 'Entradas e saídas', 'financas', 0, now());

  insert into public.items (id, user_id, page_id, title, detail, edited_at) values
    (gen_random_uuid(), new.id, my_day, 'Alongamento', '10 minutos', now()),
    (gen_random_uuid(), new.id, my_day, 'Ler antes de dormir', '', now()),
    (gen_random_uuid(), new.id, deadlines, 'Revisar capítulo 3', 'Fazer resumo', now()),
    (gen_random_uuid(), new.id, deadlines, 'Entregar trabalho', '', now()),
    (gen_random_uuid(), new.id, notes, 'Ideias para estudar melhor', 'Blocos de 25 minutos com pausa curta', now());

  return new;
end;
$$;

revoke all on function private.create_initial_content() from public, anon, authenticated;

create trigger create_initial_content after insert on auth.users
  for each row execute function private.create_initial_content();
