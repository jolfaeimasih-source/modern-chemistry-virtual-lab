-- Allow global administrators to curate the public-source allowlist.
create policy "Global admins can add market sources"
  on public.ai_market_sources for insert to authenticated
  with check ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
create policy "Global admins can update market sources"
  on public.ai_market_sources for update to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'admin')
  with check ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
create policy "Global admins can remove market sources"
  on public.ai_market_sources for delete to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
