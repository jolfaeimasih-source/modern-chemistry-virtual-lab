create index if not exists organization_members_ended_by_idx on public.organization_members(ended_by);
create index if not exists organization_members_invited_by_idx on public.organization_members(invited_by);
create index if not exists organization_member_events_membership_idx on public.organization_member_events(membership_id);
create index if not exists organization_member_events_actor_idx on public.organization_member_events(actor_user_id);
