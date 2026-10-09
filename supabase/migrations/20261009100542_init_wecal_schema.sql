create extension if not exists pgcrypto;

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  created_at timestamptz not null default now()
);

create table public.members (
  id text primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  is_me boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.calendars (
  id text primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  type text not null check (type in ('KYE', 'CLUB', 'SMALL', 'WORK', 'ICAL')),
  color text not null,
  role text not null check (role in ('OWNER', 'ADMIN', 'MEMBER', 'VIEWER')),
  can_write boolean not null default false,
  is_ical boolean not null default false,
  dues_amount integer,
  kye_recipient_month text,
  kye_recipient_id text references public.members(id) on delete set null,
  kye_day smallint check (kye_day between 1 and 31),
  ical_url text,
  created_at timestamptz not null default now()
);

create table public.calendar_members (
  calendar_id text not null references public.calendars(id) on delete cascade,
  member_id text not null references public.members(id) on delete cascade,
  primary key (calendar_id, member_id)
);

create table public.events (
  id text primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  calendar_id text not null references public.calendars(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  start_time timestamptz not null,
  end_time timestamptz not null,
  is_all_day boolean not null default false,
  location text,
  work_type text check (
    work_type is null or work_type in ('FIELD', 'TRIP', 'WORK_FROM_HOME', 'LEAVE', 'MEETING')
  ),
  visibility text not null default 'PUBLIC' check (visibility in ('PUBLIC', 'BUSY')),
  has_poll boolean not null default false,
  poll_id text,
  capacity_limit integer check (capacity_limit is null or capacity_limit > 0),
  allow_waitlist boolean not null default false,
  allow_guest boolean not null default false,
  is_kye_day boolean not null default false,
  bulk_group_id text,
  cross_post_group_id text,
  created_by text not null references public.members(id),
  recurrence_note text,
  created_at timestamptz not null default now(),
  constraint events_time_order check (end_time > start_time),
  constraint events_poll_consistency check (
    (has_poll = true and poll_id is not null) or
    (has_poll = false and poll_id is null)
  )
);

create index events_calendar_start_idx on public.events(calendar_id, start_time);
create index events_workspace_start_idx on public.events(workspace_id, start_time);
create index events_cross_post_idx on public.events(cross_post_group_id)
  where cross_post_group_id is not null;

create table public.poll_responses (
  event_id text not null references public.events(id) on delete cascade,
  poll_id text not null,
  user_id text not null references public.members(id) on delete cascade,
  status text not null check (status in ('CONFIRMED', 'WAITLIST', 'DECLINED')),
  guest_count integer not null default 0 check (guest_count between 0 and 1),
  responded_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create index poll_responses_poll_idx on public.poll_responses(poll_id);

create table public.dues_records (
  calendar_id text not null references public.calendars(id) on delete cascade,
  month text not null check (month ~ '^[0-9]{4}-[0-9]{2}$'),
  user_id text not null references public.members(id) on delete cascade,
  paid boolean not null default false,
  amount integer not null check (amount >= 0),
  matched_from text,
  updated_at timestamptz not null default now(),
  primary key (calendar_id, month, user_id)
);

create table public.notifications (
  id text primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  channel text not null check (channel in ('KAKAO', 'PUSH')),
  message text not null,
  created_at timestamptz not null default now(),
  calendar_id text not null references public.calendars(id) on delete cascade,
  title text not null
);

create index notifications_calendar_created_idx
  on public.notifications(calendar_id, created_at desc);

create table public.workspace_settings (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  show_lunar boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;
alter table public.members enable row level security;
alter table public.calendars enable row level security;
alter table public.calendar_members enable row level security;
alter table public.events enable row level security;
alter table public.poll_responses enable row level security;
alter table public.dues_records enable row level security;
alter table public.notifications enable row level security;
alter table public.workspace_settings enable row level security;

create policy "demo workspace access" on public.workspaces
  for all to anon, authenticated
  using (slug = 'wecal-demo')
  with check (slug = 'wecal-demo');

create policy "demo members access" on public.members
  for all to anon, authenticated
  using (workspace_id = (select id from public.workspaces where slug = 'wecal-demo'))
  with check (workspace_id = (select id from public.workspaces where slug = 'wecal-demo'));

create policy "demo calendars access" on public.calendars
  for all to anon, authenticated
  using (workspace_id = (select id from public.workspaces where slug = 'wecal-demo'))
  with check (workspace_id = (select id from public.workspaces where slug = 'wecal-demo'));

create policy "demo calendar members access" on public.calendar_members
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

create policy "demo events access" on public.events
  for all to anon, authenticated
  using (workspace_id = (select id from public.workspaces where slug = 'wecal-demo'))
  with check (
    workspace_id = (select id from public.workspaces where slug = 'wecal-demo')
    and calendar_id in (
      select id from public.calendars
      where workspace_id = (select id from public.workspaces where slug = 'wecal-demo')
        and can_write = true
        and is_ical = false
    )
  );

create policy "demo poll responses access" on public.poll_responses
  for all to anon, authenticated
  using (
    event_id in (
      select id from public.events
      where workspace_id = (select id from public.workspaces where slug = 'wecal-demo')
    )
  )
  with check (
    event_id in (
      select id from public.events
      where workspace_id = (select id from public.workspaces where slug = 'wecal-demo')
    )
  );

create policy "demo dues access" on public.dues_records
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

create policy "demo notifications access" on public.notifications
  for all to anon, authenticated
  using (workspace_id = (select id from public.workspaces where slug = 'wecal-demo'))
  with check (workspace_id = (select id from public.workspaces where slug = 'wecal-demo'));

create policy "demo settings access" on public.workspace_settings
  for all to anon, authenticated
  using (workspace_id = (select id from public.workspaces where slug = 'wecal-demo'))
  with check (workspace_id = (select id from public.workspaces where slug = 'wecal-demo'));

grant select, insert, update, delete on all tables in schema public to anon, authenticated;

insert into public.workspaces (slug, name)
values ('wecal-demo', 'WeCal Demo')
on conflict (slug) do update set name = excluded.name;

insert into public.members (id, workspace_id, name, is_me)
select seed.id, workspace.id, seed.name, seed.is_me
from (
  values
    ('user_me', '김뉴비', true),
    ('user_hong', '홍길동', false),
    ('user_kim', '김철수', false),
    ('user_lee', '이영희', false),
    ('user_park', '박민수', false),
    ('user_choi', '최다은', false)
) as seed(id, name, is_me)
cross join (select id from public.workspaces where slug = 'wecal-demo') workspace
on conflict (id) do update set name = excluded.name, is_me = excluded.is_me;

insert into public.calendars (
  id, workspace_id, name, type, color, role, can_write, is_ical,
  dues_amount, kye_recipient_month, kye_recipient_id, kye_day, ical_url
)
select seed.id, workspace.id, seed.name, seed.type, seed.color, seed.role,
  seed.can_write, seed.is_ical, seed.dues_amount, seed.kye_recipient_month,
  seed.kye_recipient_id, seed.kye_day, seed.ical_url
from (
  values
    ('cal_kye_01', '삼총사 곗돈', 'KYE', '#16a34a', 'OWNER', true, false, 50000, '2026-10', 'user_hong', 15::smallint, null),
    ('cal_club_01', '서울 러닝 크루', 'CLUB', '#ca8a04', 'ADMIN', true, false, 10000, null, null, null::smallint, null),
    ('cal_small_board_01', '보드게임 4인', 'SMALL', '#ea580c', 'OWNER', true, false, null, null, null, null::smallint, null),
    ('cal_work_team_01', '프로덕트 TF', 'WORK', '#7c3aed', 'MEMBER', true, false, null, null, null, null::smallint, null),
    ('cal_ical_google_01', 'Google 휴가 (읽기)', 'ICAL', '#64748b', 'VIEWER', false, true, null, null, null, null::smallint, 'webcal://calendar.google.com/example/wecal.ics'),
    ('cal_hr_readonly', '인사팀', 'WORK', '#9333ea', 'VIEWER', false, false, null, null, null, null::smallint, null)
) as seed(
  id, name, type, color, role, can_write, is_ical, dues_amount,
  kye_recipient_month, kye_recipient_id, kye_day, ical_url
)
cross join (select id from public.workspaces where slug = 'wecal-demo') workspace
on conflict (id) do update set
  name = excluded.name,
  type = excluded.type,
  color = excluded.color,
  role = excluded.role,
  can_write = excluded.can_write,
  is_ical = excluded.is_ical;

insert into public.calendar_members (calendar_id, member_id)
values
  ('cal_kye_01', 'user_me'), ('cal_kye_01', 'user_hong'),
  ('cal_kye_01', 'user_kim'), ('cal_kye_01', 'user_lee'),
  ('cal_club_01', 'user_me'), ('cal_club_01', 'user_hong'),
  ('cal_club_01', 'user_kim'), ('cal_club_01', 'user_lee'),
  ('cal_club_01', 'user_park'), ('cal_club_01', 'user_choi'),
  ('cal_small_board_01', 'user_me'), ('cal_small_board_01', 'user_hong'),
  ('cal_small_board_01', 'user_kim'), ('cal_small_board_01', 'user_lee'),
  ('cal_work_team_01', 'user_me'), ('cal_work_team_01', 'user_hong'),
  ('cal_work_team_01', 'user_kim'), ('cal_work_team_01', 'user_lee'),
  ('cal_ical_google_01', 'user_me'),
  ('cal_hr_readonly', 'user_me'), ('cal_hr_readonly', 'user_hong')
on conflict do nothing;

insert into public.workspace_settings (workspace_id, show_lunar)
select id, true from public.workspaces where slug = 'wecal-demo'
on conflict (workspace_id) do nothing;

insert into public.events (
  id, workspace_id, calendar_id, title, start_time, end_time, is_all_day,
  location, work_type, visibility, has_poll, poll_id, capacity_limit,
  allow_waitlist, allow_guest, is_kye_day, created_by
)
select seed.id, workspace.id, seed.calendar_id, seed.title,
  seed.start_time::timestamptz, seed.end_time::timestamptz, seed.is_all_day,
  seed.location, seed.work_type, seed.visibility, seed.has_poll, seed.poll_id,
  seed.capacity_limit, seed.allow_waitlist, seed.allow_guest, seed.is_kye_day,
  seed.created_by
from (
  values
    ('evt_wfh_06', 'cal_work_team_01', '재택근무 (Remote)', '2026-10-06T09:00:00+09:00', '2026-10-06T18:00:00+09:00', true, null, 'WORK_FROM_HOME', 'PUBLIC', false, null, null::integer, false, false, false, 'user_me'),
    ('evt_wfh_08', 'cal_work_team_01', '재택근무 (Remote)', '2026-10-08T09:00:00+09:00', '2026-10-08T18:00:00+09:00', true, null, 'WORK_FROM_HOME', 'PUBLIC', false, null, null::integer, false, false, false, 'user_me'),
    ('evt_run_10', 'cal_club_01', '한강 정기런', '2026-10-10T07:00:00+09:00', '2026-10-10T09:00:00+09:00', false, '여의도 공원', null, 'PUBLIC', true, 'poll_run_10', 8, true, true, false, 'user_me'),
    ('evt_cap_11', 'cal_club_01', '나이트런 (정원 2)', '2026-10-11T20:00:00+09:00', '2026-10-11T21:30:00+09:00', false, '반포 한강공원', null, 'PUBLIC', true, 'poll_cap_11', 2, true, false, false, 'user_me'),
    ('evt_kye_15', 'cal_kye_01', '10월 곗날 · 홍길동 수령', '2026-10-15T19:00:00+09:00', '2026-10-15T21:00:00+09:00', false, '마포 삼겹살', null, 'PUBLIC', true, 'poll_kye_15', null::integer, false, false, true, 'user_me'),
    ('evt_board_09', 'cal_small_board_01', '한글날 보드게임', '2026-10-09T14:00:00+09:00', '2026-10-09T18:00:00+09:00', false, '합정 보드카페', null, 'PUBLIC', true, 'poll_board_09', 4, false, false, false, 'user_me'),
    ('evt_busy_14', 'cal_work_team_01', '임원 보고 준비', '2026-10-14T14:00:00+09:00', '2026-10-14T16:00:00+09:00', false, null, 'MEETING', 'BUSY', false, null, null::integer, false, false, false, 'user_hong'),
    ('evt_field_14', 'cal_work_team_01', '고객사 외근', '2026-10-14T10:00:00+09:00', '2026-10-14T12:00:00+09:00', false, null, 'FIELD', 'PUBLIC', false, null, null::integer, false, false, false, 'user_kim'),
    ('evt_club_overlap', 'cal_club_01', '코스 답사', '2026-10-14T14:00:00+09:00', '2026-10-14T16:00:00+09:00', false, '남산', null, 'PUBLIC', false, null, null::integer, false, false, false, 'user_me'),
    ('evt_ical_20', 'cal_ical_google_01', '개인 연차 (iCal)', '2026-10-20T09:00:00+09:00', '2026-10-20T18:00:00+09:00', true, null, 'LEAVE', 'PUBLIC', false, null, null::integer, false, false, false, 'user_me'),
    ('evt_vote_today', 'cal_club_01', '주말 코스 투표 마감', '2026-10-09T18:00:00+09:00', '2026-10-09T21:00:00+09:00', false, null, null, 'PUBLIC', true, 'poll_today_vote', 10, true, true, false, 'user_me')
) as seed(
  id, calendar_id, title, start_time, end_time, is_all_day, location,
  work_type, visibility, has_poll, poll_id, capacity_limit, allow_waitlist,
  allow_guest, is_kye_day, created_by
)
cross join (select id from public.workspaces where slug = 'wecal-demo') workspace
on conflict (id) do nothing;

insert into public.poll_responses (poll_id, event_id, user_id, status, guest_count)
values
  ('poll_cap_11', 'evt_cap_11', 'user_me', 'CONFIRMED', 0),
  ('poll_cap_11', 'evt_cap_11', 'user_hong', 'CONFIRMED', 0),
  ('poll_cap_11', 'evt_cap_11', 'user_kim', 'WAITLIST', 0),
  ('poll_run_10', 'evt_run_10', 'user_me', 'CONFIRMED', 1),
  ('poll_run_10', 'evt_run_10', 'user_lee', 'DECLINED', 0),
  ('poll_board_09', 'evt_board_09', 'user_me', 'CONFIRMED', 0),
  ('poll_board_09', 'evt_board_09', 'user_hong', 'CONFIRMED', 0),
  ('poll_today_vote', 'evt_vote_today', 'user_hong', 'CONFIRMED', 0)
on conflict (event_id, user_id) do nothing;

insert into public.dues_records (
  calendar_id, month, user_id, paid, amount, matched_from
)
values
  ('cal_kye_01', '2026-10', 'user_me', true, 50000, 'CSV'),
  ('cal_kye_01', '2026-10', 'user_hong', true, 50000, 'SMS'),
  ('cal_kye_01', '2026-10', 'user_kim', false, 50000, null),
  ('cal_kye_01', '2026-10', 'user_lee', false, 50000, null),
  ('cal_club_01', '2026-10', 'user_me', true, 10000, null),
  ('cal_club_01', '2026-10', 'user_hong', true, 10000, null),
  ('cal_club_01', '2026-10', 'user_kim', false, 10000, null),
  ('cal_club_01', '2026-10', 'user_lee', true, 10000, null),
  ('cal_club_01', '2026-10', 'user_park', false, 10000, null),
  ('cal_club_01', '2026-10', 'user_choi', true, 10000, null)
on conflict (calendar_id, month, user_id) do nothing;

insert into public.notifications (
  id, workspace_id, channel, message, created_at, calendar_id, title
)
select
  'ntf_seed',
  workspace.id,
  'KAKAO',
  '📢 [계모임 알림] 이번 달 회비(5만원) 입금일입니다. 잊지 말고 송금해 주세요!',
  '2026-10-12T09:00:00+09:00'::timestamptz,
  'cal_kye_01',
  '회비 D-3'
from (select id from public.workspaces where slug = 'wecal-demo') workspace
on conflict (id) do nothing;
