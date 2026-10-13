alter table public.calendars
  add column if not exists bank_name text,
  add column if not exists bank_account text,
  add column if not exists bank_holder text;

update public.calendars
set
  bank_name = '카카오뱅크',
  bank_account = '3333-01-1234567',
  bank_holder = '김뉴비'
where id in ('cal_club_01', 'cal_small_board_01')
  and bank_account is null;
