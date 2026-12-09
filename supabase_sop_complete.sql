-- ==============================================================================
-- GOROD LOGISTICS — COMPLETE SOP MODULES (4.1.3–4.1.11, 4.3, 4.4, PARTIAL REMOVALS, STORAGE)
-- Run AFTER supabase_sop_schema.sql, supabase_live_setup.sql,
-- supabase_production_hardening.sql, supabase_weighing_integration.sql, and
-- supabase_user_management.sql.
--
-- Safe to re-run (idempotent).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. SUPABASE STORAGE BUCKET FOR SOP PDFs & PHOTOS
-- ------------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('cbw-documents', 'cbw-documents', false)
on conflict (id) do nothing;

drop policy if exists "Staff can view cbw documents" on storage.objects;
create policy "Staff can view cbw documents"
  on storage.objects for select to authenticated
  using (bucket_id = 'cbw-documents' and public.current_user_role() is not null);

drop policy if exists "Staff can upload cbw documents" on storage.objects;
create policy "Staff can upload cbw documents"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'cbw-documents' and public.current_user_role() is not null);

drop policy if exists "Staff can update cbw documents" on storage.objects;
create policy "Staff can update cbw documents"
  on storage.objects for update to authenticated
  using (bucket_id = 'cbw-documents' and public.current_user_role() is not null);

-- ------------------------------------------------------------------------------
-- 2. ADDITIONAL COLUMNS FOR DOCUMENTS, ETA & MEDIA
-- ------------------------------------------------------------------------------
alter table public.jobs
  add column if not exists document_urls jsonb not null default '[]'::jsonb;

alter table public.inward_receipts
  add column if not exists eta_notes text,
  add column if not exists eta_notified_ops_at timestamptz,
  add column if not exists customs_eta_email_ref text,
  add column if not exists otl_photo_url text;

alter table public.inventory_items
  add column if not exists bin_assigned_notes text;

alter table public.removals
  add column if not exists document_urls jsonb not null default '[]'::jsonb;

-- ------------------------------------------------------------------------------
-- 3. UPDATED DASHBOARD VIEW (APPENDS NEW COLUMNS AT END)
-- ------------------------------------------------------------------------------
create or replace view public.dashboard_jobs
with (security_invoker = true)
as
select
  j.id,
  j.job_number,
  j.customer_id,
  c.company_name                                    as customer_name,
  j.boe_number,
  j.boe_date,
  j.bond_number,
  j.cargo_description,
  j.declared_package_count                          as packages,
  j.declared_gross_weight                           as declared_weight_kg,
  j.status::text                                    as job_status,
  ir.actual_gross_weight                            as actual_weight_kg,
  ir.weight_variance                                as weight_variance_kg,
  coalesce(ir.weight_escalation_triggered, false)    as escalation_triggered,
  (r.ndc_number is not null)                        as ndc_cleared,
  r.outpass_number,
  r.status::text                                    as removal_status,
  inv.bin_code                                      as assigned_bin,
  j.created_at,
  ir.id                                             as receipt_id,
  ir.actual_package_count,
  ir.vehicle_registration,
  ir.driver_name,
  ir.otl_number,
  ir.cargo_condition_notes,
  ir.weight_escalation_customs_email_sent,
  ir.weight_escalation_resolved,
  ir.weight_escalation_customs_ref,
  ir.weight_escalation_resolution_ref,
  r.id                                              as removal_id,
  r.removal_number,
  r.type::text                                      as removal_type,
  r.ndc_number,
  r.payment_cleared,
  r.invoice_number,
  r.invoice_amount,
  r.requested_package_count,
  r.requested_weight_kg,
  r.requested_etd,
  r.picked_package_count,
  r.picked_actual_weight_kg,
  r.delivery_zone_verified_at,
  r.delivery_zone_weight_variance_kg,
  (select count(*)::integer from public.weighing_measurements wm where wm.job_id = j.id) as measurement_count,
  (select we.status::text from public.weighing_exceptions we where we.job_id = j.id order by we.created_at desc limit 1) as active_exception_status,
  sc.id                                             as space_certificate_id,
  sc.certificate_number                             as space_certificate_number,
  sc.status                                         as space_certificate_status,
  sc.space_allocated_sqm,
  ir.eta                                            as inward_eta,
  gir.id                                            as inward_gate_id,
  gra.id                                            as gra_id,
  gra.gra_number,
  inv.available_package_count,
  inv.available_weight_kg,
  (select count(*)::integer from public.handling_activities ha where ha.job_id = j.id) as handling_count,
  (select count(*)::integer from public.removals r2 where r2.job_id = j.id and r2.status not in ('gate_exited', 'removal_closed')) as open_removal_count
from public.jobs j
join public.customers c on c.id = j.customer_id
left join lateral (
  select *
  from public.inward_receipts ir
  where ir.job_id = j.id
  order by ir.created_at desc
  limit 1
) ir on true
left join lateral (
  select *
  from public.removals r
  where r.job_id = j.id
  order by r.created_at desc
  limit 1
) r on true
left join lateral (
  select ii.available_package_count, ii.available_weight_kg, b.bin_code
  from public.inventory_items ii
  left join public.warehouse_bins b on b.id = ii.bin_id
  where ii.job_id = j.id
  order by ii.created_at desc
  limit 1
) inv on true
left join lateral (
  select sc.id, sc.certificate_number, sc.status, sc.space_allocated_sqm
  from public.space_certificates sc
  where sc.job_id = j.id
  order by sc.created_at desc
  limit 1
) sc on true
left join lateral (
  select gir.id
  from public.gate_inward_register gir
  where gir.job_id = j.id
  order by gir.created_at desc
  limit 1
) gir on true
left join lateral (
  select gra.id, gra.gra_number
  from public.goods_received_acknowledgements gra
  where gra.job_id = j.id
  order by gra.created_at desc
  limit 1
) gra on true;

grant select on public.dashboard_jobs to authenticated;

-- ------------------------------------------------------------------------------
-- 4. SOP 4.1.3 — SPACE CERTIFICATE RPCs
-- ------------------------------------------------------------------------------
create or replace function public.prepare_space_certificate(
  p_job_id              uuid,
  p_space_allocated_sqm numeric,
  p_valid_until         date,
  p_document_url        text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.jobs%rowtype;
  v_id  uuid;
begin
  if public.current_user_role()::text not in ('admin_compliance', 'warehouse_keeper') then
    raise exception 'Only Admin Compliance or Warehouse Keeper can prepare a Space Certificate.';
  end if;

  select * into v_job from public.jobs where id = p_job_id for update;
  if v_job.id is null then
    raise exception 'Job not found.';
  end if;

  if p_space_allocated_sqm is null or p_space_allocated_sqm <= 0 then
    raise exception 'Allocated space (sqm) must be greater than zero.';
  end if;

  insert into public.space_certificates (
    certificate_number, job_id, space_allocated_sqm, valid_until,
    prepared_by, document_url, status
  ) values (
    'GL-SC-' || to_char(now(), 'YYYY') || '-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
    p_job_id,
    round(p_space_allocated_sqm, 2),
    coalesce(p_valid_until, current_date + 30),
    auth.uid(),
    nullif(trim(p_document_url), ''),
    'draft'
  )
  returning id into v_id;

  perform public.write_audit(
    'space_certificate', v_id, 'SPACE_CERT_PREPARED',
    jsonb_build_object('job_id', p_job_id, 'sqm', p_space_allocated_sqm, 'valid_until', p_valid_until)
  );
  return v_id;
end;
$$;

revoke all on function public.prepare_space_certificate(uuid, numeric, date, text) from public;
revoke all on function public.prepare_space_certificate(uuid, numeric, date, text) from anon;
grant execute on function public.prepare_space_certificate(uuid, numeric, date, text) to authenticated;

create or replace function public.approve_space_certificate(
  p_certificate_id uuid,
  p_approved       boolean default true
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sc public.space_certificates%rowtype;
begin
  if public.current_user_role()::text <> 'warehouse_keeper' then
    raise exception 'Only the Warehouse Keeper can sign and approve a Space Certificate (SOP 4.1.3).';
  end if;

  select * into v_sc from public.space_certificates where id = p_certificate_id for update;
  if v_sc.id is null then
    raise exception 'Space Certificate not found.';
  end if;

  update public.space_certificates
  set status = case when p_approved then 'issued' else 'rejected' end,
      approved_by = auth.uid(),
      approved_at = now()
  where id = p_certificate_id;

  if p_approved then
    update public.jobs
    set status = case when status = 'enquiry_registered' then 'space_cert_issued'::public.inward_status else status end,
        updated_at = now()
    where id = v_sc.job_id;
  end if;

  perform public.write_audit(
    'space_certificate', p_certificate_id,
    case when p_approved then 'SPACE_CERT_ISSUED' else 'SPACE_CERT_REJECTED' end,
    jsonb_build_object('job_id', v_sc.job_id, 'certificate_number', v_sc.certificate_number)
  );
end;
$$;

revoke all on function public.approve_space_certificate(uuid, boolean) from public;
revoke all on function public.approve_space_certificate(uuid, boolean) from anon;
grant execute on function public.approve_space_certificate(uuid, boolean) to authenticated;

-- ------------------------------------------------------------------------------
-- 5. SOP 4.1.4 — ETA ENTRY & PRE-ARRIVAL COORDINATION
-- ------------------------------------------------------------------------------
create or replace function public.record_inward_eta(
  p_job_id               uuid,
  p_eta                  timestamptz,
  p_customs_email_ref    text default null,
  p_notes                text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job        public.jobs%rowtype;
  v_receipt_id uuid;
begin
  if public.current_user_role()::text not in ('admin_compliance', 'warehouse_keeper') then
    raise exception 'Only Admin Compliance or Warehouse Keeper can record inward ETA.';
  end if;

  select * into v_job from public.jobs where id = p_job_id for update;
  if v_job.id is null then
    raise exception 'Job not found.';
  end if;
  if p_eta is null then
    raise exception 'Expected time of arrival (ETA) is required.';
  end if;

  select id into v_receipt_id
  from public.inward_receipts
  where job_id = p_job_id
  order by created_at desc
  limit 1;

  if v_receipt_id is null then
    insert into public.inward_receipts (
      job_id, eta, customs_notified_at, customs_eta_email_ref, eta_notified_ops_at, eta_notes,
      vehicle_registration, driver_name, arrival_security_type
    ) values (
      p_job_id, p_eta,
      case when coalesce(trim(p_customs_email_ref), '') <> '' then now() else null end,
      nullif(trim(p_customs_email_ref), ''),
      now(),
      nullif(trim(p_notes), ''),
      'PENDING-GATE', 'PENDING-GATE', 'otl'
    )
    returning id into v_receipt_id;
  else
    update public.inward_receipts
    set eta = p_eta,
        customs_notified_at = case when coalesce(trim(p_customs_email_ref), '') <> '' then coalesce(customs_notified_at, now()) else customs_notified_at end,
        customs_eta_email_ref = coalesce(nullif(trim(p_customs_email_ref), ''), customs_eta_email_ref),
        eta_notified_ops_at = now(),
        eta_notes = coalesce(nullif(trim(p_notes), ''), eta_notes),
        updated_at = now()
    where id = v_receipt_id;
  end if;

  update public.jobs
  set status = case when status in ('enquiry_registered', 'space_cert_issued') then 'eta_notified'::public.inward_status else status end,
      updated_at = now()
  where id = p_job_id;

  perform public.write_audit(
    'job', p_job_id, 'ETA_RECORDED',
    jsonb_build_object('eta', p_eta, 'customs_email_ref', p_customs_email_ref, 'notes', p_notes)
  );
  return v_receipt_id;
end;
$$;

revoke all on function public.record_inward_eta(uuid, timestamptz, text, text) from public;
revoke all on function public.record_inward_eta(uuid, timestamptz, text, text) from anon;
grant execute on function public.record_inward_eta(uuid, timestamptz, text, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 6. SOP 4.1.5 & 4.1.11 — SECURITY PHYSICAL INWARD GATE REGISTER
-- ------------------------------------------------------------------------------
create or replace function public.record_inward_gate_entry(
  p_job_id                    uuid,
  p_vehicle_number            text,
  p_driver_name               text,
  p_otl_or_escort_ref         text,
  p_package_count_received    integer,
  p_gorod_sig                 text,
  p_driver_sig                text,
  p_customs_sig               text default null,
  p_notes                     text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.jobs%rowtype;
  v_id  uuid;
begin
  if public.current_user_role()::text not in ('security_team', 'warehouse_keeper') then
    raise exception 'Only the Security Team or Warehouse Keeper can log the inward gate register.';
  end if;

  select * into v_job from public.jobs where id = p_job_id for update;
  if v_job.id is null then
    raise exception 'Job not found.';
  end if;

  if coalesce(trim(p_vehicle_number), '') = ''
     or coalesce(trim(p_driver_name), '') = ''
     or coalesce(trim(p_otl_or_escort_ref), '') = ''
     or coalesce(trim(p_gorod_sig), '') = ''
     or coalesce(trim(p_driver_sig), '') = '' then
    raise exception 'Vehicle, driver, OTL/escort ref, and signatures are required.';
  end if;

  insert into public.gate_inward_register (
    job_id, boe_reference, vehicle_number, driver_name,
    otl_or_escort_reference, package_count_received, receipt_status_notes,
    gorod_representative_signature, driver_signature, customs_inspector_signature,
    created_by
  ) values (
    p_job_id, v_job.boe_number, upper(trim(p_vehicle_number)), trim(p_driver_name),
    trim(p_otl_or_escort_ref), coalesce(p_package_count_received, v_job.declared_package_count),
    nullif(trim(p_notes), ''), trim(p_gorod_sig), trim(p_driver_sig),
    nullif(trim(p_customs_sig), ''), auth.uid()
  )
  returning id into v_id;

  update public.jobs
  set status = case when status in ('enquiry_registered', 'space_cert_issued', 'eta_notified')
                    then 'vehicle_arrived'::public.inward_status else status end,
      updated_at = now()
  where id = p_job_id;

  perform public.write_audit(
    'gate_inward_register', v_id, 'GATE_INWARD_LOGGED',
    jsonb_build_object('job_id', p_job_id, 'vehicle_number', upper(trim(p_vehicle_number)), 'otl_or_escort', trim(p_otl_or_escort_ref))
  );
  return v_id;
end;
$$;

revoke all on function public.record_inward_gate_entry(uuid, text, text, text, integer, text, text, text, text) from public;
revoke all on function public.record_inward_gate_entry(uuid, text, text, text, integer, text, text, text, text) from anon;
grant execute on function public.record_inward_gate_entry(uuid, text, text, text, integer, text, text, text, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 7. SOP 4.1.9 — BIN ALLOCATION & BARCODE SCAN
-- ------------------------------------------------------------------------------
create or replace function public.assign_inventory_bin(
  p_job_id        uuid,
  p_bin_code      text,
  p_barcode_label text,
  p_notes         text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job     public.jobs%rowtype;
  v_receipt public.inward_receipts%rowtype;
  v_bin     public.warehouse_bins%rowtype;
  v_inv_id  uuid;
begin
  if public.current_user_role()::text not in ('warehouse_manager', 'warehouse_keeper', 'admin_compliance') then
    raise exception 'Only Warehouse Manager / Operations can assign bins and scan barcodes.';
  end if;

  select * into v_job from public.jobs where id = p_job_id for update;
  if v_job.id is null then
    raise exception 'Job not found.';
  end if;

  select * into v_receipt from public.inward_receipts
  where job_id = p_job_id and actual_gross_weight is not null
  order by created_at desc limit 1;

  if v_receipt.id is null then
    raise exception 'Inward weighing must be completed before bin allocation (SOP 4.1.9).';
  end if;

  if v_receipt.weight_escalation_triggered and not coalesce(v_receipt.weight_escalation_resolved, false) then
    raise exception 'Resolve the ±5 kg weight escalation hold before moving cargo to a storage bin.';
  end if;

  select * into v_bin from public.warehouse_bins where bin_code = trim(p_bin_code) limit 1;
  if v_bin.id is null then
    raise exception 'Warehouse bin % not found.', p_bin_code;
  end if;

  if coalesce(trim(p_barcode_label), '') = '' then
    raise exception 'Barcode label is required.';
  end if;

  select id into v_inv_id from public.inventory_items where job_id = p_job_id limit 1;

  if v_inv_id is null then
    insert into public.inventory_items (
      job_id, bin_id, barcode_label,
      initial_package_count, available_package_count,
      actual_weight_kg, available_weight_kg,
      storage_location_status, binned_at, binned_by, bin_assigned_notes
    ) values (
      p_job_id, v_bin.id, trim(p_barcode_label),
      coalesce(v_receipt.actual_package_count, v_job.declared_package_count),
      coalesce(v_receipt.actual_package_count, v_job.declared_package_count),
      v_receipt.actual_gross_weight,
      v_receipt.actual_gross_weight,
      'assigned_bin', now(), auth.uid(), nullif(trim(p_notes), '')
    )
    returning id into v_inv_id;
  else
    update public.inventory_items
    set bin_id = v_bin.id,
        barcode_label = trim(p_barcode_label),
        storage_location_status = 'assigned_bin',
        binned_at = now(),
        binned_by = auth.uid(),
        bin_assigned_notes = coalesce(nullif(trim(p_notes), ''), bin_assigned_notes),
        updated_at = now()
    where id = v_inv_id;
  end if;

  update public.warehouse_bins set is_occupied = true where id = v_bin.id;

  update public.jobs
  set status = 'binned_and_barcoded'::public.inward_status,
      updated_at = now()
  where id = p_job_id;

  perform public.write_audit(
    'inventory_item', v_inv_id, 'BIN_ASSIGNED_BARCODED',
    jsonb_build_object('job_id', p_job_id, 'bin_code', v_bin.bin_code, 'barcode_label', trim(p_barcode_label))
  );
  return v_inv_id;
end;
$$;

revoke all on function public.assign_inventory_bin(uuid, text, text, text) from public;
revoke all on function public.assign_inventory_bin(uuid, text, text, text) from anon;
grant execute on function public.assign_inventory_bin(uuid, text, text, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 8. SOP 4.1.10 & 4.1.12 — GOODS RECEIVED ACKNOWLEDGEMENT (GRA) & RECEIPT CLOSURE
-- ------------------------------------------------------------------------------
create or replace function public.issue_gra(
  p_job_id               uuid,
  p_discrepancies_noted  text default null,
  p_official_seal        boolean default true,
  p_emailed_to_customer  boolean default true,
  p_emailed_to_customs   boolean default true,
  p_document_url         text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job     public.jobs%rowtype;
  v_receipt public.inward_receipts%rowtype;
  v_gra_id  uuid;
begin
  if public.current_user_role()::text not in ('admin_compliance', 'warehouse_keeper') then
    raise exception 'Only Admin Compliance or Warehouse Keeper can issue the Goods Received Acknowledgement.';
  end if;

  select * into v_job from public.jobs where id = p_job_id for update;
  if v_job.id is null then
    raise exception 'Job not found.';
  end if;

  select * into v_receipt from public.inward_receipts
  where job_id = p_job_id and actual_gross_weight is not null
  order by created_at desc limit 1;

  if v_receipt.id is null then
    raise exception 'Inward weighing is required before issuing GRA.';
  end if;

  if v_receipt.weight_escalation_triggered and coalesce(trim(p_discrepancies_noted), '') = '' then
    raise exception 'SOP 4.1.10: GRA must explicitly record the weight discrepancy when an exception occurred.';
  end if;

  insert into public.goods_received_acknowledgements (
    gra_number, job_id, acknowledged_packages, acknowledged_weight_kg,
    discrepancies_noted, official_seal_applied, signed_by, signed_at,
    emailed_to_customs_at, emailed_to_customer_at, document_url
  ) values (
    'GL-GRA-' || to_char(now(), 'YYYY') || '-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
    p_job_id,
    coalesce(v_receipt.actual_package_count, v_job.declared_package_count),
    v_receipt.actual_gross_weight,
    nullif(trim(p_discrepancies_noted), ''),
    coalesce(p_official_seal, true),
    auth.uid(),
    now(),
    case when p_emailed_to_customs then now() else null end,
    case when p_emailed_to_customer then now() else null end,
    nullif(trim(p_document_url), '')
  )
  returning id into v_gra_id;

  update public.jobs
  set status = 'receipt_closed'::public.inward_status,
      updated_at = now()
  where id = p_job_id;

  perform public.write_audit(
    'gra', v_gra_id, 'GRA_ISSUED_RECEIPT_CLOSED',
    jsonb_build_object('job_id', p_job_id, 'weight_kg', v_receipt.actual_gross_weight, 'packages', v_receipt.actual_package_count)
  );
  return v_gra_id;
end;
$$;

revoke all on function public.issue_gra(uuid, text, boolean, boolean, boolean, text) from public;
revoke all on function public.issue_gra(uuid, text, boolean, boolean, boolean, text) from anon;
grant execute on function public.issue_gra(uuid, text, boolean, boolean, boolean, text) to authenticated;

-- ------------------------------------------------------------------------------
-- 9. SOP 4.2.1 — MULTI-BATCH PARTIAL REMOVALS
-- ------------------------------------------------------------------------------
create or replace function public.request_removal(
  p_job_id                        uuid,
  p_type                          public.removal_type,
  p_requested_package_count       integer,
  p_requested_weight              numeric,
  p_requested_etd                 timestamptz,
  p_ex_bond_boe_number            text,
  p_ex_bond_boe_date              date,
  p_ooc_number                    text,
  p_ooc_date                      date,
  p_duty_payment_challan_ref      text,
  p_shipping_bill_number          text,
  p_shipping_bill_date            date,
  p_leo_number                    text,
  p_leo_date                      date,
  p_section_69_order_ref          text,
  p_form_a_number                 text,
  p_destination_warehouse_code    text,
  p_destination_warehouse_name    text,
  p_customs_transfer_permission_ref text,
  p_outward_otl_number            text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job             public.jobs%rowtype;
  v_receipt_pkgs    integer;
  v_available_pkgs  integer;
  v_open_pkgs       integer;
  v_removal_id      uuid;
begin
  if public.current_user_role()::text not in ('admin_compliance', 'warehouse_keeper') then
    raise exception 'Only the Admin Compliance or Warehouse Keeper can request a removal.';
  end if;

  select * into v_job from public.jobs where id = p_job_id for update;
  if v_job.id is null then
    raise exception 'Job not found.';
  end if;

  if v_job.status::text <> 'receipt_closed'
     or not exists (
       select 1
       from public.goods_received_acknowledgements
       where job_id = p_job_id
     ) then
    raise exception 'A completed GRA and closed receipt are required before removal.';
  end if;

  select coalesce(actual_package_count, v_job.declared_package_count) into v_receipt_pkgs
  from public.inward_receipts
  where job_id = p_job_id and actual_gross_weight is not null
  order by created_at desc limit 1;

  if v_receipt_pkgs is null then
    raise exception 'A weighbridge record is required before removal.';
  end if;

  select coalesce(
    (select available_package_count from public.inventory_items where job_id = p_job_id order by created_at desc limit 1),
    v_receipt_pkgs - coalesce((select sum(requested_package_count)::integer from public.removals where job_id = p_job_id and status in ('gate_exited', 'removal_closed')), 0)
  ) into v_available_pkgs;

  select coalesce(sum(requested_package_count)::integer, 0) into v_open_pkgs
  from public.removals
  where job_id = p_job_id and status not in ('gate_exited', 'removal_closed');

  if (v_available_pkgs - v_open_pkgs) < p_requested_package_count then
    raise exception 'Requested packages (%) exceed remaining available balance (%).', p_requested_package_count, greatest(v_available_pkgs - v_open_pkgs, 0);
  end if;

  if p_requested_package_count is null or p_requested_package_count <= 0
     or p_requested_weight is null or p_requested_weight <= 0 then
    raise exception 'Requested package count and weight must be greater than zero.';
  end if;

  if p_requested_etd is null or p_requested_etd <= now() then
    raise exception 'Requested ETD must be in the future.';
  end if;

  if p_type = 'home_consumption' then
    if coalesce(trim(p_ex_bond_boe_number), '') = ''
       or p_ex_bond_boe_date is null
       or coalesce(trim(p_ooc_number), '') = ''
       or p_ooc_date is null
       or coalesce(trim(p_duty_payment_challan_ref), '') = '' then
      raise exception 'Ex-bond BOE, OOC and duty payment challan are required for home consumption.';
    end if;
  elsif p_type = 're_export' then
    if coalesce(trim(p_shipping_bill_number), '') = ''
       or p_shipping_bill_date is null
       or coalesce(trim(p_leo_number), '') = ''
       or p_leo_date is null
       or coalesce(trim(p_section_69_order_ref), '') = ''
       or coalesce(trim(p_outward_otl_number), '') = '' then
      raise exception 'Shipping bill, LEO, Section 69 order and outward OTL are required for re-export.';
    end if;
  elsif p_type = 'warehouse_transfer' then
    if coalesce(trim(p_form_a_number), '') = ''
       or coalesce(trim(p_destination_warehouse_code), '') = ''
       or coalesce(trim(p_destination_warehouse_name), '') = ''
       or coalesce(trim(p_customs_transfer_permission_ref), '') = ''
       or coalesce(trim(p_outward_otl_number), '') = '' then
      raise exception 'Form A, destination warehouse, transfer permission and outward OTL are required.';
    end if;
  end if;

  insert into public.removals (
    removal_number, job_id, customer_id, type,
    requested_package_count, requested_weight_kg, requested_etd,
    ex_bond_boe_number, ex_bond_boe_date, ooc_number, ooc_date, duty_payment_challan_ref,
    shipping_bill_number, shipping_bill_date, leo_number, leo_date, section_69_order_ref,
    form_a_number, destination_warehouse_code, destination_warehouse_name,
    customs_transfer_permission_ref, outward_otl_number, status
  ) values (
    'GL-REM-' || to_char(now(), 'YYYY') || '-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
    p_job_id, v_job.customer_id, p_type,
    p_requested_package_count, p_requested_weight, p_requested_etd,
    nullif(trim(p_ex_bond_boe_number), ''), p_ex_bond_boe_date,
    nullif(trim(p_ooc_number), ''), p_ooc_date,
    nullif(trim(p_duty_payment_challan_ref), ''),
    nullif(trim(p_shipping_bill_number), ''), p_shipping_bill_date,
    nullif(trim(p_leo_number), ''), p_leo_date,
    nullif(trim(p_section_69_order_ref), ''),
    nullif(trim(p_form_a_number), ''),
    nullif(trim(p_destination_warehouse_code), ''),
    nullif(trim(p_destination_warehouse_name), ''),
    nullif(trim(p_customs_transfer_permission_ref), ''),
    nullif(trim(p_outward_otl_number), ''),
    'request_submitted'
  )
  returning id into v_removal_id;

  perform public.write_audit(
    'removal', v_removal_id, 'REMOVAL_REQUESTED',
    jsonb_build_object(
      'job_id', p_job_id,
      'type', p_type,
      'packages', p_requested_package_count,
      'weight_kg', p_requested_weight,
      'etd', p_requested_etd
    )
  );
  return v_removal_id;
end;
$$;

-- ------------------------------------------------------------------------------
-- 10. SOP 4.3 — HANDLING & STORAGE ACTIVITIES RPCs
-- ------------------------------------------------------------------------------
create or replace function public.create_handling_activity(
  p_job_id              uuid,
  p_activity_type       public.handling_activity_type,
  p_activity_date       date,
  p_description         text default null,
  p_purpose             text default null,
  p_sampling_agency     text default null,
  p_sampling_ref        text default null,
  p_sample_qty          numeric default null,
  p_sample_unit         text default null,
  p_original_expiry     date default null,
  p_extended_expiry     date default null,
  p_extension_order     text default null,
  p_bg_amount           numeric default null,
  p_bg_expiry           date default null,
  p_bg_ref              text default null,
  p_relinquish_pkgs     integer default null,
  p_relinquish_weight   numeric default null,
  p_relinquish_order    text default null,
  p_media_urls          text[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.jobs%rowtype;
  v_id  uuid;
begin
  if public.current_user_role()::text not in ('admin_compliance', 'warehouse_keeper', 'warehouse_manager') then
    raise exception 'Not authorised to log handling & storage activities.';
  end if;

  select * into v_job from public.jobs where id = p_job_id;
  if v_job.id is null then
    raise exception 'Job not found.';
  end if;

  insert into public.handling_activities (
    job_id, activity_type, activity_date,
    section_64_description, section_64_purpose,
    sampling_agency_name, sampling_order_ref, sample_quantity, sample_unit, sample_purpose,
    original_expiry_date, extended_expiry_date, extension_reason, extension_order_ref,
    bank_guarantee_amount, bank_guarantee_expiry, bank_guarantee_ref,
    relinquished_package_count, relinquished_weight_kg, relinquishment_customs_order_ref,
    media_urls
  ) values (
    p_job_id, p_activity_type, coalesce(p_activity_date, current_date),
    nullif(trim(p_description), ''), nullif(trim(p_purpose), ''),
    nullif(trim(p_sampling_agency), ''), nullif(trim(p_sampling_ref), ''), p_sample_qty, nullif(trim(p_sample_unit), ''), nullif(trim(p_purpose), ''),
    p_original_expiry, p_extended_expiry, nullif(trim(p_purpose), ''), nullif(trim(p_extension_order), ''),
    p_bg_amount, p_bg_expiry, nullif(trim(p_bg_ref), ''),
    p_relinquish_pkgs, p_relinquish_weight, nullif(trim(p_relinquish_order), ''),
    coalesce(p_media_urls, '{}')
  )
  returning id into v_id;

  perform public.write_audit(
    'handling_activity', v_id, 'HANDLING_ACTIVITY_LOGGED',
    jsonb_build_object('job_id', p_job_id, 'activity_type', p_activity_type)
  );
  return v_id;
end;
$$;

revoke all on function public.create_handling_activity(uuid, public.handling_activity_type, date, text, text, text, text, numeric, text, date, date, text, numeric, date, text, integer, numeric, text, text[]) from public;
revoke all on function public.create_handling_activity(uuid, public.handling_activity_type, date, text, text, text, text, numeric, text, date, date, text, numeric, date, text, integer, numeric, text, text[]) from anon;
grant execute on function public.create_handling_activity(uuid, public.handling_activity_type, date, text, text, text, text, numeric, text, date, date, text, numeric, date, text, integer, numeric, text, text[]) to authenticated;

create or replace function public.approve_handling_activity(
  p_activity_id      uuid,
  p_customs_notified boolean default true
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_act public.handling_activities%rowtype;
begin
  if public.current_user_role()::text <> 'warehouse_keeper' then
    raise exception 'Only the Warehouse Keeper can approve handling & storage activities (SOP 4.3.4).';
  end if;

  select * into v_act from public.handling_activities where id = p_activity_id for update;
  if v_act.id is null then
    raise exception 'Handling activity not found.';
  end if;

  update public.handling_activities
  set customs_notified_at = case when p_customs_notified then coalesce(customs_notified_at, now()) else customs_notified_at end,
      warehouse_keeper_approved = true,
      warehouse_keeper_id = auth.uid(),
      warehouse_keeper_approved_at = now()
  where id = p_activity_id;

  perform public.write_audit(
    'handling_activity', p_activity_id, 'HANDLING_ACTIVITY_APPROVED',
    jsonb_build_object('job_id', v_act.job_id, 'activity_type', v_act.activity_type)
  );
end;
$$;

revoke all on function public.approve_handling_activity(uuid, boolean) from public;
revoke all on function public.approve_handling_activity(uuid, boolean) from anon;
grant execute on function public.approve_handling_activity(uuid, boolean) to authenticated;

-- ------------------------------------------------------------------------------
-- 11. SOP 4.4 — ICEGATE MONTHLY RETURNS (FORM A & FORM B)
-- ------------------------------------------------------------------------------
create or replace function public.compile_monthly_return(
  p_month     integer,
  p_year      integer,
  p_form_type text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_start   timestamptz;
  v_end     timestamptz;
  v_payload jsonb;
  v_id      uuid;
begin
  if public.current_user_role()::text not in ('admin_compliance', 'warehouse_keeper') then
    raise exception 'Only Admin Compliance or Warehouse Keeper can compile monthly returns.';
  end if;

  if p_month < 1 or p_month > 12 or p_year < 2026 then
    raise exception 'Invalid month/year.';
  end if;
  if p_form_type not in ('form_a', 'form_b') then
    raise exception 'Form type must be form_a or form_b.';
  end if;

  v_start := make_timestamptz(p_year, p_month, 1, 0, 0, 0, 'Asia/Kolkata');
  v_end := v_start + interval '1 month';

  if p_form_type = 'form_a' then
    select jsonb_build_object(
      'period', format('%s-%s', p_year, lpad(p_month::text, 2, '0')),
      'receipts_count', (select count(*) from public.inward_receipts where created_at >= v_start and created_at < v_end and actual_gross_weight is not null),
      'receipts_weight_kg', coalesce((select sum(actual_gross_weight) from public.inward_receipts where created_at >= v_start and created_at < v_end and actual_gross_weight is not null), 0),
      'handling_count', (select count(*) from public.handling_activities where created_at >= v_start and created_at < v_end),
      'removals_count', (select count(*) from public.removals where updated_at >= v_start and updated_at < v_end and status in ('gate_exited', 'removal_closed')),
      'removals_weight_kg', coalesce((select sum(coalesce(picked_actual_weight_kg, requested_weight_kg)) from public.removals where updated_at >= v_start and updated_at < v_end and status in ('gate_exited', 'removal_closed')), 0),
      'closing_inventory_packages', coalesce((select sum(available_package_count) from public.inventory_items where storage_location_status <> 'dispatched'), 0),
      'closing_inventory_weight_kg', coalesce((select sum(available_weight_kg) from public.inventory_items where storage_location_status <> 'dispatched'), 0)
    ) into v_payload;
  else
    select jsonb_build_object(
      'period', format('%s-%s', p_year, lpad(p_month::text, 2, '0')),
      'expiring_extensions_count', (select count(*) from public.handling_activities where activity_type = 'warehousing_extension' and extended_expiry_date >= v_start::date and extended_expiry_date < v_end::date),
      'active_bonded_jobs_count', (select count(*) from public.jobs where is_active = true and status <> 'receipt_closed')
    ) into v_payload;
  end if;

  insert into public.monthly_returns (return_month, return_year, form_type, summary_data, status)
  values (p_month, p_year, p_form_type, v_payload, 'draft')
  on conflict (return_month, return_year, form_type) do update
    set summary_data = excluded.summary_data
  returning id into v_id;

  perform public.write_audit(
    'monthly_return', v_id, 'MONTHLY_RETURN_COMPILED',
    jsonb_build_object('month', p_month, 'year', p_year, 'form_type', p_form_type)
  );
  return v_id;
end;
$$;

revoke all on function public.compile_monthly_return(integer, integer, text) from public;
revoke all on function public.compile_monthly_return(integer, integer, text) from anon;
grant execute on function public.compile_monthly_return(integer, integer, text) to authenticated;

create or replace function public.approve_monthly_return(p_return_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ret public.monthly_returns%rowtype;
begin
  if public.current_user_role()::text <> 'warehouse_keeper' then
    raise exception 'Only the Warehouse Keeper can approve monthly ICEGATE returns (SOP 4.4.2).';
  end if;

  select * into v_ret from public.monthly_returns where id = p_return_id for update;
  if v_ret.id is null then
    raise exception 'Monthly return not found.';
  end if;

  update public.monthly_returns
  set warehouse_keeper_approved = true,
      approved_by = auth.uid(),
      approved_at = now(),
      status = 'approved'
  where id = p_return_id;

  perform public.write_audit(
    'monthly_return', p_return_id, 'MONTHLY_RETURN_APPROVED',
    jsonb_build_object('month', v_ret.return_month, 'year', v_ret.return_year, 'form_type', v_ret.form_type)
  );
end;
$$;

revoke all on function public.approve_monthly_return(uuid) from public;
revoke all on function public.approve_monthly_return(uuid) from anon;
grant execute on function public.approve_monthly_return(uuid) to authenticated;

create or replace function public.file_monthly_return(
  p_return_id           uuid,
  p_icegate_ack_number  text,
  p_customs_email_sent  boolean default true
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ret public.monthly_returns%rowtype;
begin
  if public.current_user_role()::text not in ('admin_compliance', 'warehouse_keeper') then
    raise exception 'Only Admin Compliance or Warehouse Keeper can record ICEGATE filing.';
  end if;

  select * into v_ret from public.monthly_returns where id = p_return_id for update;
  if v_ret.id is null then
    raise exception 'Monthly return not found.';
  end if;
  if not v_ret.warehouse_keeper_approved then
    raise exception 'Warehouse Keeper approval is required before filing on ICEGATE (SOP 4.4.2).';
  end if;
  if coalesce(trim(p_icegate_ack_number), '') = '' then
    raise exception 'ICEGATE acknowledgement number is required.';
  end if;

  update public.monthly_returns
  set icegate_ack_number = trim(p_icegate_ack_number),
      filed_at = now(),
      filed_by = auth.uid(),
      customs_email_confirmation_sent = case when p_customs_email_sent then now() else null end,
      status = case when p_customs_email_sent then 'acknowledged' else 'filed_on_icegate' end
  where id = p_return_id;

  perform public.write_audit(
    'monthly_return', p_return_id, 'MONTHLY_RETURN_FILED',
    jsonb_build_object('month', v_ret.return_month, 'year', v_ret.return_year, 'form_type', v_ret.form_type, 'ack', trim(p_icegate_ack_number))
  );
end;
$$;

revoke all on function public.file_monthly_return(uuid, text, boolean) from public;
revoke all on function public.file_monthly_return(uuid, text, boolean) from anon;
grant execute on function public.file_monthly_return(uuid, text, boolean) to authenticated;

