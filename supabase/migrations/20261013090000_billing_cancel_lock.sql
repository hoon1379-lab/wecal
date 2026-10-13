alter table public.calendars
  add column if not exists billing_decision_notice_at timestamptz,
  add column if not exists billing_cancel_at timestamptz,
  add column if not exists billing_write_locked boolean not null default false,
  add column if not exists billing_lapsed_at timestamptz;
