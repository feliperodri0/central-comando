create extension if not exists pgcrypto with schema extensions;

create table private.secret_theme (
  only_row boolean primary key default true check (only_row),
  password_hash text not null check (password_hash ~ '^\$2[abxy]\$')
);

create table private.unlock_failures (
  user_id uuid not null references auth.users (id) on delete cascade,
  failed_at timestamptz not null default clock_timestamp()
);
create index unlock_failures_user_idx on private.unlock_failures (user_id, failed_at);

create table public.theme_unlocks (
  user_id uuid primary key references auth.users (id) on delete cascade,
  unlocked_at timestamptz not null default now()
);

alter table public.theme_unlocks enable row level security;
revoke all on public.theme_unlocks from anon, authenticated;
grant select on public.theme_unlocks to authenticated;
create policy "read own unlock" on public.theme_unlocks for select to authenticated
  using (user_id = (select auth.uid()));

create function public.unlock_secret_theme(password text) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  account uuid := auth.uid();
  stored_hash text;
begin
  if account is null then
    raise insufficient_privilege;
  end if;

  select password_hash into stored_hash from private.secret_theme;
  if stored_hash is null then
    return 'unavailable';
  end if;

  -- Serializes attempts so parallel calls cannot exceed the limit.
  perform pg_advisory_xact_lock(hashtextextended(account::text, 0));

  if (select count(*) from private.unlock_failures
      where user_id = account and failed_at > clock_timestamp() - interval '15 minutes') >= 5 then
    return 'rate_limited';
  end if;

  -- The failure is recorded before the comparison and the result is never returned:
  -- a caller able to force a rollback would otherwise test passwords for free.
  insert into private.unlock_failures (user_id) values (account);
  if extensions.crypt(password, stored_hash) = stored_hash then
    delete from private.unlock_failures where user_id = account;
    insert into public.theme_unlocks (user_id) values (account) on conflict do nothing;
  end if;
  return 'checked';
end;
$$;

create function public.lock_secret_theme() returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.theme_unlocks where user_id = auth.uid();
$$;

revoke all on function public.unlock_secret_theme(text) from public, anon;
revoke all on function public.lock_secret_theme() from public, anon;
grant execute on function public.unlock_secret_theme(text) to authenticated;
grant execute on function public.lock_secret_theme() to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('secret-theme', 'secret-theme', false, 1048576, array['image/jpeg', 'image/png', 'image/webp']);

create policy "read secret theme when unlocked" on storage.objects for select to authenticated
  using (
    bucket_id = 'secret-theme'
    and exists (select 1 from public.theme_unlocks where user_id = (select auth.uid()))
  );
