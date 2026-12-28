-- Admin-only aggregated reporting views for product knowledge analytics.
create view public.product_knowledge_monthly_metrics
with (security_invoker = true)
as
select
  date_trunc('month', e.occurred_at)::date as month,
  e.profile_id,
  e.use_case_id,
  e.event_type,
  e.source_channel,
  count(*)::bigint as event_count,
  count(distinct e.user_id)::bigint as unique_users,
  count(distinct e.organization_id)::bigint as unique_organizations
from public.product_knowledge_events e
where ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
group by 1,2,3,4,5;

create view public.product_knowledge_catalog_coverage
with (security_invoker = true)
as
select
  source_kind,
  verification_status,
  count(*)::bigint as profile_count,
  count(*) filter (where scientific_summary is not null and length(trim(scientific_summary)) > 0)::bigint as with_scientific_summary,
  count(*) filter (where operating_principle is not null and length(trim(operating_principle)) > 0)::bigint as with_operating_principle,
  count(*) filter (where safety_context is not null and length(trim(safety_context)) > 0)::bigint as with_safety_context
from public.scientific_product_profiles
where ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
group by source_kind, verification_status;

grant select on public.product_knowledge_monthly_metrics to authenticated;
grant select on public.product_knowledge_catalog_coverage to authenticated;
