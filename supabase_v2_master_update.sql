-- ==============================================================================
-- GOROD LOGISTICS — MASTER FEATURE UPDATE (V2)
-- Run in Supabase SQL Editor. Safe to re-run (idempotent).
--
-- Covers:
--   1. Unique 4-digit Customer ID (customers.customer_code / profiles.customer_code)
--   2. Unified Master Reference Number (GL-WH1-XXXX-JOB-FY)
--   3. Package-level Barcodes (GL-WH1-XXXX-JOB-FY-1..N) + individual box dimensions
--   4. Space Certificate approval-only generation (no auto-draft at intake)
--   5. Optional Customer Vehicle details + Ops verification & discrepancy notes
--   6. Consolidated single Union Labour charge + VAS tracking + GRA after VAS
--   7. Tariff-driven NDC: Ops marks payment completed -> Accounts/Keeper issues NDC
--   8. Outpass Barcode + Security scan-to-exit + Visitor Management logs
--   9. Customer-Admin job communication thread + Expiry tracking
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. UNIQUE 4-DIGIT CUSTOMER ID
-- ------------------------------------------------------------------------------
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS customer_code text;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS customer_code text;

CREATE OR REPLACE FUNCTION public.generate_4digit_customer_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text;
BEGIN
  LOOP
    v_code := lpad((floor(random() * 9000) + 1000)::text, 4, '0');
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.customers WHERE customer_code = v_code
    ) AND NOT EXISTS (
      SELECT 1 FROM public.profiles WHERE customer_code = v_code
    );
  END LOOP;
  RETURN v_code;
END;
$$;

-- Backfill existing customers & customer profiles
DO $$
DECLARE
  r RECORD;
  v_code text;
BEGIN
  FOR r IN SELECT id FROM public.customers WHERE customer_code IS NULL LOOP
    v_code := public.generate_4digit_customer_code();
    UPDATE public.customers SET customer_code = v_code WHERE id = r.id;
  END LOOP;

  FOR r IN SELECT id, customer_id FROM public.profiles WHERE customer_code IS NULL LOOP
    IF r.customer_id IS NOT NULL THEN
      SELECT customer_code INTO v_code FROM public.customers WHERE id = r.customer_id;
    END IF;
    IF v_code IS NULL THEN
      v_code := public.generate_4digit_customer_code();
    END IF;
    UPDATE public.profiles SET customer_code = v_code WHERE id = r.id;
    v_code := NULL;
  END LOOP;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_customer_code_uniq
  ON public.customers (customer_code) WHERE customer_code IS NOT NULL;

CREATE OR REPLACE FUNCTION public.assign_customer_code_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF new.customer_code IS NULL OR trim(new.customer_code) = '' THEN
    new.customer_code := public.generate_4digit_customer_code();
  END IF;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_customers_assign_code ON public.customers;
CREATE TRIGGER trg_customers_assign_code
  BEFORE INSERT ON public.customers
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_customer_code_on_insert();

DROP TRIGGER IF EXISTS trg_profiles_assign_code ON public.profiles;
CREATE TRIGGER trg_profiles_assign_code
  BEFORE INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_customer_code_on_insert();

-- ------------------------------------------------------------------------------
-- 2. UNIFIED MASTER REFERENCE NUMBER & JOB FIELDS
-- ------------------------------------------------------------------------------
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS master_ref text,
  ADD COLUMN IF NOT EXISTS import_port_code text DEFAULT 'INTRV4',
  ADD COLUMN IF NOT EXISTS boe_summary text,
  ADD COLUMN IF NOT EXISTS customer_vehicle_number text,
  ADD COLUMN IF NOT EXISTS customer_driver_name text,
  ADD COLUMN IF NOT EXISTS customer_driver_phone text,
  ADD COLUMN IF NOT EXISTS ops_vehicle_verified boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS vehicle_discrepancy_notes text,
  ADD COLUMN IF NOT EXISTS boxes_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pieces_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sacks_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS package_dimensions jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS vas_applicable boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS vas_accounted boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS union_labour_charge numeric(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS expiry_date date,
  ADD COLUMN IF NOT EXISTS assigned_admin_id uuid REFERENCES public.profiles(id);

CREATE SEQUENCE IF NOT EXISTS public.job_master_seq START 1;

CREATE OR REPLACE FUNCTION public.build_master_ref(p_customer_id uuid, p_seq bigint DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cust_code text;
  v_seq bigint;
  v_fy text;
BEGIN
  SELECT customer_code INTO v_cust_code FROM public.customers WHERE id = p_customer_id;
  IF v_cust_code IS NULL THEN
    v_cust_code := '0000';
  END IF;
  v_seq := coalesce(p_seq, nextval('public.job_master_seq'));
  v_fy := to_char(now(), 'YYYY');
  RETURN 'GL-WH1-' || v_cust_code || '-' || lpad(v_seq::text, 3, '0') || '-' || v_fy;
END;
$$;

-- Backfill master_ref & expiry_date on existing jobs
DO $$
DECLARE
  r RECORD;
  v_ref text;
BEGIN
  FOR r IN SELECT id, customer_id FROM public.jobs WHERE master_ref IS NULL LOOP
    v_ref := public.build_master_ref(r.customer_id);
    UPDATE public.jobs SET master_ref = v_ref, job_number = v_ref WHERE id = r.id;
  END LOOP;

  UPDATE public.jobs
  SET expiry_date = (coalesce(boe_date, current_date) + interval '365 days')::date
  WHERE expiry_date IS NULL;
END;
$$;

-- Automatically assign unified master_ref & expiry_date on every new job insert
CREATE OR REPLACE FUNCTION public.assign_job_master_ref_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF new.master_ref IS NULL OR new.master_ref !~ '^GL-WH1-\d{4}-[A-Z0-9]+-\d{4}$' THEN
    new.master_ref := public.build_master_ref(new.customer_id);
    new.job_number := new.master_ref;
  END IF;
  IF new.expiry_date IS NULL THEN
    new.expiry_date := (coalesce(new.boe_date, current_date) + interval '365 days')::date;
  END IF;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_jobs_assign_master_ref ON public.jobs;
CREATE TRIGGER trg_jobs_assign_master_ref
  BEFORE INSERT ON public.jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_job_master_ref_on_insert();

-- Automatically populate outpass_barcode using the job's unified master_ref when outpass is issued
CREATE OR REPLACE FUNCTION public.assign_outpass_barcode_on_removal()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ref text;
BEGIN
  IF new.outpass_number IS NOT NULL AND (new.outpass_barcode IS NULL OR trim(new.outpass_barcode) = '') THEN
    SELECT coalesce(master_ref, job_number) INTO v_ref FROM public.jobs WHERE id = new.job_id;
    new.outpass_barcode := coalesce(v_ref, new.outpass_number) || '-OP';
  END IF;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_removals_assign_outpass_barcode ON public.removals;
CREATE TRIGGER trg_removals_assign_outpass_barcode
  BEFORE INSERT OR UPDATE ON public.removals
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_outpass_barcode_on_removal();

-- Remove auto-draft Space Certificate trigger if it exists (generate ONLY after approval)
DROP TRIGGER IF EXISTS trg_auto_space_survey ON public.jobs;
DROP TRIGGER IF EXISTS trg_jobs_auto_space_certificate ON public.jobs;

-- ------------------------------------------------------------------------------
-- 3. PACKAGE BARCODES TABLE (GL-WH1-XXXX-JOB-FY-1..N)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.package_barcodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  master_ref text NOT NULL,
  package_index integer NOT NULL,
  barcode text NOT NULL UNIQUE,
  package_type text DEFAULT 'box',
  length_cm numeric(10,2),
  width_cm numeric(10,2),
  height_cm numeric(10,2),
  weight_kg numeric(10,2),
  bin_location text,
  status text NOT NULL DEFAULT 'in_stock',
  scanned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.package_barcodes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff or owner can view package barcodes" ON public.package_barcodes;
CREATE POLICY "Staff or owner can view package barcodes"
  ON public.package_barcodes FOR SELECT TO authenticated
  USING (public.is_internal_staff() OR public.customer_owns_job(job_id));

DROP POLICY IF EXISTS "Ops and Admin can manage package barcodes" ON public.package_barcodes;
CREATE POLICY "Ops and Admin can manage package barcodes"
  ON public.package_barcodes FOR ALL TO authenticated
  USING (public.current_user_role()::text IN ('warehouse_keeper', 'admin_compliance', 'warehouse_manager', 'security_team'))
  WITH CHECK (public.current_user_role()::text IN ('warehouse_keeper', 'admin_compliance', 'warehouse_manager', 'security_team'));

-- ------------------------------------------------------------------------------
-- 4. VISITOR MANAGEMENT TABLE (SECURITY)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.visitor_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pass_number text NOT NULL UNIQUE,
  visitor_name text NOT NULL,
  visitor_phone text,
  company_name text,
  id_proof_number text,
  purpose text NOT NULL,
  vehicle_number text,
  status text NOT NULL DEFAULT 'pass_issued',
  checked_in_at timestamptz,
  checked_out_at timestamptz,
  recorded_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.visitor_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Internal staff can view visitor logs" ON public.visitor_logs;
CREATE POLICY "Internal staff can view visitor logs"
  ON public.visitor_logs FOR SELECT TO authenticated
  USING (public.is_internal_staff());

DROP POLICY IF EXISTS "Security and Keeper can manage visitor logs" ON public.visitor_logs;
CREATE POLICY "Security and Keeper can manage visitor logs"
  ON public.visitor_logs FOR ALL TO authenticated
  USING (public.current_user_role()::text IN ('security_team', 'warehouse_keeper', 'admin_compliance'))
  WITH CHECK (public.current_user_role()::text IN ('security_team', 'warehouse_keeper', 'admin_compliance'));

-- ------------------------------------------------------------------------------
-- 5. CUSTOMER-ADMIN JOB COMMUNICATION THREAD
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.job_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id),
  sender_name text NOT NULL,
  sender_role text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.job_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff or owner can view job messages" ON public.job_messages;
CREATE POLICY "Staff or owner can view job messages"
  ON public.job_messages FOR SELECT TO authenticated
  USING (public.is_internal_staff() OR public.customer_owns_job(job_id));

DROP POLICY IF EXISTS "Staff or owner can send job messages" ON public.job_messages;
CREATE POLICY "Staff or owner can send job messages"
  ON public.job_messages FOR INSERT TO authenticated
  WITH CHECK (public.is_internal_staff() OR public.customer_owns_job(job_id));

-- ------------------------------------------------------------------------------
-- 6. REMOVALS & TARIFF NDC & OUTPASS BARCODE COLUMNS
-- ------------------------------------------------------------------------------
ALTER TABLE public.removals
  ADD COLUMN IF NOT EXISTS outpass_barcode text,
  ADD COLUMN IF NOT EXISTS ops_payment_completed boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS ops_payment_ref text,
  ADD COLUMN IF NOT EXISTS ops_payment_amount numeric(12,2),
  ADD COLUMN IF NOT EXISTS ops_payment_completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS ops_payment_completed_by uuid REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS tariff_breakdown jsonb DEFAULT '{}'::jsonb;

-- ------------------------------------------------------------------------------
-- 7. RPCs FOR V2 WORKFLOW
-- ------------------------------------------------------------------------------

-- 7a. Approve & Generate Space Certificate (Admin or Warehouse Keeper ONLY)
CREATE OR REPLACE FUNCTION public.approve_and_generate_space_certificate(
  p_job_id uuid,
  p_allocated_sqm numeric DEFAULT 40
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_job public.jobs%rowtype;
  v_ref text;
  v_sc_id uuid;
BEGIN
  IF public.current_user_role()::text NOT IN ('warehouse_keeper', 'admin_compliance') THEN
    RAISE EXCEPTION 'Only Admin or Warehouse Keeper can approve and generate Space Certificates.';
  END IF;

  SELECT * INTO v_job FROM public.jobs WHERE id = p_job_id FOR UPDATE;
  IF v_job.id IS NULL THEN
    RAISE EXCEPTION 'Job not found.';
  END IF;

  v_ref := coalesce(v_job.master_ref, v_job.job_number);

  SELECT id INTO v_sc_id
  FROM public.space_certificates
  WHERE job_id = p_job_id
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_sc_id IS NOT NULL THEN
    UPDATE public.space_certificates
    SET certificate_number = v_ref,
        space_allocated_sqm = coalesce(p_allocated_sqm, space_allocated_sqm, 40),
        status = 'issued',
        approved_by = auth.uid(),
        approved_at = now()
    WHERE id = v_sc_id;
  ELSE
    INSERT INTO public.space_certificates (
      job_id, certificate_number, space_allocated_sqm, valid_until, status, prepared_by, approved_by, approved_at
    )
    VALUES (
      p_job_id, v_ref, coalesce(p_allocated_sqm, 40), (current_date + 30), 'issued', auth.uid(), auth.uid(), now()
    );
  END IF;

  UPDATE public.jobs
  SET status = CASE WHEN status = 'enquiry_registered'::public.inward_status
                    THEN 'space_cert_issued'::public.inward_status ELSE status END,
      updated_at = now()
  WHERE id = p_job_id;

  PERFORM public.write_audit('space_certificate', p_job_id, 'SPACE_CERT_APPROVED_AND_GENERATED',
    jsonb_build_object('job_id', p_job_id, 'master_ref', v_ref));

  RETURN v_ref;
END;
$$;

-- Also allow Admin Compliance or Warehouse Keeper to sign/approve draft Space Certificates
CREATE OR REPLACE FUNCTION public.approve_space_certificate(
  p_certificate_id uuid,
  p_approved       boolean default true
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sc public.space_certificates%rowtype;
BEGIN
  IF public.current_user_role()::text NOT IN ('warehouse_keeper', 'admin_compliance') THEN
    RAISE EXCEPTION 'Only Admin or Warehouse Keeper can approve a Space Certificate.';
  END IF;

  SELECT * INTO v_sc FROM public.space_certificates WHERE id = p_certificate_id FOR UPDATE;
  IF v_sc.id IS NULL THEN
    RAISE EXCEPTION 'Space Certificate not found.';
  END IF;

  UPDATE public.space_certificates
  SET status = CASE WHEN p_approved THEN 'issued' ELSE 'rejected' END,
      approved_by = auth.uid(),
      approved_at = now()
  WHERE id = p_certificate_id;

  IF p_approved THEN
    UPDATE public.jobs
    SET status = CASE WHEN status = 'enquiry_registered'::public.inward_status
                      THEN 'space_cert_issued'::public.inward_status ELSE status END,
        updated_at = now()
    WHERE id = v_sc.job_id;
  END IF;

  PERFORM public.write_audit(
    'space_certificate', p_certificate_id,
    CASE WHEN p_approved THEN 'SPACE_CERT_ISSUED' ELSE 'SPACE_CERT_REJECTED' END,
    jsonb_build_object('job_id', v_sc.job_id, 'certificate_number', v_sc.certificate_number)
  );
END;
$$;

-- 7b. Ops records package counts, individual dimensions, vehicle verification, and generates barcodes
CREATE OR REPLACE FUNCTION public.ops_record_package_details(
  p_job_id uuid,
  p_boxes_count integer,
  p_pieces_count integer,
  p_sacks_count integer,
  p_dimensions jsonb,
  p_vehicle_number text DEFAULT NULL,
  p_vehicle_verified boolean DEFAULT true,
  p_vehicle_discrepancy text DEFAULT NULL,
  p_union_labour_charge numeric DEFAULT 0,
  p_vas_applicable boolean DEFAULT false,
  p_vas_accounted boolean DEFAULT true,
  p_bin_location text DEFAULT 'A-01-01',
  p_import_port_code text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_job public.jobs%rowtype;
  v_ref text;
  v_total integer;
  v_i integer;
  v_dim jsonb;
  v_existing_bin text;
  v_effective_bin text;
BEGIN
  IF public.current_user_role()::text NOT IN ('warehouse_manager', 'admin_compliance', 'warehouse_keeper') THEN
    RAISE EXCEPTION 'Only Operations, Admin, or Warehouse Keeper can record package details.';
  END IF;

  SELECT * INTO v_job FROM public.jobs WHERE id = p_job_id FOR UPDATE;
  IF v_job.id IS NULL THEN
    RAISE EXCEPTION 'Job not found.';
  END IF;

  SELECT b.bin_code INTO v_existing_bin
  FROM public.inventory_items ii
  JOIN public.warehouse_bins b ON b.id = ii.bin_id
  WHERE ii.job_id = p_job_id
  ORDER BY ii.created_at DESC LIMIT 1;

  v_effective_bin := CASE
    WHEN v_existing_bin IS NOT NULL AND (nullif(trim(p_bin_location), '') IS NULL OR trim(p_bin_location) = 'A-01-01')
      THEN v_existing_bin
    ELSE coalesce(nullif(trim(p_bin_location), ''), 'A-01-01')
  END;

  v_ref := coalesce(v_job.master_ref, v_job.job_number);
  v_total := greatest(1, coalesce(p_boxes_count, 0) + coalesce(p_pieces_count, 0) + coalesce(p_sacks_count, 0));

  UPDATE public.jobs
  SET boxes_count = coalesce(p_boxes_count, 0),
      pieces_count = coalesce(p_pieces_count, 0),
      sacks_count = coalesce(p_sacks_count, 0),
      package_dimensions = coalesce(p_dimensions, '[]'::jsonb),
      customer_vehicle_number = coalesce(nullif(trim(p_vehicle_number), ''), customer_vehicle_number),
      ops_vehicle_verified = coalesce(p_vehicle_verified, true),
      vehicle_discrepancy_notes = nullif(trim(p_vehicle_discrepancy), ''),
      union_labour_charge = coalesce(p_union_labour_charge, 0),
      vas_applicable = coalesce(p_vas_applicable, false),
      vas_accounted = coalesce(p_vas_accounted, true),
      import_port_code = coalesce(nullif(upper(trim(p_import_port_code)), ''), import_port_code),
      updated_at = now()
  WHERE id = p_job_id;

  -- Regenerate sequential package barcodes preserving unified master_ref
  DELETE FROM public.package_barcodes WHERE job_id = p_job_id;
  FOR v_i IN 1..v_total LOOP
    v_dim := CASE
      WHEN jsonb_typeof(p_dimensions) = 'array' AND jsonb_array_length(p_dimensions) >= v_i
      THEN p_dimensions -> (v_i - 1)
      ELSE '{}'::jsonb
    END;
    INSERT INTO public.package_barcodes (
      job_id, master_ref, package_index, barcode, package_type,
      length_cm, width_cm, height_cm, weight_kg, bin_location
    ) VALUES (
      p_job_id,
      v_ref,
      v_i,
      v_ref || '-' || v_i::text,
      coalesce(v_dim->>'type', 'box'),
      nullif(v_dim->>'lengthCm', '')::numeric,
      nullif(v_dim->>'widthCm', '')::numeric,
      nullif(v_dim->>'heightCm', '')::numeric,
      nullif(v_dim->>'weightKg', '')::numeric,
      v_effective_bin
    );
  END LOOP;

  -- Consolidate union labour into a single unified order_expenses entry
  IF to_regclass('public.order_expenses') IS NOT NULL THEN
    DELETE FROM public.order_expenses WHERE job_id = p_job_id AND category = 'union_labour';
    IF coalesce(p_union_labour_charge, 0) > 0 THEN
      INSERT INTO public.order_expenses (job_id, operation_type, category, description, amount, created_by)
      VALUES (p_job_id, 'unloading', 'union_labour', 'Consolidated Union Labour Charge', p_union_labour_charge, auth.uid());
    END IF;
  END IF;

  PERFORM public.write_audit('job', p_job_id, 'OPS_PACKAGE_BARCODES_GENERATED',
    jsonb_build_object('master_ref', v_ref, 'total_packages', v_total, 'union_labour', p_union_labour_charge));

  RETURN v_total;
END;
$$;

-- 7c. Ops marks payment completed (TBD 2 Step 1)
CREATE OR REPLACE FUNCTION public.ops_mark_payment_completed(
  p_removal_id uuid,
  p_payment_ref text,
  p_amount numeric,
  p_tariff_breakdown jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.current_user_role()::text NOT IN ('warehouse_manager', 'admin_compliance', 'warehouse_keeper', 'accounts_team') THEN
    RAISE EXCEPTION 'Only Operations, Admin, or Accounts can mark payment completed.';
  END IF;

  UPDATE public.removals
  SET ops_payment_completed = true,
      ops_payment_ref = trim(p_payment_ref),
      ops_payment_amount = p_amount,
      ops_payment_completed_at = now(),
      ops_payment_completed_by = auth.uid(),
      tariff_breakdown = coalesce(p_tariff_breakdown, '{}'::jsonb),
      updated_at = now()
  WHERE id = p_removal_id;

  PERFORM public.write_audit('removal', p_removal_id, 'OPS_PAYMENT_COMPLETED',
    jsonb_build_object('payment_ref', p_payment_ref, 'amount', p_amount));
END;
$$;

-- 7d. Security scan outpass barcode to verify vehicle, prevent duplicate exit & log exit
CREATE OR REPLACE FUNCTION public.scan_outpass_barcode_exit(
  p_barcode text,
  p_vehicle_number text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rem public.removals%rowtype;
  v_job public.jobs%rowtype;
  v_expected_vehicle text;
  v_norm_expected text;
  v_norm_actual text;
BEGIN
  IF public.current_user_role()::text NOT IN ('security_team', 'warehouse_keeper') THEN
    RAISE EXCEPTION 'Only Security Team or Warehouse Keeper can scan outpass exit.';
  END IF;

  SELECT * INTO v_rem
  FROM public.removals
  WHERE upper(outpass_barcode) = upper(trim(p_barcode))
     OR upper(outpass_number) = upper(trim(p_barcode))
     OR upper(removal_number) = upper(trim(p_barcode))
  ORDER BY created_at DESC LIMIT 1
  FOR UPDATE;

  IF v_rem.id IS NULL THEN
    RAISE EXCEPTION 'Outpass barcode "%" not found.', p_barcode;
  END IF;

  IF v_rem.outpass_number IS NULL THEN
    RAISE EXCEPTION 'Outpass has not been issued yet.';
  END IF;

  IF v_rem.status IN ('gate_exited', 'removal_closed') THEN
    RAISE EXCEPTION 'Outpass "%" has already been exited / closed (duplicate exit blocked).', v_rem.outpass_number;
  END IF;

  SELECT * INTO v_job FROM public.jobs WHERE id = v_rem.job_id;

  SELECT coalesce(
    nullif(trim(v_job.customer_vehicle_number), ''),
    (
      SELECT nullif(trim(ir.vehicle_registration), '')
      FROM public.inward_receipts ir
      WHERE ir.job_id = v_job.id
      ORDER BY ir.created_at DESC
      LIMIT 1
    )
  ) INTO v_expected_vehicle;

  IF v_expected_vehicle IS NOT NULL THEN
    IF coalesce(trim(p_vehicle_number), '') = '' THEN
      RAISE EXCEPTION 'Enter the vehicle registration (%) to verify exit.', v_expected_vehicle;
    END IF;
    v_norm_expected := upper(regexp_replace(v_expected_vehicle, '[^A-Za-z0-9]', '', 'g'));
    v_norm_actual := upper(regexp_replace(trim(p_vehicle_number), '[^A-Za-z0-9]', '', 'g'));
    IF v_norm_expected <> v_norm_actual THEN
      RAISE EXCEPTION 'Vehicle mismatch: expected "%", got "%". Report discrepancy before allowing exit.', v_expected_vehicle, trim(p_vehicle_number);
    END IF;
  END IF;

  UPDATE public.removals
  SET status = 'gate_exited',
      updated_at = now()
  WHERE id = v_rem.id;

  UPDATE public.inventory_items
  SET available_package_count = greatest(available_package_count - v_rem.requested_package_count, 0),
      available_weight_kg = greatest(available_weight_kg - v_rem.requested_weight_kg, 0),
      storage_location_status = case
        when available_package_count - v_rem.requested_package_count <= 0 then 'dispatched'
        else storage_location_status
      end,
      updated_at = now()
  WHERE job_id = v_rem.job_id;

  UPDATE public.package_barcodes
  SET status = 'exited', scanned_at = now()
  WHERE id IN (
    SELECT id FROM public.package_barcodes
    WHERE job_id = v_rem.job_id AND status = 'in_stock'
    ORDER BY package_index ASC
    LIMIT greatest(1, coalesce(v_rem.requested_package_count, 1))
  );

  PERFORM public.write_audit('removal', v_rem.id, 'OUTPASS_BARCODE_SCANNED_EXIT',
    jsonb_build_object('barcode', p_barcode, 'job_number', v_job.job_number, 'vehicle', p_vehicle_number));

  RETURN jsonb_build_object(
    'removal_id', v_rem.id,
    'job_id', v_job.id,
    'master_ref', coalesce(v_job.master_ref, v_job.job_number),
    'boe_number', v_job.boe_number,
    'packages', v_rem.requested_package_count,
    'weight_kg', v_rem.requested_weight_kg,
    'status', 'gate_exited'
  );
END;
$$;

-- 7e. Visitor pass, check-in, check-out
CREATE OR REPLACE FUNCTION public.security_visitor_action(
  p_action text,
  p_visitor_id uuid DEFAULT NULL,
  p_visitor_name text DEFAULT NULL,
  p_visitor_phone text DEFAULT NULL,
  p_company_name text DEFAULT NULL,
  p_id_proof text DEFAULT NULL,
  p_purpose text DEFAULT NULL,
  p_vehicle_number text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_pass text;
BEGIN
  IF public.current_user_role()::text NOT IN ('security_team', 'warehouse_keeper', 'admin_compliance') THEN
    RAISE EXCEPTION 'Only Security Team or Warehouse Keeper can manage visitor logs.';
  END IF;

  IF p_action = 'issue_pass' THEN
    v_pass := 'VIS-' || to_char(now(), 'YYYYMMDD') || '-' || lpad((floor(random() * 9000) + 1000)::text, 4, '0');
    INSERT INTO public.visitor_logs (
      pass_number, visitor_name, visitor_phone, company_name, id_proof_number, purpose, vehicle_number, status, recorded_by
    ) VALUES (
      v_pass, trim(p_visitor_name), nullif(trim(p_visitor_phone), ''), nullif(trim(p_company_name), ''),
      nullif(trim(p_id_proof), ''), coalesce(nullif(trim(p_purpose), ''), 'Warehouse Visit'),
      nullif(trim(p_vehicle_number), ''), 'pass_issued', auth.uid()
    ) RETURNING id INTO v_id;
    RETURN v_id;
  ELSIF p_action = 'check_in' THEN
    UPDATE public.visitor_logs SET status = 'checked_in', checked_in_at = now() WHERE id = p_visitor_id;
    RETURN p_visitor_id;
  ELSIF p_action = 'check_out' THEN
    UPDATE public.visitor_logs SET status = 'checked_out', checked_out_at = now() WHERE id = p_visitor_id;
    RETURN p_visitor_id;
  END IF;
  RAISE EXCEPTION 'Invalid visitor action.';
END;
$$;

-- 7f. Admin / Ops / Keeper update Value Added Services (VAS) directly (TBD 1 confirmed)
CREATE OR REPLACE FUNCTION public.update_job_vas(
  p_job_id uuid,
  p_vas_applicable boolean,
  p_vas_accounted boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.current_user_role()::text NOT IN ('admin_compliance', 'warehouse_manager', 'warehouse_keeper') THEN
    RAISE EXCEPTION 'Only Admin, Operations, or Warehouse Keeper can update Value Added Services.';
  END IF;

  UPDATE public.jobs
  SET vas_applicable = coalesce(p_vas_applicable, false),
      vas_accounted = coalesce(p_vas_accounted, false),
      updated_at = now()
  WHERE id = p_job_id;

  PERFORM public.write_audit('job', p_job_id, 'JOB_VAS_UPDATED',
    jsonb_build_object('vas_applicable', p_vas_applicable, 'vas_accounted', p_vas_accounted));
END;
$$;

-- 7g. Issue GRA after VAS & using unified master_ref (Ops / Keeper / Admin)
CREATE OR REPLACE FUNCTION public.issue_gra(
  p_job_id               uuid,
  p_discrepancies_noted  text default null,
  p_official_seal        boolean default true,
  p_emailed_to_customer  boolean default true,
  p_emailed_to_customs   boolean default false,
  p_document_url         text default null
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_job     public.jobs%rowtype;
  v_receipt public.inward_receipts%rowtype;
  v_gra_id  uuid;
  v_ref     text;
BEGIN
  IF public.current_user_role()::text NOT IN ('warehouse_manager', 'warehouse_keeper', 'admin_compliance') THEN
    RAISE EXCEPTION 'Only Operations or Warehouse Keeper can issue the Goods Received Acknowledgement.';
  END IF;

  SELECT * INTO v_job FROM public.jobs WHERE id = p_job_id FOR UPDATE;
  IF v_job.id IS NULL THEN
    RAISE EXCEPTION 'Job not found.';
  END IF;

  IF coalesce(v_job.vas_applicable, false) AND NOT coalesce(v_job.vas_accounted, false) THEN
    RAISE EXCEPTION 'Value Added Services (VAS) must be recorded and accounted for before issuing GRA.';
  END IF;

  SELECT * INTO v_receipt FROM public.inward_receipts
  WHERE job_id = p_job_id AND actual_gross_weight IS NOT NULL
  ORDER BY created_at DESC LIMIT 1;

  IF v_receipt.id IS NULL THEN
    RAISE EXCEPTION 'Inward weighing is required before issuing GRA.';
  END IF;

  IF v_receipt.weight_escalation_triggered AND coalesce(trim(p_discrepancies_noted), '') = '' THEN
    RAISE EXCEPTION 'SOP 4.1.10: GRA must explicitly record the weight discrepancy when an exception occurred.';
  END IF;

  v_ref := coalesce(v_job.master_ref, v_job.job_number);

  SELECT id INTO v_gra_id
  FROM public.goods_received_acknowledgements
  WHERE job_id = p_job_id
  ORDER BY created_at DESC LIMIT 1;

  IF v_gra_id IS NOT NULL THEN
    UPDATE public.goods_received_acknowledgements
    SET gra_number = v_ref,
        acknowledged_packages = coalesce(v_receipt.actual_package_count, v_job.declared_package_count),
        acknowledged_weight_kg = v_receipt.actual_gross_weight,
        discrepancies_noted = nullif(trim(p_discrepancies_noted), ''),
        official_seal_applied = coalesce(p_official_seal, true),
        signed_by = auth.uid(),
        signed_at = now(),
        emailed_to_customer_at = case when p_emailed_to_customer then now() else emailed_to_customer_at end,
        document_url = coalesce(nullif(trim(p_document_url), ''), document_url)
    WHERE id = v_gra_id;
  ELSE
    INSERT INTO public.goods_received_acknowledgements (
      gra_number, job_id, acknowledged_packages, acknowledged_weight_kg,
      discrepancies_noted, official_seal_applied, signed_by, signed_at,
      emailed_to_customs_at, emailed_to_customer_at, document_url
    ) VALUES (
      v_ref,
      p_job_id,
      coalesce(v_receipt.actual_package_count, v_job.declared_package_count),
      v_receipt.actual_gross_weight,
      nullif(trim(p_discrepancies_noted), ''),
      coalesce(p_official_seal, true),
      auth.uid(),
      now(),
      null,
      case when p_emailed_to_customer then now() else null end,
      nullif(trim(p_document_url), '')
    )
    RETURNING id INTO v_gra_id;
  END IF;

  UPDATE public.jobs
  SET status = 'receipt_closed'::public.inward_status,
      updated_at = now()
  WHERE id = p_job_id;

  PERFORM public.write_audit(
    'gra', v_gra_id, 'GRA_ISSUED_RECEIPT_CLOSED',
    jsonb_build_object('job_id', p_job_id, 'master_ref', v_ref, 'weight_kg', v_receipt.actual_gross_weight, 'packages', v_receipt.actual_package_count)
  );
  RETURN v_gra_id;
END;
$$;

-- 7h. Unified master_ref for NDC & Outpass (no random separate NDC/GP IDs)
CREATE OR REPLACE FUNCTION public.issue_ndc(
  p_removal_id     uuid,
  p_invoice_number text,
  p_invoice_amount numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_removal public.removals%rowtype;
  v_job     public.jobs%rowtype;
  v_ref     text;
  v_ndc_ref text;
  v_prior   integer;
BEGIN
  IF public.current_user_role()::text NOT IN ('accounts_team', 'warehouse_keeper') THEN
    RAISE EXCEPTION 'Only the Accounts Team or Warehouse Keeper can issue a No-Due Certificate.';
  END IF;

  SELECT * INTO v_removal FROM public.removals WHERE id = p_removal_id FOR UPDATE;
  IF v_removal.id IS NULL THEN
    RAISE EXCEPTION 'Removal not found.';
  END IF;
  IF v_removal.status IN ('gate_exited', 'removal_closed') THEN
    RAISE EXCEPTION 'This removal is already closed.';
  END IF;
  IF v_removal.ndc_number IS NOT NULL THEN
    RAISE EXCEPTION 'The NDC has already been issued for this removal.';
  END IF;

  IF coalesce(trim(p_invoice_number), '') = ''
     OR p_invoice_amount IS NULL OR p_invoice_amount <= 0 THEN
    RAISE EXCEPTION 'Invoice number and a positive invoice amount are required.';
  END IF;

  SELECT * INTO v_job FROM public.jobs WHERE id = v_removal.job_id;
  v_ref := coalesce(v_job.master_ref, v_job.job_number);

  SELECT count(*) INTO v_prior
  FROM public.removals
  WHERE job_id = v_removal.job_id AND ndc_number IS NOT NULL AND id <> p_removal_id;

  v_ndc_ref := CASE WHEN v_prior = 0 THEN v_ref ELSE v_ref || '-R' || (v_prior + 1)::text END;

  UPDATE public.removals
  SET invoice_number = trim(p_invoice_number),
      invoice_amount = p_invoice_amount,
      payment_cleared = true,
      ndc_number = v_ndc_ref,
      ndc_issued_by = auth.uid(),
      ndc_issued_at = now(),
      status = 'ndc_cleared',
      updated_at = now()
  WHERE id = p_removal_id;

  PERFORM public.write_audit(
    'removal', p_removal_id, 'NDC_ISSUED',
    jsonb_build_object(
      'job_id', v_removal.job_id,
      'master_ref', v_ref,
      'ndc_number', v_ndc_ref,
      'invoice_number', trim(p_invoice_number),
      'invoice_amount', p_invoice_amount
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.issue_outpass(p_removal_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_removal public.removals%rowtype;
  v_job     public.jobs%rowtype;
  v_ref     text;
  v_op_ref  text;
  v_prior   integer;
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

  SELECT * INTO v_job FROM public.jobs WHERE id = v_removal.job_id;
  v_ref := coalesce(v_job.master_ref, v_job.job_number);

  SELECT count(*) INTO v_prior
  FROM public.removals
  WHERE job_id = v_removal.job_id AND outpass_number IS NOT NULL AND id <> p_removal_id;

  v_op_ref := CASE WHEN v_prior = 0 THEN v_ref ELSE v_ref || '-R' || (v_prior + 1)::text END;

  UPDATE public.removals
  SET outpass_number = v_op_ref,
      outpass_barcode = v_op_ref || '-OP',
      outpass_issued_by = auth.uid(),
      outpass_issued_at = now(),
      status = 'outpass_issued',
      updated_at = now()
  WHERE id = p_removal_id;

  PERFORM public.write_audit(
    'removal', p_removal_id, 'OUTPASS_ISSUED',
    jsonb_build_object('job_id', v_removal.job_id, 'master_ref', v_ref, 'outpass_number', v_op_ref)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.approve_and_generate_space_certificate(uuid, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_space_certificate(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.issue_gra(uuid, text, boolean, boolean, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.issue_ndc(uuid, text, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.issue_outpass(uuid) TO authenticated;

-- 7i. Sync package_barcodes bin_location when inventory bin is assigned
CREATE OR REPLACE FUNCTION public.assign_inventory_bin(
  p_job_id        uuid,
  p_bin_code      text,
  p_barcode_label text,
  p_notes         text default null
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_job     public.jobs%rowtype;
  v_receipt public.inward_receipts%rowtype;
  v_bin     public.warehouse_bins%rowtype;
  v_inv_id  uuid;
BEGIN
  IF public.current_user_role()::text NOT IN ('warehouse_manager', 'admin_compliance', 'warehouse_keeper') THEN
    RAISE EXCEPTION 'Only Warehouse Manager / Operations, Admin, or Warehouse Keeper can assign bins.';
  END IF;

  SELECT * INTO v_job FROM public.jobs WHERE id = p_job_id FOR UPDATE;
  IF v_job.id IS NULL THEN
    RAISE EXCEPTION 'Job not found.';
  END IF;

  SELECT * INTO v_receipt FROM public.inward_receipts
  WHERE job_id = p_job_id AND actual_gross_weight IS NOT NULL
  ORDER BY created_at DESC LIMIT 1;

  IF v_receipt.id IS NULL THEN
    RAISE EXCEPTION 'Inward weighing must be completed before bin allocation (SOP 4.1.9).';
  END IF;

  IF v_receipt.weight_escalation_triggered AND NOT coalesce(v_receipt.weight_escalation_resolved, false) THEN
    RAISE EXCEPTION 'Resolve the ±5 kg weight escalation hold before moving cargo to a storage bin.';
  END IF;

  SELECT * INTO v_bin FROM public.warehouse_bins WHERE bin_code = trim(p_bin_code) LIMIT 1;
  IF v_bin.id IS NULL THEN
    RAISE EXCEPTION 'Warehouse bin % not found.', p_bin_code;
  END IF;

  IF coalesce(trim(p_barcode_label), '') = '' THEN
    RAISE EXCEPTION 'Barcode label is required.';
  END IF;

  SELECT id INTO v_inv_id FROM public.inventory_items WHERE job_id = p_job_id LIMIT 1;

  IF v_inv_id IS NULL THEN
    INSERT INTO public.inventory_items (
      job_id, bin_id, barcode_label,
      initial_package_count, available_package_count,
      actual_weight_kg, available_weight_kg,
      storage_location_status, binned_at, binned_by, bin_assigned_notes
    ) VALUES (
      p_job_id, v_bin.id, trim(p_barcode_label),
      coalesce(v_receipt.actual_package_count, v_job.declared_package_count),
      coalesce(v_receipt.actual_package_count, v_job.declared_package_count),
      v_receipt.actual_gross_weight,
      v_receipt.actual_gross_weight,
      'assigned_bin', now(), auth.uid(), nullif(trim(p_notes), '')
    )
    RETURNING id INTO v_inv_id;
  ELSE
    UPDATE public.inventory_items
    SET bin_id = v_bin.id,
        barcode_label = trim(p_barcode_label),
        storage_location_status = 'assigned_bin',
        binned_at = now(),
        binned_by = auth.uid(),
        bin_assigned_notes = coalesce(nullif(trim(p_notes), ''), bin_assigned_notes),
        updated_at = now()
    WHERE id = v_inv_id;
  END IF;

  UPDATE public.warehouse_bins SET is_occupied = true WHERE id = v_bin.id;

  -- Keep package_barcodes bin_location synchronized with inventory bin
  UPDATE public.package_barcodes
  SET bin_location = v_bin.bin_code
  WHERE job_id = p_job_id;

  UPDATE public.jobs
  SET status = 'binned_and_barcoded'::public.inward_status,
      updated_at = now()
  WHERE id = p_job_id;

  PERFORM public.write_audit(
    'inventory_item', v_inv_id, 'BIN_ASSIGNED_BARCODED',
    jsonb_build_object('job_id', p_job_id, 'bin_code', v_bin.bin_code, 'barcode_label', trim(p_barcode_label))
  );
  RETURN v_inv_id;
END;
$$;

-- 7j. Sync package_barcodes to 'exited' on manual signed gate_out as well
CREATE OR REPLACE FUNCTION public.gate_out(
  p_removal_id                 uuid,
  p_vehicle_number             text,
  p_driver_name                text,
  p_otl_seal_number            text,
  p_customs_auth_reference     text,
  p_gorod_representative_signature text,
  p_driver_signature           text,
  p_customs_inspector_signature text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_removal public.removals%rowtype;
  v_job     public.jobs%rowtype;
  v_customer public.customers%rowtype;
BEGIN
  IF public.current_user_role()::text NOT IN ('security_team', 'admin_compliance', 'warehouse_keeper') THEN
    RAISE EXCEPTION 'Only Security Team, Admin, or Warehouse Keeper can record a gate-out.';
  END IF;

  SELECT * INTO v_removal FROM public.removals WHERE id = p_removal_id FOR UPDATE;
  IF v_removal.id IS NULL THEN
    RAISE EXCEPTION 'Removal not found.';
  END IF;
  IF v_removal.outpass_number IS NULL OR v_removal.status <> 'outpass_issued' THEN
    RAISE EXCEPTION 'A valid outpass is required before gate-out.';
  END IF;
  IF v_removal.status IN ('gate_exited', 'removal_closed') THEN
    RAISE EXCEPTION 'This removal has already exited the gate.';
  END IF;

  IF coalesce(trim(p_vehicle_number), '') = ''
     OR coalesce(trim(p_driver_name), '') = ''
     OR coalesce(trim(p_customs_auth_reference), '') = ''
     OR coalesce(trim(p_gorod_representative_signature), '') = ''
     OR coalesce(trim(p_driver_signature), '') = '' THEN
    RAISE EXCEPTION 'Vehicle, driver, Customs authorisation and signatures are required.';
  END IF;

  IF v_removal.type IN ('re_export', 'warehouse_transfer')
     AND coalesce(trim(p_otl_seal_number), '') = '' THEN
    RAISE EXCEPTION 'An outward OTL seal number is required for this removal type.';
  END IF;

  SELECT * INTO v_job FROM public.jobs WHERE id = v_removal.job_id;
  SELECT * INTO v_customer FROM public.customers WHERE id = v_removal.customer_id;

  INSERT INTO public.gate_outward_register (
    job_id, removal_id, into_bond_boe_reference, customer_name, removal_type,
    cargo_description, package_count_released, outpass_number, vehicle_number,
    driver_name, otl_seal_number, customs_auth_reference,
    gorod_representative_signature, driver_signature, customs_inspector_signature,
    verified_by
  ) VALUES (
    v_removal.job_id, v_removal.id, v_job.boe_number, v_customer.company_name,
    v_removal.type::text, v_job.cargo_description, v_removal.requested_package_count,
    v_removal.outpass_number, trim(p_vehicle_number), trim(p_driver_name),
    nullif(trim(p_otl_seal_number), ''), trim(p_customs_auth_reference),
    trim(p_gorod_representative_signature), trim(p_driver_signature),
    nullif(trim(p_customs_inspector_signature), ''), auth.uid()
  );

  UPDATE public.removals
  SET status = 'gate_exited', updated_at = now()
  WHERE id = p_removal_id;

  UPDATE public.inventory_items
  SET available_package_count = greatest(available_package_count - v_removal.requested_package_count, 0),
      available_weight_kg = greatest(available_weight_kg - v_removal.requested_weight_kg, 0),
      storage_location_status = case
        when available_package_count - v_removal.requested_package_count <= 0 then 'dispatched'
        else storage_location_status
      end,
      updated_at = now()
  WHERE job_id = v_removal.job_id;

  UPDATE public.package_barcodes
  SET status = 'exited', scanned_at = coalesce(scanned_at, now())
  WHERE id IN (
    SELECT id FROM public.package_barcodes
    WHERE job_id = v_removal.job_id AND status = 'in_stock'
    ORDER BY package_index ASC
    LIMIT greatest(1, coalesce(v_removal.requested_package_count, 1))
  );

  PERFORM public.write_audit(
    'removal', p_removal_id, 'GATE_OUT_RECORDED',
    jsonb_build_object(
      'job_id', v_removal.job_id,
      'outpass_number', v_removal.outpass_number,
      'vehicle_number', trim(p_vehicle_number),
      'packages_released', v_removal.requested_package_count
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.assign_inventory_bin(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.gate_out(uuid, text, text, text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ops_record_package_details(uuid, integer, integer, integer, jsonb, text, boolean, text, numeric, boolean, boolean, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ops_mark_payment_completed(uuid, text, numeric, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.scan_outpass_barcode_exit(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.security_visitor_action(text, uuid, text, text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_job_vas(uuid, boolean, boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';

