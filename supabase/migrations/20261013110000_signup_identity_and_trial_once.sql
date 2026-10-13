alter table public.members
  add column if not exists birth_date date;

alter table public.accounts
  add column if not exists trial_used_at timestamptz;

create table if not exists public.billing_trial_claims (
  billing_key_hash text primary key,
  member_id text not null references public.members(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.billing_trial_claims enable row level security;

drop policy if exists "demo billing trial claims access" on public.billing_trial_claims;
create policy "demo billing trial claims access" on public.billing_trial_claims
  for all to anon, authenticated
  using (
    member_id in (
      select id from public.members
      where workspace_id = (select id from public.workspaces where slug = 'wecal-demo')
    )
  )
  with check (
    member_id in (
      select id from public.members
      where workspace_id = (select id from public.workspaces where slug = 'wecal-demo')
    )
  );

grant select, insert, update, delete on public.billing_trial_claims to anon, authenticated;
