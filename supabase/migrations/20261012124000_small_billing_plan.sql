alter table public.calendars
  drop constraint if exists calendars_billing_plan_check;
alter table public.calendars
  add constraint calendars_billing_plan_check
  check (billing_plan is null or billing_plan in ('seat4', 'seat14', 'seat100'));

alter table public.workspace_settings
  drop constraint if exists workspace_settings_billing_plan_check;
alter table public.workspace_settings
  add constraint workspace_settings_billing_plan_check
  check (billing_plan is null or billing_plan in ('seat4', 'seat14', 'seat100'));
