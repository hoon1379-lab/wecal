alter table public.calendars drop constraint if exists calendars_type_check;
alter table public.calendars
  add constraint calendars_type_check
  check (type in ('KYE', 'CLUB', 'SMALL', 'WORK', 'PERSONAL', 'COUPLE', 'ICAL'));

insert into public.calendars (
  id, workspace_id, name, type, color, role, can_write, is_ical
)
select
  'cal_couple_01',
  workspace.id,
  '우리 둘',
  'COUPLE',
  '#db2777',
  'OWNER',
  true,
  false
from (select id from public.workspaces where slug = 'wecal-demo') workspace
on conflict (id) do update set
  name = excluded.name,
  type = excluded.type,
  color = excluded.color,
  role = excluded.role,
  can_write = excluded.can_write,
  is_ical = excluded.is_ical;

insert into public.calendar_members (calendar_id, member_id, role)
values ('cal_couple_01', 'user_me', 'OWNER')
on conflict do nothing;

insert into public.events (
  id, workspace_id, calendar_id, title, start_time, end_time, is_all_day,
  location, work_type, visibility, has_poll, poll_id, capacity_limit,
  allow_waitlist, allow_guest, is_kye_day, created_by
)
select
  'evt_couple_18',
  workspace.id,
  'cal_couple_01',
  '저녁 약속',
  '2026-10-18T19:00:00+09:00'::timestamptz,
  '2026-10-18T21:00:00+09:00'::timestamptz,
  false,
  '합정',
  null,
  'PUBLIC',
  false,
  null,
  null,
  false,
  false,
  false,
  'user_me'
from (select id from public.workspaces where slug = 'wecal-demo') workspace
on conflict (id) do nothing;
