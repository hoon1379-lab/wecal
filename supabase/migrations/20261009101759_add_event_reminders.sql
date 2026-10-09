create table public.event_reminders (
  event_id text not null references public.events(id) on delete cascade,
  offset_minutes integer not null check (
    offset_minutes in (10080, 2880, 1440, 720, 240, 120, 60, 30, 10)
  ),
  channel text not null default 'PUSH' check (channel in ('PUSH', 'KAKAO')),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (event_id, offset_minutes, channel)
);

alter table public.event_reminders enable row level security;

create policy "demo event reminders access" on public.event_reminders
  for all to anon, authenticated
  using (
    event_id in (
      select id
      from public.events
      where workspace_id = (
        select id from public.workspaces where slug = 'wecal-demo'
      )
    )
  )
  with check (
    event_id in (
      select id
      from public.events
      where workspace_id = (
        select id from public.workspaces where slug = 'wecal-demo'
      )
    )
  );

grant select, insert, update, delete
  on public.event_reminders
  to anon, authenticated;
