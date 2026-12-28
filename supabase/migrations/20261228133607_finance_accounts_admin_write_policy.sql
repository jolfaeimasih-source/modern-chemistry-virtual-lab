drop policy if exists "Global admins manage finance accounts" on public.finance_accounts;
create policy "Global admins insert finance accounts"
on public.finance_accounts for insert to authenticated
with check (((select auth.jwt())->'app_metadata'->>'role')='admin');
create policy "Global admins update finance accounts"
on public.finance_accounts for update to authenticated
using (((select auth.jwt())->'app_metadata'->>'role')='admin')
with check (((select auth.jwt())->'app_metadata'->>'role')='admin');
create policy "Global admins delete finance accounts"
on public.finance_accounts for delete to authenticated
using (((select auth.jwt())->'app_metadata'->>'role')='admin');