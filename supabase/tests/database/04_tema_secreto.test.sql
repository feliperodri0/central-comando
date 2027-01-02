begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'ana@example.com'),
  ('00000000-0000-4000-8000-00000000000b', 'bia@example.com'),
  ('00000000-0000-4000-8000-00000000000c', 'cris@example.com');
delete from private.secret_theme;
insert into storage.objects (bucket_id, name) values ('secret-theme', 'teste.jpg');

select is((select public from storage.buckets where id = 'secret-theme'), false, 'o bucket é privado');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

select is(public.unlock_secret_theme('senha-de-teste'), 'unavailable', 'sem senha cadastrada não há desbloqueio');

reset role;
select throws_ok($$insert into private.secret_theme (password_hash) values ('senha-de-teste')$$, '23514', null, 'a senha em texto puro não pode ser cadastrada');
insert into private.secret_theme (password_hash)
values (extensions.crypt('senha-de-teste', extensions.gen_salt('bf', 4)));
set local role authenticated;

create function pg_temp.read_only_error(attempt text) returns text language plpgsql as $$
begin
  perform set_config('transaction_read_only', 'on', true);
  perform public.unlock_secret_theme(attempt);
  return 'no error';
exception when others then
  return sqlerrm;
end;
$$;

select is(pg_temp.read_only_error('errada'), 'cannot execute INSERT in a read-only transaction', 'uma chamada somente leitura com a senha errada falha');
select is(pg_temp.read_only_error('senha-de-teste'), 'cannot execute INSERT in a read-only transaction', 'uma chamada somente leitura não revela a senha certa');

select is(public.unlock_secret_theme('errada'), 'checked', 'a resposta não diz que a senha está errada');
select is_empty('select user_id from public.theme_unlocks', 'a senha errada não desbloqueia');
select is_empty($$select name from storage.objects where bucket_id = 'secret-theme'$$, 'as imagens são negadas sem desbloqueio');
select throws_ok('select password_hash from private.secret_theme', '42501', null, 'o hash não é legível');
select throws_ok($$
  insert into public.theme_unlocks (user_id) values ('00000000-0000-4000-8000-00000000000a')
$$, '42501', null, 'a conta não registra o próprio desbloqueio');

select is(public.unlock_secret_theme('senha-de-teste'), 'checked', 'a resposta não diz que a senha está certa');
select isnt_empty('select user_id from public.theme_unlocks', 'o desbloqueio fica registrado');
select isnt_empty($$select name from storage.objects where bucket_id = 'secret-theme'$$, 'as imagens são liberadas');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
select is_empty($$select name from storage.objects where bucket_id = 'secret-theme'$$, 'o desbloqueio não vale para outra conta');

select public.unlock_secret_theme('errada') from generate_series(1, 5);
select is(public.unlock_secret_theme('senha-de-teste'), 'rate_limited', 'após cinco erros a conta precisa esperar');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select public.unlock_secret_theme(attempt)
from unnest(array['errada', 'errada', 'senha-de-teste', 'errada', 'errada']) as attempt;
select is(public.unlock_secret_theme('errada'), 'rate_limited', 'acertar a senha não zera as tentativas');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select lives_ok('select public.lock_secret_theme()', 'a conta tranca o tema de novo');
select is_empty($$select name from storage.objects where bucket_id = 'secret-theme'$$, 'trancar volta a negar as imagens');

set local role anon;
select throws_ok($$select public.unlock_secret_theme('senha-de-teste')$$, '42501', null, 'sem login não há desbloqueio');

select * from finish();
rollback;
