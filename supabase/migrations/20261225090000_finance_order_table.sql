-- Finance order table: import details, retrospective order links and trial orders.
alter table public.document_import_entries add column if not exists details jsonb;
create index if not exists document_import_entries_external_idx on public.document_import_entries(channel_id,external_order_id);
create index if not exists document_import_entries_internal_idx on public.document_import_entries(internal_order_id) where internal_order_id is not null;

create table public.order_trials (
 internal_order_id text primary key references public.orders(internal_order_id),
 paid_amount numeric(14,2) not null check(paid_amount>=0),
 goods_returned boolean not null default false,
 paid_in_expenses boolean not null default false,
 updated_by text not null, updated_at timestamptz not null default now()
);
alter table public.order_trials enable row level security;
revoke all on public.order_trials from public,anon,authenticated;
grant all on public.order_trials to service_role;

-- Every path that links an entry goes through this check: one Shopee order per WMS order.
create function public.wms_import_entry_link() returns trigger language plpgsql set search_path=public as $$
begin
 if tg_op='INSERT' and new.internal_order_id is null then
   select e.internal_order_id into new.internal_order_id from public.document_import_entries e
   where e.channel_id=new.channel_id and e.external_order_id=new.external_order_id and e.internal_order_id is not null limit 1;
 end if;
 if new.internal_order_id is not null and exists(select 1 from public.document_import_entries e
   where e.internal_order_id=new.internal_order_id and (e.external_order_id<>new.external_order_id or e.channel_id<>new.channel_id)) then
   raise exception 'LINK_CONFLICT';
 end if;
 return new;
end $$;
revoke all on function public.wms_import_entry_link() from public,anon,authenticated;
create trigger import_entry_link before insert or update of internal_order_id on public.document_import_entries
 for each row execute function public.wms_import_entry_link();

-- Links never change stock, order numbers or imported amounts.
create function public.wms_link_import_order(p_channel text,p_external text,p_internal text,p_user text,p_name text)
returns jsonb language plpgsql set search_path=public as $$
declare o public.orders%rowtype; cnt integer;
begin
 perform pg_advisory_xact_lock(193710,1);
 if not exists(select 1 from public.document_import_entries where channel_id=p_channel and external_order_id=p_external) then raise exception 'IMPORT_NOT_FOUND'; end if;
 if exists(select 1 from public.document_import_entries where channel_id=p_channel and external_order_id=p_external and internal_order_id is not null) then raise exception 'ALREADY_LINKED'; end if;
 select * into o from public.orders where internal_order_id=p_internal for update;
 if not found or o.channel_id<>p_channel or o.order_status='CANCELLED' then raise exception 'LINK_INVALID_ORDER'; end if;
 if exists(select 1 from public.fin_orders where internal_order_id=p_internal) then raise exception 'FINANCE_EXISTS'; end if;
 update public.document_import_entries set internal_order_id=p_internal where channel_id=p_channel and external_order_id=p_external;
 get diagnostics cnt=row_count;
 insert into public.wms_audit_log(log_id,event_at,user_id,user_name,action,target,details)
 values(gen_random_uuid()::text,now(),p_user,p_name,'IMPORT_ORDER_LINKED',p_internal,jsonb_build_object('channel',p_channel,'orderNo',p_external,'entries',cnt)::text);
 return jsonb_build_object('internalOrderId',p_internal,'entries',cnt);
end $$;

create function public.wms_unlink_import_order(p_channel text,p_external text,p_user text,p_name text)
returns jsonb language plpgsql set search_path=public as $$
declare linked text; o public.orders%rowtype;
begin
 perform pg_advisory_xact_lock(193710,1);
 select internal_order_id into linked from public.document_import_entries
 where channel_id=p_channel and external_order_id=p_external and internal_order_id is not null limit 1;
 if linked is null then raise exception 'NOT_LINKED'; end if;
 select * into o from public.orders where internal_order_id=linked for update;
 if o.external_order_id=p_external then raise exception 'LINK_NUMBER_MATCHES'; end if;
 if exists(select 1 from public.order_trials where internal_order_id=linked) then raise exception 'TRIAL_EXISTS'; end if;
 update public.document_import_entries set internal_order_id=null where channel_id=p_channel and external_order_id=p_external;
 insert into public.wms_audit_log(log_id,event_at,user_id,user_name,action,target,details)
 values(gen_random_uuid()::text,now(),p_user,p_name,'IMPORT_ORDER_UNLINKED',linked,jsonb_build_object('channel',p_channel,'orderNo',p_external)::text);
 return jsonb_build_object('internalOrderId',linked);
end $$;

create function public.wms_set_order_trial(p_internal text,p_on boolean,p_paid numeric,p_returned boolean,p_in_expenses boolean,p_user text,p_name text)
returns jsonb language plpgsql set search_path=public as $$
declare o public.orders%rowtype; before jsonb; after jsonb;
begin
 select * into o from public.orders where internal_order_id=p_internal for update;
 if not found then raise exception 'ORDER_NOT_FOUND'; end if;
 select to_jsonb(t) into before from public.order_trials t where internal_order_id=p_internal;
 if p_on then
   if o.order_status='CANCELLED' then raise exception 'LINK_INVALID_ORDER'; end if;
   if p_paid is null or p_paid<0 then raise exception 'INVALID_AMOUNT'; end if;
   insert into public.order_trials(internal_order_id,paid_amount,goods_returned,paid_in_expenses,updated_by)
   values(p_internal,p_paid,coalesce(p_returned,false),coalesce(p_in_expenses,false),p_name)
   on conflict(internal_order_id) do update set paid_amount=excluded.paid_amount,goods_returned=excluded.goods_returned,
     paid_in_expenses=excluded.paid_in_expenses,updated_by=excluded.updated_by,updated_at=now();
   select to_jsonb(t) into after from public.order_trials t where internal_order_id=p_internal;
 else
   delete from public.order_trials where internal_order_id=p_internal;
 end if;
 insert into public.wms_audit_log(log_id,event_at,user_id,user_name,action,target,details)
 values(gen_random_uuid()::text,now(),p_user,p_name,case when p_on then 'ORDER_TRIAL_SET' else 'ORDER_TRIAL_CLEARED' end,p_internal,jsonb_build_object('before',before,'after',after)::text);
 return jsonb_build_object('internalOrderId',p_internal,'trial',p_on);
end $$;
revoke all on function public.wms_link_import_order(text,text,text,text,text),public.wms_unlink_import_order(text,text,text,text),
 public.wms_set_order_trial(text,boolean,numeric,boolean,boolean,text,text) from public,anon,authenticated;
grant execute on function public.wms_link_import_order(text,text,text,text,text),public.wms_unlink_import_order(text,text,text,text),
 public.wms_set_order_trial(text,boolean,numeric,boolean,boolean,text,text) to service_role;

create or replace function public.wms_commit_document_import(p_batch uuid,p_user text,p_name text,p_choices jsonb)
returns jsonb language plpgsql set search_path=public as $$
declare b public.document_import_batches%rowtype; r jsonb; c jsonb; o public.orders%rowtype;
 matched_id text; cnt integer:=0; corrections integer:=0; updates integer:=0; res jsonb;
begin
 perform pg_advisory_xact_lock(193710,1);
 select * into b from public.document_import_batches where id=p_batch for update;
 if not found or b.created_by<>p_user then raise exception 'IMPORT_NOT_FOUND'; end if;
 if b.status='COMMITTED' then return b.result_json; end if;
 if jsonb_typeof(p_choices)<>'array' or jsonb_array_length(p_choices)=0 or jsonb_array_length(p_choices)>500 then raise exception 'EMPTY_SELECTION'; end if;
 if (select count(distinct x->>'index') from jsonb_array_elements(p_choices) x)<>jsonb_array_length(p_choices) then raise exception 'DUPLICATE_SELECTION'; end if;
 for c in select value from jsonb_array_elements(p_choices) loop
   r:=b.rows_json->((c->>'index')::int);
   if r is null or r->>'status' not in ('MATCHED','TRACKING_CANDIDATE','NOT_FOUND','LINKED','DETAIL_UPDATE') then raise exception 'IMPORT_REVIEW_REQUIRED'; end if;
   -- Re-reading the same file may only fill in details. Dates, amounts and links stay as committed.
   if r->>'status'='DETAIL_UPDATE' then
     update public.document_import_entries set details=r->'details'
     where channel_id=b.channel_id and kind=r->>'type' and entry_key=r->>'entryKey' and amount=(r->>'value')::numeric
       and event_date=(r->>'date')::date and jsonb_typeof(r->'details')='object' and not coalesce((details->>'cancelled')::boolean,false);
     if not found then raise exception 'IMPORT_STALE'; end if;
     cnt:=cnt+1; updates:=updates+1; continue;
   end if;
   if exists(select 1 from public.document_import_entries where channel_id=b.channel_id and kind=r->>'type' and entry_key=r->>'entryKey') then raise exception 'IMPORT_DUPLICATE'; end if;
   matched_id:=nullif(r->>'internalOrderId','');
   if matched_id is not null then
     select * into o from public.orders where internal_order_id=matched_id for update;
     if not found or o.channel_id<>b.channel_id or o.order_status='CANCELLED' then raise exception 'IMPORT_STALE'; end if;
     if r->>'status'='LINKED' then
       if not exists(select 1 from public.document_import_entries where channel_id=b.channel_id and external_order_id=r->>'orderNo' and internal_order_id=matched_id) then raise exception 'IMPORT_STALE'; end if;
     elsif o.external_order_id<>r->>'orderNo' then
       if r->>'status'<>'TRACKING_CANDIDATE' or not coalesce((c->>'correctNumber')::boolean,false) or o.external_order_id<>r->>'trackingNo' then raise exception 'IMPORT_STALE'; end if;
       if exists(select 1 from public.orders where channel_id=b.channel_id and external_order_id=r->>'orderNo' and internal_order_id<>matched_id and order_status<>'CANCELLED') then raise exception 'DUPLICATE_ORDER'; end if;
       update public.orders set external_order_id=r->>'orderNo',order_key=b.channel_id||'|'||(r->>'orderNo'),tracking_number=r->>'trackingNo' where internal_order_id=matched_id;
       update public.wms_returns set external_order_id=r->>'orderNo' where internal_order_id=matched_id;
       insert into public.wms_audit_log(log_id,event_at,user_id,user_name,action,target,details)
       values(gen_random_uuid()::text,now(),p_user,p_name,'ORDER_NUMBER_CORRECTED',matched_id,jsonb_build_object('before',o.external_order_id,'after',r->>'orderNo','tracking',r->>'trackingNo','batch',p_batch)::text);
       corrections:=corrections+1;
     elsif coalesce(r->>'trackingNo','')<>'' then
       if coalesce(o.tracking_number,'') not in ('',r->>'trackingNo') then raise exception 'TRACKING_CONFLICT'; end if;
       update public.orders set tracking_number=r->>'trackingNo' where internal_order_id=matched_id;
     end if;
     if exists(select 1 from public.fin_orders where internal_order_id=matched_id) then raise exception 'FINANCE_EXISTS'; end if;
   elsif not coalesce((c->>'historical')::boolean,false) then raise exception 'HISTORICAL_CONFIRM_REQUIRED';
   end if;
   if exists(select 1 from public.fin_orders f where f.channel_id=b.channel_id and f.external_order_id=r->>'orderNo') then raise exception 'FINANCE_EXISTS'; end if;
   if exists(select 1 from public.legacy_monthly_financial_totals where month_start=date_trunc('month',(r->>'date')::date)::date and summary_kind='income') then raise exception 'LEGACY_OVERLAP'; end if;
   insert into public.document_import_entries(batch_id,channel_id,kind,entry_key,external_order_id,internal_order_id,event_date,amount,fee_amount,tracking_number,source_name,source_hash,details)
   values(p_batch,b.channel_id,r->>'type',r->>'entryKey',r->>'orderNo',matched_id,(r->>'date')::date,(r->>'value')::numeric,(r->>'fees')::numeric,nullif(r->>'trackingNo',''),r->>'source',r->>'sourceHash',case when jsonb_typeof(r->'details')='object' then r->'details' end);
   cnt:=cnt+1;
 end loop;
 res:=jsonb_build_object('batchId',p_batch,'count',cnt,'corrections',corrections,'updates',updates);
 update public.document_import_batches set status='COMMITTED',committed_at=now(),result_json=res where id=p_batch;
 insert into public.wms_audit_log(log_id,event_at,user_id,user_name,action,target,details)
 values(gen_random_uuid()::text,now(),p_user,p_name,'DOCUMENT_IMPORT',p_batch::text,res::text);
 return res;
end $$;
