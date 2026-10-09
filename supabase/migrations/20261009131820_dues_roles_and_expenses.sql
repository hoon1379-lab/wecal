alter table public.calendar_members
  add column role text not null default 'MEMBER'
  check (role in ('OWNER', 'ADMIN', 'MEMBER', 'VIEWER'));

update public.calendar_members
set role = 'OWNER'
where member_id = 'user_me'
  and calendar_id in ('cal_kye_01', 'cal_small_board_01');

update public.calendar_members
set role = 'ADMIN'
where member_id = 'user_me'
  and calendar_id = 'cal_club_01';

update public.calendar_members
set role = 'ADMIN'
where member_id = 'user_hong'
  and calendar_id in ('cal_kye_01', 'cal_club_01');

update public.calendar_members
set role = 'VIEWER'
where calendar_id in ('cal_hr_readonly', 'cal_ical_google_01');

alter table public.calendars
  add column share_dues_history boolean not null default false;

create table public.dues_expenses (
  id text primary key,
  calendar_id text not null references public.calendars(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  amount integer not null check (amount > 0),
  spent_on date not null,
  memo text,
  created_by text not null references public.members(id),
  created_at timestamptz not null default now()
);

create index dues_expenses_calendar_idx on public.dues_expenses(calendar_id);
create index dues_expenses_created_by_idx on public.dues_expenses(created_by);

alter table public.dues_expenses enable row level security;

create policy "demo dues expenses access" on public.dues_expenses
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

insert into public.dues_expenses (
  id, calendar_id, title, amount, spent_on, memo, created_by
)
values
  ('exp_kye_meal', 'cal_kye_01', '모임 회식', 120000, '2026-10-02', '삼겹살', 'user_me'),
  ('exp_kye_room', 'cal_kye_01', '장소 대관', 30000, '2026-10-05', '동네 모임방', 'user_hong'),
  ('exp_club_drink', 'cal_club_01', '러닝 후 음료', 25000, '2026-10-03', '한강 공원', 'user_me')
on conflict (id) do nothing;
