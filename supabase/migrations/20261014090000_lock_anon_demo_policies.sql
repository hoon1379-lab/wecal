-- Server routes should use SUPABASE_SERVICE_ROLE_KEY (bypasses RLS).
-- Anon/authenticated browser keys must not read password hashes, session
-- tokens, OTPs, or other members' calendars.

drop policy if exists "demo members access" on public.members;
drop policy if exists "demo accounts access" on public.accounts;
drop policy if exists "demo email otps access" on public.email_otps;

do $$
declare
  rec record;
begin
  for rec in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and policyname like 'demo %'
  loop
    execute format('drop policy if exists %I on %I.%I', rec.policyname, rec.schemaname, rec.tablename);
  end loop;
end
$$;
