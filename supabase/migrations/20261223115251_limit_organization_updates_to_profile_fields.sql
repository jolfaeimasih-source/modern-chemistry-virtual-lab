revoke update on public.organizations from anon,authenticated;
grant update(display_name,legal_name,registration_number,country_code,website,description) on public.organizations to authenticated;