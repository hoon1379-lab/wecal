alter table public.calendars
  add column if not exists billing_trial_started_at timestamptz,
  add column if not exists billing_trial_notice_2d_at timestamptz,
  add column if not exists billing_trial_notice_1d_at timestamptz;
