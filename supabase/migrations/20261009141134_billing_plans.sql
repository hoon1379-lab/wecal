alter table public.workspace_settings
  add column billing_plan text
    check (billing_plan is null or billing_plan in ('seat14', 'seat100')),
  add column billing_selected_at timestamptz;
