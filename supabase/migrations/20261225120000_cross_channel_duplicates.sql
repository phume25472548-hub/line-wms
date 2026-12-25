-- A Shopee order counts once, whichever Shopee channel its file was imported under,
-- and never again as a payment typed in by hand under the order or tracking number.
create unique index document_import_entries_kind_key_uidx on public.document_import_entries(kind,entry_key);
create index document_import_entries_tracking_idx on public.document_import_entries(tracking_number) where tracking_number is not null;

create or replace function public.wms_import_entry_link() returns trigger language plpgsql set search_path=public as $$
begin
 if tg_op='INSERT' then
   if exists(select 1 from public.document_import_entries e where e.kind=new.kind and e.entry_key=new.entry_key and e.channel_id<>new.channel_id) then
     raise exception 'OTHER_CHANNEL';
   end if;
   if exists(select 1 from public.fin_orders f where f.external_order_id in (new.external_order_id,new.tracking_number)) then
     raise exception 'FINANCE_EXISTS';
   end if;
   if new.internal_order_id is null then
     select e.internal_order_id into new.internal_order_id from public.document_import_entries e
     where e.channel_id=new.channel_id and e.external_order_id=new.external_order_id and e.internal_order_id is not null limit 1;
   end if;
 end if;
 if new.internal_order_id is not null and exists(select 1 from public.document_import_entries e
   where e.internal_order_id=new.internal_order_id and (e.external_order_id<>new.external_order_id or e.channel_id<>new.channel_id)) then
   raise exception 'LINK_CONFLICT';
 end if;
 return new;
end $$;

create or replace function public.wms_guard_imported_finance() returns trigger language plpgsql set search_path=public as $$
declare tracking text;
begin
 perform pg_advisory_xact_lock(193710,1);
 select o.tracking_number into tracking from public.orders o where o.internal_order_id=new.internal_order_id;
 if exists(select 1 from public.document_import_entries e where e.internal_order_id=new.internal_order_id
   or e.external_order_id in (new.external_order_id,tracking) or e.tracking_number in (new.external_order_id,tracking)) then
   raise exception 'IMPORT_DUPLICATE';
 end if;
 return new;
end $$;
