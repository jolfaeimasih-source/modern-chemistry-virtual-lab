-- Restrict table-level access to the governed market discovery tables.
revoke all on public.ai_market_sources, public.ai_market_evidence from public, anon, authenticated;

grant select, insert, update, delete on public.ai_market_sources to authenticated;
grant select on public.ai_market_evidence to authenticated;
grant all on public.ai_market_sources, public.ai_market_evidence to service_role;
