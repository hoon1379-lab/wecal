alter table public.members
  add column if not exists phone text;

alter table public.accounts
  add column if not exists email text,
  add column if not exists password_hash text;

alter table public.accounts drop constraint if exists accounts_provider_check;
alter table public.accounts
  add constraint accounts_provider_check
  check (provider in ('kakao', 'google', 'naver', 'apple', 'email'));

create unique index if not exists accounts_email_uidx
  on public.accounts (workspace_id, email)
  where email is not null;

alter table public.calendars
  add column if not exists share_member_phones boolean not null default false;
