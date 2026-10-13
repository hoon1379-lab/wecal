create or replace function public.public_site_stats()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'members', (select count(*)::int from public.members),
    'calendars', (
      select count(*)::int
      from public.calendars
      where coalesce(is_ical, false) = false
        and type <> 'ICAL'
    ),
    'clubs', (select count(*)::int from public.calendars where type = 'CLUB'),
    'smallGroups', (select count(*)::int from public.calendars where type = 'SMALL'),
    'companies', (select count(*)::int from public.calendars where type = 'WORK')
  );
$$;

revoke all on function public.public_site_stats() from public;
grant execute on function public.public_site_stats() to anon, authenticated, service_role;
