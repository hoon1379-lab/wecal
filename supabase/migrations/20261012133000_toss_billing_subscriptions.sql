alter table public.calendars
  add column if not exists toss_customer_key text,
  add column if not exists toss_billing_key text,
  add column if not exists billing_card_label text,
  add column if not exists billing_next_charge_at timestamptz,
  add column if not exists billing_last_charged_at timestamptz,
  add column if not exists billing_last_payment_key text,
  add column if not exists billing_payer_id text;

create table if not exists public.billing_checkouts (
  customer_key text primary key,
  calendar_id text not null references public.calendars(id) on delete cascade,
  plan text not null check (plan in ('seat4', 'seat14', 'seat100')),
  member_id text,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.billing_charges (
  id text primary key,
  calendar_id text not null references public.calendars(id) on delete cascade,
  plan text not null check (plan in ('seat4', 'seat14', 'seat100')),
  amount integer not null check (amount > 0),
  order_id text not null unique,
  payment_key text,
  status text not null check (status in ('paid', 'failed')),
  message text,
  charged_at timestamptz not null default now()
);

create index if not exists billing_charges_calendar_idx
  on public.billing_charges(calendar_id, charged_at desc);
create index if not exists calendars_billing_next_charge_idx
  on public.calendars(billing_next_charge_at)
  where toss_billing_key is not null;

alter table public.billing_checkouts enable row level security;
alter table public.billing_charges enable row level security;

drop policy if exists "demo billing checkouts access" on public.billing_checkouts;
create policy "demo billing checkouts access" on public.billing_checkouts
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

drop policy if exists "demo billing charges access" on public.billing_charges;
create policy "demo billing charges access" on public.billing_charges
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
