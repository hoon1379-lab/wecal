create table if not exists public.calendar_departures (
  calendar_id text not null references public.calendars(id) on delete cascade,
  member_id text not null references public.members(id) on delete cascade,
  left_at timestamptz not null default now(),
  primary key (calendar_id, member_id)
);

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  member_id text not null references public.members(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index if not exists push_subscriptions_member_idx
  on public.push_subscriptions(member_id);

alter table public.calendar_departures enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists "demo calendar departures access" on public.calendar_departures;
create policy "demo calendar departures access" on public.calendar_departures
  for all to anon, authenticated
  using (
    calendar_id in (
      select id from public.calendars
      where workspace_id = (select id from public.workspaces where slug = 'wecal-demo')
    )
  )
  with check (
    calendar_id in (
      select id from public.calendars
      where workspace_id = (select id from public.workspaces where slug = 'wecal-demo')
    )
  );

drop policy if exists "demo push subscriptions access" on public.push_subscriptions;
create policy "demo push subscriptions access" on public.push_subscriptions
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
