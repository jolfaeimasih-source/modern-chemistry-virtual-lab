create or replace function private.capture_platform_audit_event()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare row_data jsonb; entity_id_value text; org_id_value uuid; actor uuid:=auth.uid(); operation_name text:=lower(tg_op);
begin
 if tg_op='DELETE' then row_data:=to_jsonb(old); else row_data:=to_jsonb(new); end if;
 entity_id_value:=row_data->>'id';
 begin
  org_id_value:=coalesce(
   nullif(row_data->>'organization_id','')::uuid,
   nullif(row_data->>'lab_organization_id','')::uuid,
   nullif(row_data->>'requester_organization_id','')::uuid,
   nullif(row_data->>'payer_organization_id','')::uuid
  );
 exception when invalid_text_representation then org_id_value:=null;
 end;
 if tg_table_name='organizations' then org_id_value:=nullif(row_data->>'id','')::uuid; end if;
 insert into public.audit_events(actor_user_id,organization_id,event_type,entity_type,entity_id,outcome,summary,metadata)
 values(actor,org_id_value,tg_table_name||'.'||operation_name,tg_table_name,entity_id_value,'success',
  'Platform record '||operation_name,
  jsonb_build_object('table',tg_table_name,'operation',tg_op,'status',row_data->>'status','membership_status',row_data->>'membership_status'));
 if tg_op='DELETE' then return old; else return new; end if;
end;$function$;

drop trigger if exists audit_organizations on public.organizations;
create trigger audit_organizations after insert or update or delete on public.organizations for each row execute function private.capture_platform_audit_event();
drop trigger if exists audit_organization_members on public.organization_members;
create trigger audit_organization_members after insert or update or delete on public.organization_members for each row execute function private.capture_platform_audit_event();
drop trigger if exists audit_organization_invitations on public.organization_invitations;
create trigger audit_organization_invitations after insert or update or delete on public.organization_invitations for each row execute function private.capture_platform_audit_event();
drop trigger if exists audit_organization_join_requests on public.organization_join_requests;
create trigger audit_organization_join_requests after insert or update or delete on public.organization_join_requests for each row execute function private.capture_platform_audit_event();
drop trigger if exists audit_research_projects on public.research_projects;
create trigger audit_research_projects after insert or update or delete on public.research_projects for each row execute function private.capture_platform_audit_event();
drop trigger if exists audit_experiment_runs on public.experiment_runs;
create trigger audit_experiment_runs after insert or update or delete on public.experiment_runs for each row execute function private.capture_platform_audit_event();
drop trigger if exists audit_research_articles on public.research_articles;
create trigger audit_research_articles after insert or update or delete on public.research_articles for each row execute function private.capture_platform_audit_event();
drop trigger if exists audit_lab_service_requests on public.lab_service_requests;
create trigger audit_lab_service_requests after insert or update or delete on public.lab_service_requests for each row execute function private.capture_platform_audit_event();
drop trigger if exists audit_lab_service_orders on public.lab_service_orders;
create trigger audit_lab_service_orders after insert or update or delete on public.lab_service_orders for each row execute function private.capture_platform_audit_event();
drop trigger if exists audit_product_orders on public.product_orders;
create trigger audit_product_orders after insert or update or delete on public.product_orders for each row execute function private.capture_platform_audit_event();
drop trigger if exists audit_integration_connections on public.integration_connections;
create trigger audit_integration_connections after insert or update or delete on public.integration_connections for each row execute function private.capture_platform_audit_event();
drop trigger if exists audit_support_tickets on public.support_tickets;
create trigger audit_support_tickets after insert or update or delete on public.support_tickets for each row execute function private.capture_platform_audit_event();
