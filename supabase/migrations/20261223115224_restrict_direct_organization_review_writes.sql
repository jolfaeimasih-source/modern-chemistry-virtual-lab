drop policy if exists "Global admins can add organization review events" on public.organization_review_events;
revoke insert on public.organization_review_events from anon,authenticated;
revoke update(status) on public.organizations from anon,authenticated;
