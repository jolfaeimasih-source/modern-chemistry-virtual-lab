-- Restrict organization membership updates to role and status only.
-- Tenant identifiers and user identifiers must remain immutable through the Data API.

revoke update on table public.organization_members from authenticated;
grant update (member_role, membership_status) on table public.organization_members to authenticated;
