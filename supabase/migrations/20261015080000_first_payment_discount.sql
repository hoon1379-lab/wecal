alter table public.accounts
  add column if not exists first_paid_at timestamptz;
