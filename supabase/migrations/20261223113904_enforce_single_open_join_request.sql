drop index if exists public.organization_join_requests_one_pending_idx;
create unique index organization_join_requests_one_open_idx on public.organization_join_requests(organization_id,requester_user_id) where status in('pending','needs_info');
