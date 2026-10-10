alter table public.calendars
  add column if not exists billing_plan text
    check (billing_plan is null or billing_plan in ('seat14', 'seat100')),
  add column if not exists billing_selected_at timestamptz;
