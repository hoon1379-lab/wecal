create table public.calendar_invites (
  token text primary key,
  calendar_id text not null unique references public.calendars (id) on delete cascade,
  created_by text not null references public.members (id),
  created_at timestamptz not null default now()
);

create index calendar_invites_created_by_idx on public.calendar_invites (created_by);

alter table public.calendar_invites enable row level security;

create policy "demo calendar invites access"
  on public.calendar_invites
  for all
  to anon, authenticated
  using (
    calendar_id in (
      select id
      from public.calendars
      where workspace_id = (
        select id from public.workspaces where slug = 'wecal-demo'
      )
    )
  )
  with check (
    calendar_id in (
      select id
      from public.calendars
      where workspace_id = (
        select id from public.workspaces where slug = 'wecal-demo'
      )
    )
  );

create table public.improvements (
  id text primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  body text not null check (char_length(body) between 1 and 1000),
  created_by text not null references public.members (id),
  created_at timestamptz not null default now()
);

create index improvements_workspace_idx on public.improvements (workspace_id);
create index improvements_created_by_idx on public.improvements (created_by);

alter table public.improvements enable row level security;

create policy "demo improvements access"
  on public.improvements
  for all
  to anon, authenticated
  using (
    workspace_id = (
      select id from public.workspaces where slug = 'wecal-demo'
    )
  )
  with check (
    workspace_id = (
      select id from public.workspaces where slug = 'wecal-demo'
    )
  );
