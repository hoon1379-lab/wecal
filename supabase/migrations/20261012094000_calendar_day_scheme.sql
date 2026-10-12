alter table public.calendars
  add column if not exists day_scheme text not null default 'NONE';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'calendars_day_scheme_check'
  ) then
    alter table public.calendars
      add constraint calendars_day_scheme_check
      check (day_scheme in ('NONE', 'FIVE', 'TEN'));
  end if;
end $$;

update public.calendars
  set day_scheme = 'FIVE'
  where id = 'cal_kye_01';
