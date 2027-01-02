create table public.profiles (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 30),
  edited_at timestamptz not null,
  server_updated_at timestamptz not null default clock_timestamp(),
  deleted_at timestamptz
);

create trigger keep_latest_edit before insert or update on public.profiles
  for each row execute function private.keep_latest_edit();

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;

create policy "read own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "create own profile" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- The blank profile is dated in the past so that any name the person types wins over it.
create function private.create_profile() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, edited_at) values (new.id, 'epoch');
  return new;
end;
$$;

revoke all on function private.create_profile() from public, anon, authenticated;

create trigger create_profile after insert on auth.users
  for each row execute function private.create_profile();

insert into public.profiles (id, edited_at) select id, 'epoch' from auth.users;
