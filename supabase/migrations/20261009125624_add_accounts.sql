create table public.accounts (
  id text primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  member_id text not null unique references public.members(id) on delete cascade,
  provider text not null check (provider in ('kakao', 'google', 'naver', 'apple')),
  display_name text not null check (char_length(display_name) between 1 and 20),
  session_token text not null unique,
  created_at timestamptz not null default now()
);

create index accounts_workspace_provider_name_idx
  on public.accounts (workspace_id, provider, display_name);

alter table public.accounts enable row level security;

create policy "demo accounts access" on public.accounts
  for all to anon, authenticated
  using (workspace_id = (select id from public.workspaces where slug = 'wecal-demo'))
  with check (workspace_id = (select id from public.workspaces where slug = 'wecal-demo'));
