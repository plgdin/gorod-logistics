-- ==============================================================================
-- GOROD LOGISTICS — P0 SECURITY, RLS & WORKFLOW VALIDATION FIXES
-- Run AFTER supabase_crd_workflow.sql in Supabase SQL Editor.
-- Safe to re-run (idempotent).
--
-- Fixes:
--   1. Prevents users from escalating their own profiles.role / is_active.
--   2. Restricts customers from reading/editing other customers' jobs, customers,
--      documents, or order_expenses via direct Supabase REST API.
--   3. Adds available-balance validation inside customer_request_removal().
--   4. Enforces delivery_zone_verified_at IS NOT NULL inside issue_outpass().
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. HELPER: is_internal_staff() (excludes 'customer')
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_internal_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(public.current_user_role()::text, '') IN (
    'warehouse_keeper',
    'admin_compliance',
    'warehouse_manager',
    'security_team',
    'accounts_team',
    'customs_bond_officer'
  );
$$;

-- ------------------------------------------------------------------------------
-- 2. BLOCK SELF-ROLE / ACTIVE-STATUS ESCALATION ON public.profiles
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_profile_role_active()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (new.role IS DISTINCT FROM old.role
      OR new.is_active IS DISTINCT FROM old.is_active
      OR new.customer_id IS DISTINCT FROM old.customer_id) THEN
    IF auth.uid() IS NOT NULL
       AND coalesce(public.current_user_role()::text, '') <> 'warehouse_keeper' THEN
      RAISE EXCEPTION 'Only the Warehouse Keeper can change account roles or active status.';
    END IF;
  END IF;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_role_active ON public.profiles;
CREATE TRIGGER trg_protect_profile_role_active
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_role_active();

-- ------------------------------------------------------------------------------
-- 3. TIGHTEN RLS POLICIES SO CUSTOMERS CANNOT READ/WRITE OTHER DATA VIA REST
-- ------------------------------------------------------------------------------

-- profiles: staff see all, customer sees own profile only
DROP POLICY IF EXISTS "Staff can view profiles" ON public.profiles;
DROP POLICY IF EXISTS "Staff or owner can view profiles" ON public.profiles;
CREATE POLICY "Staff or owner can view profiles"
  ON public.profiles FOR SELECT TO authenticated
  USING (public.is_internal_staff() OR id = auth.uid());

-- customers: staff see all, customer sees own record only
DROP POLICY IF EXISTS "Staff can view customers" ON public.customers;
DROP POLICY IF EXISTS "Staff or owner can view customers" ON public.customers;
CREATE POLICY "Staff or owner can view customers"
  ON public.customers FOR SELECT TO authenticated
  USING (
    public.is_internal_staff()
    OR id = (SELECT p.customer_id FROM public.profiles p WHERE p.id = auth.uid())
    OR lower(trim(contact_email)) = lower(trim((SELECT p.email FROM public.profiles p WHERE p.id = auth.uid())))
  );

-- jobs: staff see all, customer sees own jobs only
DROP POLICY IF EXISTS "Staff can view jobs" ON public.jobs;
DROP POLICY IF EXISTS "Staff or owner can view jobs" ON public.jobs;
CREATE POLICY "Staff or owner can view jobs"
  ON public.jobs FOR SELECT TO authenticated
  USING (public.is_internal_staff() OR public.customer_owns_job(id));

-- job-linked tables: staff see all, customer sees own jobs only
DROP POLICY IF EXISTS "Staff can view space certificates" ON public.space_certificates;
DROP POLICY IF EXISTS "Staff or owner can view space certificates" ON public.space_certificates;
CREATE POLICY "Staff or owner can view space certificates"
  ON public.space_certificates FOR SELECT TO authenticated
  USING (public.is_internal_staff() OR public.customer_owns_job(job_id));

DROP POLICY IF EXISTS "Staff can view receipts" ON public.inward_receipts;
DROP POLICY IF EXISTS "Staff or owner can view receipts" ON public.inward_receipts;
CREATE POLICY "Staff or owner can view receipts"
  ON public.inward_receipts FOR SELECT TO authenticated
  USING (public.is_internal_staff() OR public.customer_owns_job(job_id));

DROP POLICY IF EXISTS "Staff can view GRA" ON public.goods_received_acknowledgements;
DROP POLICY IF EXISTS "Staff or owner can view GRA" ON public.goods_received_acknowledgements;
CREATE POLICY "Staff or owner can view GRA"
  ON public.goods_received_acknowledgements FOR SELECT TO authenticated
  USING (public.is_internal_staff() OR public.customer_owns_job(job_id));

DROP POLICY IF EXISTS "Staff can view removals" ON public.removals;
DROP POLICY IF EXISTS "Staff or owner can view removals" ON public.removals;
CREATE POLICY "Staff or owner can view removals"
  ON public.removals FOR SELECT TO authenticated
  USING (public.is_internal_staff() OR public.customer_owns_job(job_id));

DROP POLICY IF EXISTS "Staff can view inward registers" ON public.gate_inward_register;
DROP POLICY IF EXISTS "Staff or owner can view inward registers" ON public.gate_inward_register;
CREATE POLICY "Staff or owner can view inward registers"
  ON public.gate_inward_register FOR SELECT TO authenticated
  USING (public.is_internal_staff() OR public.customer_owns_job(job_id));

DROP POLICY IF EXISTS "Staff can view outward registers" ON public.gate_outward_register;
DROP POLICY IF EXISTS "Staff or owner can view outward registers" ON public.gate_outward_register;
CREATE POLICY "Staff or owner can view outward registers"
  ON public.gate_outward_register FOR SELECT TO authenticated
  USING (public.is_internal_staff() OR public.customer_owns_job(job_id));

DROP POLICY IF EXISTS "Staff can view handling" ON public.handling_activities;
DROP POLICY IF EXISTS "Staff or owner can view handling" ON public.handling_activities;
CREATE POLICY "Staff or owner can view handling"
  ON public.handling_activities FOR SELECT TO authenticated
  USING (public.is_internal_staff() OR public.customer_owns_job(job_id));

-- internal-only tables: block customers completely
DROP POLICY IF EXISTS "Staff can view monthly returns" ON public.monthly_returns;
CREATE POLICY "Staff can view monthly returns"
  ON public.monthly_returns FOR SELECT TO authenticated
  USING (public.is_internal_staff());

DROP POLICY IF EXISTS "Staff can view audit logs" ON public.audit_logs;
CREATE POLICY "Staff can view audit logs"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_internal_staff());

-- job_documents: scoped SELECT and INSERT
DROP POLICY IF EXISTS "Authenticated can view job documents" ON public.job_documents;
DROP POLICY IF EXISTS "Staff or owner can view job documents" ON public.job_documents;
CREATE POLICY "Staff or owner can view job documents"
  ON public.job_documents FOR SELECT TO authenticated
  USING (public.is_internal_staff() OR public.customer_owns_job(job_id));

DROP POLICY IF EXISTS "Authenticated can insert job documents" ON public.job_documents;
DROP POLICY IF EXISTS "Staff or owner can insert job documents" ON public.job_documents;
CREATE POLICY "Staff or owner can insert job documents"
  ON public.job_documents FOR INSERT TO authenticated
  WITH CHECK (public.is_internal_staff() OR public.customer_owns_job(job_id));

-- order_expenses: scoped SELECT; writes restricted to Ops, Admin, Accounts, Keeper
DROP POLICY IF EXISTS "Authenticated can view order expenses" ON public.order_expenses;
DROP POLICY IF EXISTS "Staff or owner can view order expenses" ON public.order_expenses;
CREATE POLICY "Staff or owner can view order expenses"
  ON public.order_expenses FOR SELECT TO authenticated
  USING (public.is_internal_staff() OR public.customer_owns_job(job_id));

DROP POLICY IF EXISTS "Staff can manage order expenses" ON public.order_expenses;
DROP POLICY IF EXISTS "Authorized staff can manage order expenses" ON public.order_expenses;
CREATE POLICY "Authorized staff can manage order expenses"
  ON public.order_expenses FOR ALL TO authenticated
  USING (
    public.current_user_role()::text IN (
      'warehouse_keeper', 'admin_compliance', 'warehouse_manager', 'accounts_team'
    )
  )
  WITH CHECK (
    public.current_user_role()::text IN (
      'warehouse_keeper', 'admin_compliance', 'warehouse_manager', 'accounts_team'
    )
  );

-- ------------------------------------------------------------------------------
-- 4. ENFORCE AVAILABLE BALANCE IN customer_request_removal()
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.customer_request_removal(
  p_job_id                  uuid,
  p_removal_type            public.removal_type,
  p_requested_package_count integer,
  p_requested_weight        numeric,
  p_requested_etd           date DEFAULT NULL,
  p_destination_details     text DEFAULT NULL,
  p_notes                   text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_job            public.jobs%rowtype;
  v_receipt_pkgs   integer;
  v_available_pkgs integer;
  v_open_pkgs      integer;
  v_removal_id     uuid;
  v_rem_no         text;
BEGIN
  IF NOT public.customer_owns_job(p_job_id)
     AND public.current_user_role()::text NOT IN ('warehouse_keeper', 'admin_compliance') THEN
    RAISE EXCEPTION 'You can only request removal for your own consignments.';
  END IF;

  SELECT * INTO v_job FROM public.jobs WHERE id = p_job_id FOR UPDATE;
  IF v_job.id IS NULL THEN
    RAISE EXCEPTION 'Consignment not found.';
  END IF;

  IF v_job.status = 'weight_escalation_hold'::public.inward_status THEN
    RAISE EXCEPTION 'Consignment is under Statutory Hold and cannot be removed yet.';
  END IF;

  IF p_requested_package_count IS NULL OR p_requested_package_count <= 0
     OR p_requested_weight IS NULL OR p_requested_weight <= 0 THEN
    RAISE EXCEPTION 'Requested package count and weight must be greater than zero.';
  END IF;

  SELECT coalesce(actual_package_count, v_job.declared_package_count) INTO v_receipt_pkgs
  FROM public.inward_receipts
  WHERE job_id = p_job_id AND actual_gross_weight IS NOT NULL
  ORDER BY created_at DESC LIMIT 1;

  IF v_receipt_pkgs IS NULL THEN
    RAISE EXCEPTION 'Cargo must be received and weighed before requesting removal.';
  END IF;

  SELECT coalesce(
    (SELECT available_package_count FROM public.inventory_items WHERE job_id = p_job_id ORDER BY created_at DESC LIMIT 1),
    v_receipt_pkgs - coalesce(
      (SELECT sum(requested_package_count)::integer FROM public.removals WHERE job_id = p_job_id AND status IN ('gate_exited', 'removal_closed')),
      0
    )
  ) INTO v_available_pkgs;

  SELECT coalesce(sum(requested_package_count)::integer, 0) INTO v_open_pkgs
  FROM public.removals
  WHERE job_id = p_job_id AND status NOT IN ('gate_exited', 'removal_closed');

  IF (v_available_pkgs - v_open_pkgs) < p_requested_package_count THEN
    RAISE EXCEPTION 'Requested packages (%) exceed remaining available balance (%).',
      p_requested_package_count, greatest(v_available_pkgs - v_open_pkgs, 0);
  END IF;

  v_rem_no := 'REM-' || to_char(now(), 'YYYYMMDD') || '-' ||
    lpad((floor(random() * 9000) + 1000)::text, 4, '0');

  INSERT INTO public.removals (
    removal_number,
    job_id,
    customer_id,
    type,
    requested_package_count,
    requested_weight_kg,
    requested_etd,
    destination_warehouse_name,
    status
  )
  VALUES (
    v_rem_no,
    p_job_id,
    v_job.customer_id,
    p_removal_type,
    p_requested_package_count,
    p_requested_weight,
    coalesce(p_requested_etd::timestamptz, now() + interval '1 day'),
    coalesce(nullif(trim(p_destination_details), ''), nullif(trim(p_notes), '')),
    'request_submitted'::public.removal_status
  )
  RETURNING id INTO v_removal_id;

  PERFORM public.write_audit(
    'removal', v_removal_id, 'CUSTOMER_REMOVAL_REQUESTED',
    jsonb_build_object(
      'job_id', p_job_id,
      'removal_number', v_rem_no,
      'removal_type', p_removal_type,
      'packages', p_requested_package_count,
      'weight', p_requested_weight,
      'notes', p_notes
    )
  );

  RETURN v_removal_id;
END;
$$;

-- ------------------------------------------------------------------------------
-- 5. ENFORCE delivery_zone_verified_at IN issue_outpass()
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.issue_outpass(p_removal_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_removal public.removals%rowtype;
BEGIN
  IF public.current_user_role()::text NOT IN ('warehouse_keeper', 'admin_compliance') THEN
    RAISE EXCEPTION 'Only the Warehouse Keeper or Admin Compliance can issue an outpass.';
  END IF;

  SELECT * INTO v_removal FROM public.removals WHERE id = p_removal_id FOR UPDATE;
  IF v_removal.id IS NULL THEN
    RAISE EXCEPTION 'Removal not found.';
  END IF;
  IF v_removal.delivery_zone_verified_at IS NULL THEN
    RAISE EXCEPTION 'Operations delivery-zone verification and weighing must be completed before issuing an Outpass.';
  END IF;
  IF v_removal.ndc_number IS NULL OR NOT v_removal.payment_cleared THEN
    RAISE EXCEPTION 'The accounts NDC must be cleared before an outpass can be issued.';
  END IF;
  IF v_removal.outpass_number IS NOT NULL THEN
    RAISE EXCEPTION 'An outpass has already been issued for this removal.';
  END IF;
  IF v_removal.status IN ('gate_exited', 'removal_closed') THEN
    RAISE EXCEPTION 'This removal is already closed.';
  END IF;

  UPDATE public.removals
  SET outpass_number = 'GL-GP-' || to_char(now(), 'YYYY') || '-' ||
        upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
      outpass_issued_by = auth.uid(),
      outpass_issued_at = now(),
      status = 'outpass_issued',
      updated_at = now()
  WHERE id = p_removal_id;

  PERFORM public.write_audit(
    'removal', p_removal_id, 'OUTPASS_ISSUED',
    jsonb_build_object('job_id', v_removal.job_id, 'ndc_number', v_removal.ndc_number)
  );
END;
$$;

-- ------------------------------------------------------------------------------
-- 6. CUSTOMER PROFILE MOBILE / CONTACT EMAIL FOR BOE PRE-FILL
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS contact_email text,
  ADD COLUMN IF NOT EXISTS company_name text,
  ADD COLUMN IF NOT EXISTS iec_code text;

CREATE OR REPLACE FUNCTION public.update_my_customer_profile(
  p_full_name     text,
  p_phone         text,
  p_contact_email text,
  p_company_name  text DEFAULT NULL,
  p_iec_code      text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles%rowtype;
BEGIN
  SELECT * INTO v_profile FROM public.profiles WHERE id = auth.uid();
  IF v_profile.id IS NULL THEN
    RAISE EXCEPTION 'Profile not found.';
  END IF;

  UPDATE public.profiles
  SET full_name = coalesce(nullif(trim(p_full_name), ''), full_name),
      phone = nullif(trim(p_phone), ''),
      contact_email = coalesce(nullif(trim(p_contact_email), ''), email),
      company_name = nullif(trim(p_company_name), ''),
      iec_code = nullif(upper(trim(p_iec_code)), ''),
      updated_at = now()
  WHERE id = auth.uid();

  IF v_profile.customer_id IS NOT NULL THEN
    UPDATE public.customers
    SET contact_person = coalesce(nullif(trim(p_full_name), ''), contact_person),
        contact_phone = coalesce(nullif(trim(p_phone), ''), contact_phone),
        contact_email = coalesce(nullif(trim(p_contact_email), ''), contact_email)
    WHERE id = v_profile.customer_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.update_my_customer_profile(text, text, text, text, text) FROM public;
REVOKE ALL ON FUNCTION public.update_my_customer_profile(text, text, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_my_customer_profile(text, text, text, text, text) TO authenticated;

