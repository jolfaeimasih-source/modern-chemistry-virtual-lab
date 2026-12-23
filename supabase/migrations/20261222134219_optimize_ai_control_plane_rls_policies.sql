-- Evaluate the JWT claim once per statement instead of once per row.
drop policy "Global admins can read AI agents" on public.ai_agents;
drop policy "Global admins can read AI tasks" on public.ai_tasks;
drop policy "Global admins can read AI agent runs" on public.ai_agent_runs;
drop policy "Global admins can read AI approvals" on public.ai_approvals;
drop policy "Global admins can read AI memory" on public.ai_memory;
drop policy "Global admins can read AI market research" on public.ai_market_research;
drop policy "Global admins can read AI audit logs" on public.ai_audit_logs;
drop policy "Global admins can read AI settings" on public.ai_settings;

create policy "Global admins can read AI agents" on public.ai_agents for select to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins can read AI tasks" on public.ai_tasks for select to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins can read AI agent runs" on public.ai_agent_runs for select to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins can read AI approvals" on public.ai_approvals for select to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins can read AI memory" on public.ai_memory for select to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins can read AI market research" on public.ai_market_research for select to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins can read AI audit logs" on public.ai_audit_logs for select to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Global admins can read AI settings" on public.ai_settings for select to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');