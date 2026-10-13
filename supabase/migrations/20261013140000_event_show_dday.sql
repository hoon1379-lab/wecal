alter table public.events
  add column if not exists show_dday boolean not null default false;
