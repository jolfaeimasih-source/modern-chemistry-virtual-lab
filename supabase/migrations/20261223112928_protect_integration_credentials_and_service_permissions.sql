-- Do not expose credential references or webhook/API key hashes through the client API.
revoke select,insert,update on public.integration_connections from authenticated;
grant select(id,organization_id,provider,connection_name,connection_status,public_config,credential_configured,connected_at,last_error,created_at,updated_at) on public.integration_connections to authenticated;
grant insert(organization_id,provider,connection_name,public_config,created_by) on public.integration_connections to authenticated;
grant update(connection_name,public_config,updated_at) on public.integration_connections to authenticated;

revoke select,insert on public.integration_webhooks from authenticated;
grant select(id,connection_id,event_scope,endpoint_reference,status,created_at,last_received_at) on public.integration_webhooks to authenticated;

revoke select on public.organization_api_clients from authenticated;
grant select(id,organization_id,client_name,key_prefix,scopes,created_by,last_used_at,expires_at,revoked_at,created_at) on public.organization_api_clients to authenticated;

create policy "Requesters can cancel pending service requests" on public.lab_service_requests for update to authenticated
using(requester_user_id=(select auth.uid()) and status in('submitted','under_review','quoted'))
with check(requester_user_id=(select auth.uid()) and status='cancelled');

create or replace function private.accept_lab_service_quote(target_quote_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare actor uuid:=auth.uid(); quote_row public.lab_service_quotes%rowtype; request_row public.lab_service_requests%rowtype; new_order_id uuid;
begin
 if actor is null then raise exception using errcode='42501',message='Authentication required'; end if;
 select * into quote_row from public.lab_service_quotes where id=target_quote_id for update;
 if quote_row.id is null or quote_row.status<>'pending' or (quote_row.valid_until is not null and quote_row.valid_until<=now()) then raise exception using errcode='22023',message='Quote is unavailable or expired'; end if;
 select * into request_row from public.lab_service_requests where id=quote_row.request_id for update;
 if request_row.requester_user_id<>actor and (request_row.requester_organization_id is null or not private.has_organization_role(request_row.requester_organization_id,array['owner','org_admin','billing_manager']::text[])) then
  raise exception using errcode='42501',message='Only the requester or organization billing manager can accept this quote';
 end if;
 insert into public.lab_service_orders(request_id,quote_id,payer_user_id,payer_organization_id,status,total_amount,currency)
 values(request_row.id,quote_row.id,actor,request_row.requester_organization_id,'confirmed',quote_row.amount,quote_row.currency) returning id into new_order_id;
 update public.lab_service_quotes set status='accepted' where id=quote_row.id;
 update public.lab_service_requests set status='accepted',updated_at=now() where id=request_row.id;
 return new_order_id;
end;$function$;
