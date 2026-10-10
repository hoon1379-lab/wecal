alter table public.accounts add column if not exists kakao_id text;
alter table public.accounts add column if not exists kakao_access_token text;
alter table public.accounts add column if not exists kakao_refresh_token text;
alter table public.accounts add column if not exists kakao_authenticated_at timestamptz;

create unique index if not exists accounts_kakao_id_uidx
  on public.accounts (workspace_id, kakao_id)
  where kakao_id is not null;
