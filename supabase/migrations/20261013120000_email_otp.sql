alter table public.accounts
  add column if not exists email_verified_at timestamptz;

create table if not exists public.email_otps (
  id text primary key,
  email text not null,
  purpose text not null check (purpose in ('signup', 'reset_password')),
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists email_otps_lookup_idx
  on public.email_otps (email, purpose, created_at desc);

alter table public.email_otps enable row level security;

drop policy if exists "demo email otps access" on public.email_otps;
create policy "demo email otps access" on public.email_otps
  for all to anon, authenticated
  using (true)
  with check (true);

grant select, insert, update, delete on public.email_otps to anon, authenticated;
