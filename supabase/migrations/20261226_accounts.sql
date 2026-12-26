-- Don't Eat Me: the player accounts. Only the function "accounts" may touch them, never the public web address of the project.
create table if not exists public.users(
  id serial primary key, username text unique not null, pass text not null, data jsonb not null,
  best int not null default 0, wins int not null default 0, ver int not null default 0, created timestamptz not null default now());
alter table public.users enable row level security;
revoke all on public.users from anon, authenticated;
revoke all on sequence public.users_id_seq from anon, authenticated;
