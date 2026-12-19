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

-- Backfill master_ref on existing jobs
DO $$
DECLARE
  r RECORD;
  v_ref text;
BEGIN
  FOR r IN SELECT id, customer_id FROM public.jobs WHERE master_ref IS NULL LOOP
    v_ref := public.build_master_ref(r.customer_id);
    UPDATE public.jobs SET master_ref = v_ref, job_number = v_ref WHERE id = r.id;
  END LOOP;
END;
$$;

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
BEGIN
  IF public.current_user_role()::text NOT IN ('warehouse_keeper', 'admin_compliance') THEN
    RAISE EXCEPTION 'Only Admin or Warehouse Keeper can approve and generate Space Certificates.';
  END IF;

  SELECT * INTO v_job FROM public.jobs WHERE id = p_job_id FOR UPDATE;
  IF v_job.id IS NULL THEN
    RAISE EXCEPTION 'Job not found.';
  END IF;

  v_ref := coalesce(v_job.master_ref, v_job.job_number);

  INSERT INTO public.space_certificates (
    job_id, certificate_number, allocated_area_sqm, status, prepared_by, approved_by, approved_at
  )
  VALUES (
    p_job_id, v_ref, coalesce(p_allocated_sqm, 40), 'issued', auth.uid(), auth.uid(), now()
  )
  ON CONFLICT (job_id) DO UPDATE
    SET certificate_number = EXCLUDED.certificate_number,
        allocated_area_sqm = coalesce(EXCLUDED.allocated_area_sqm, public.space_certificates.allocated_area_sqm),
        status = 'issued',
        approved_by = auth.uid(),
        approved_at = now();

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
  p_bin_location text DEFAULT 'A-01-01'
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
BEGIN
  IF public.current_user_role()::text NOT IN ('warehouse_manager', 'warehouse_keeper') THEN
    RAISE EXCEPTION 'Only Operations or Warehouse Keeper can record package details.';
  END IF;

  SELECT * INTO v_job FROM public.jobs WHERE id = p_job_id FOR UPDATE;
  IF v_job.id IS NULL THEN
    RAISE EXCEPTION 'Job not found.';
  END IF;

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
      coalesce(nullif(trim(p_bin_location), ''), 'A-01-01')
    );
  END LOOP;

  -- Consolidate union labour into a single unified order_expenses entry
  IF to_regclass('public.order_expenses') IS NOT NULL THEN
    DELETE FROM public.order_expenses WHERE job_id = p_job_id AND category = 'union_labour';
    IF coalesce(p_union_labour_charge, 0) > 0 THEN
      INSERT INTO public.order_expenses (job_id, category, description, amount, created_by)
      VALUES (p_job_id, 'union_labour', 'Consolidated Union Labour Charge', p_union_labour_charge, auth.uid());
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
  IF public.current_user_role()::text NOT IN ('warehouse_manager', 'warehouse_keeper', 'accounts_team') THEN
    RAISE EXCEPTION 'Only Operations or Accounts can mark payment completed.';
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

-- 7d. Security scan outpass barcode to verify & log exit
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
BEGIN
  IF public.current_user_role()::text NOT IN ('security_team', 'warehouse_keeper') THEN
    RAISE EXCEPTION 'Only Security Team or Warehouse Keeper can scan outpass exit.';
  END IF;

  SELECT * INTO v_rem
  FROM public.removals
  WHERE outpass_barcode = trim(p_barcode)
     OR outpass_number = trim(p_barcode)
     OR removal_number = trim(p_barcode)
  ORDER BY created_at DESC LIMIT 1;

  IF v_rem.id IS NULL THEN
    RAISE EXCEPTION 'Outpass barcode "%" not found.', p_barcode;
  END IF;

  IF v_rem.outpass_number IS NULL THEN
    RAISE EXCEPTION 'Outpass has not been issued yet.';
  END IF;

  SELECT * INTO v_job FROM public.jobs WHERE id = v_rem.job_id;

  UPDATE public.removals
  SET status = 'gate_exited',
      updated_at = now()
  WHERE id = v_rem.id;

  UPDATE public.package_barcodes
  SET status = 'exited', scanned_at = now()
  WHERE job_id = v_rem.job_id;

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

GRANT EXECUTE ON FUNCTION public.approve_and_generate_space_certificate(uuid, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ops_record_package_details(uuid, integer, integer, integer, jsonb, text, boolean, text, numeric, boolean, boolean, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ops_mark_payment_completed(uuid, text, numeric, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.scan_outpass_barcode_exit(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.security_visitor_action(text, uuid, text, text, text, text, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';

