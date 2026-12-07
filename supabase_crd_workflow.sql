-- ==============================================================================
-- GOROD LOGISTICS — CRD WORKFLOW UPGRADE
-- Run AFTER supabase_customer_portal.sql in Supabase SQL Editor.
-- Safe to re-run (idempotent).
--
-- Implements:
--   1. Auto Space Survey & Space Certificate generation on inward job creation.
--   2. Centralised Assignment Queue (manual & auto-assign to Ops personnel).
--   3. Unified job_documents table (receipts, labels, union bills, 4-view cargo
--      photos, seal photo, vehicle photo, seal discrepancy report).
--   4. Automated order_expenses table + Accounts Team verification workflow.
--   5. Extended dashboard_jobs view with assignment, expense total & verification.
-- ==============================================================================

-- 1. Extend public.jobs with ETA, assignment & Accounts verification
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS inward_eta timestamptz,
  ADD COLUMN IF NOT EXISTS assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_at timestamptz,
  ADD COLUMN IF NOT EXISTS accounts_verification_status text NOT NULL DEFAULT 'pending'
    CHECK (accounts_verification_status IN ('pending', 'verified', 'discrepancy')),
  ADD COLUMN IF NOT EXISTS accounts_verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS accounts_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS accounts_verification_notes text;

CREATE INDEX IF NOT EXISTS idx_jobs_assigned_to ON public.jobs(assigned_to);

-- 2. Auto-generate Space Survey / Space Certificate whenever a job is created
CREATE OR REPLACE FUNCTION public.auto_generate_space_survey()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cert_no text;
  v_sqm     numeric(8,2);
  v_actor   uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM public.space_certificates WHERE job_id = new.id) THEN
    RETURN new;
  END IF;

  v_actor := coalesce(new.created_by, auth.uid());
  IF v_actor IS NULL THEN
    SELECT id INTO v_actor FROM public.profiles WHERE is_active = true LIMIT 1;
  END IF;

  v_sqm := greatest(10.00, round((coalesce(new.declared_gross_weight, 1000) / 250.0)::numeric, 2));
  v_cert_no := 'SC-' || to_char(now(), 'YYYY') || '-' ||
    lpad((floor(random() * 90000) + 10000)::text, 5, '0');

  INSERT INTO public.space_certificates (
    certificate_number,
    job_id,
    space_allocated_sqm,
    valid_until,
    prepared_by,
    status
  )
  VALUES (
    v_cert_no,
    new.id,
    v_sqm,
    (current_date + interval '30 days')::date,
    v_actor,
    'draft'
  );

  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_space_survey ON public.jobs;
CREATE TRIGGER trg_auto_space_survey
  AFTER INSERT ON public.jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_generate_space_survey();

-- Backfill any existing jobs missing a space survey/certificate
INSERT INTO public.space_certificates (
  certificate_number, job_id, space_allocated_sqm, valid_until, prepared_by, status
)
SELECT
  'SC-AUTO-' || upper(substr(replace(j.id::text, '-', ''), 1, 12)),
  j.id,
  greatest(10.00, round((coalesce(j.declared_gross_weight, 1000) / 250.0)::numeric, 2)),
  (current_date + interval '30 days')::date,
  coalesce(j.created_by, (SELECT id FROM public.profiles WHERE is_active = true LIMIT 1)),
  'draft'
FROM public.jobs j
WHERE NOT EXISTS (SELECT 1 FROM public.space_certificates sc WHERE sc.job_id = j.id)
ON CONFLICT (certificate_number) DO NOTHING;

-- 3. Unified Job Documents (Receipts, Labels, Union Bills, Mandatory Photos, Exception Reports)
CREATE TABLE IF NOT EXISTS public.job_documents (
  id             uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id         uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  operation_type text NOT NULL CHECK (operation_type IN ('intake', 'unloading', 'loading', 'handling', 'accounts')),
  doc_category   text NOT NULL CHECK (doc_category IN (
    'boe_pdf',
    'space_survey',
    'receipt',
    'label',
    'union_bill',
    'cargo_photo_front',
    'cargo_photo_rear',
    'cargo_photo_left',
    'cargo_photo_right',
    'cargo_photo_extra',
    'seal_photo',
    'vehicle_photo',
    'seal_exception',
    'other'
  )),
  file_path      text NOT NULL,
  file_name      text NOT NULL,
  notes          text,
  uploaded_by    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_job_documents_job_id ON public.job_documents(job_id);
ALTER TABLE public.job_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can view job documents" ON public.job_documents;
CREATE POLICY "Authenticated can view job documents"
  ON public.job_documents FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated can insert job documents" ON public.job_documents;
CREATE POLICY "Authenticated can insert job documents"
  ON public.job_documents FOR INSERT TO authenticated WITH CHECK (true);

-- 4. Automated Order Expenses (Unloading, Loading, Union Labour, Other)
CREATE TABLE IF NOT EXISTS public.order_expenses (
  id             uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id         uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  operation_type text NOT NULL CHECK (operation_type IN ('unloading', 'loading', 'storage', 'other')),
  category       text NOT NULL CHECK (category IN ('unloading_charges', 'loading_charges', 'union_labour', 'other_charges')),
  description    text NOT NULL,
  amount         numeric(12, 2) NOT NULL CHECK (amount >= 0),
  document_id    uuid REFERENCES public.job_documents(id) ON DELETE SET NULL,
  created_by     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_expenses_job_id ON public.order_expenses(job_id);
ALTER TABLE public.order_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can view order expenses" ON public.order_expenses;
CREATE POLICY "Authenticated can view order expenses"
  ON public.order_expenses FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Staff can manage order expenses" ON public.order_expenses;
CREATE POLICY "Staff can manage order expenses"
  ON public.order_expenses FOR ALL TO authenticated USING (true);

-- 5. Manual & Auto Assignment RPC (Admin / Warehouse Keeper -> Ops personnel)
CREATE OR REPLACE FUNCTION public.assign_job_operator(
  p_job_id      uuid,
  p_operator_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_chosen uuid;
BEGIN
  IF public.current_user_role()::text NOT IN ('warehouse_keeper', 'admin_compliance') THEN
    raise exception 'Only Admin Compliance or Warehouse Keeper can assign orders.';
  END IF;

  IF p_operator_id IS NOT NULL THEN
    SELECT id INTO v_chosen
    FROM public.profiles
    WHERE id = p_operator_id AND is_active = true;
    IF v_chosen IS NULL THEN
      raise exception 'Selected personnel account is not active.';
    END IF;
  ELSE
    -- Auto-assign to active warehouse_manager with fewest open assigned jobs
    SELECT p.id INTO v_chosen
    FROM public.profiles p
    LEFT JOIN public.jobs j
      ON j.assigned_to = p.id AND j.is_active = true
    WHERE p.role = 'warehouse_manager'::public.user_role
      AND p.is_active = true
    GROUP BY p.id
    ORDER BY count(j.id) ASC, p.created_at ASC
    LIMIT 1;

    IF v_chosen IS NULL THEN
      raise exception 'No active Operations (Warehouse Manager) personnel available for auto-assignment.';
    END IF;
  END IF;

  UPDATE public.jobs
  SET assigned_to = v_chosen,
      assigned_at = now(),
      updated_at = now()
  WHERE id = p_job_id;

  PERFORM public.write_audit(
    'job', p_job_id,
    CASE WHEN p_operator_id IS NULL THEN 'JOB_AUTO_ASSIGNED' ELSE 'JOB_ASSIGNED' END,
    jsonb_build_object('assigned_to', v_chosen)
  );

  RETURN v_chosen;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_job_operator(uuid, uuid) FROM public;
REVOKE ALL ON FUNCTION public.assign_job_operator(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.assign_job_operator(uuid, uuid) TO authenticated;

-- 6. Accounts Team Verification RPC
CREATE OR REPLACE FUNCTION public.verify_order_expenses(
  p_job_id uuid,
  p_status text,
  p_notes  text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.current_user_role()::text NOT IN ('accounts_team', 'warehouse_keeper') THEN
    raise exception 'Only Accounts Team or Warehouse Keeper can verify order expenses.';
  END IF;

  IF p_status NOT IN ('pending', 'verified', 'discrepancy') THEN
    raise exception 'Invalid verification status.';
  END IF;

  UPDATE public.jobs
  SET accounts_verification_status = p_status,
      accounts_verified_by = auth.uid(),
      accounts_verified_at = now(),
      accounts_verification_notes = nullif(trim(p_notes), ''),
      updated_at = now()
  WHERE id = p_job_id;

  PERFORM public.write_audit(
    'job', p_job_id, 'ACCOUNTS_EXPENSES_VERIFIED',
    jsonb_build_object('status', p_status, 'notes', p_notes)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_order_expenses(uuid, text, text) FROM public;
REVOKE ALL ON FUNCTION public.verify_order_expenses(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.verify_order_expenses(uuid, text, text) TO authenticated;

-- 7. Extended dashboard_jobs view (appends assignment, expense total & verification)
CREATE OR REPLACE VIEW public.dashboard_jobs
WITH (security_invoker = true)
AS
SELECT
  j.id,
  j.job_number,
  j.customer_id,
  c.company_name                                    AS customer_name,
  j.boe_number,
  j.boe_date,
  j.bond_number,
  j.cargo_description,
  j.declared_package_count                          AS packages,
  j.declared_gross_weight                           AS declared_weight_kg,
  j.status::text                                    AS job_status,
  ir.actual_gross_weight                            AS actual_weight_kg,
  ir.weight_variance                                AS weight_variance_kg,
  coalesce(ir.weight_escalation_triggered, false)   AS escalation_triggered,
  (r.ndc_number IS NOT NULL)                        AS ndc_cleared,
  r.outpass_number,
  r.status::text                                    AS removal_status,
  inv.bin_code                                      AS assigned_bin,
  j.created_at,
  ir.id                                             AS receipt_id,
  ir.actual_package_count,
  ir.vehicle_registration,
  ir.driver_name,
  ir.otl_number,
  ir.cargo_condition_notes,
  ir.weight_escalation_customs_email_sent,
  ir.weight_escalation_resolved,
  ir.weight_escalation_customs_ref,
  ir.weight_escalation_resolution_ref,
  r.id                                              AS removal_id,
  r.removal_number,
  r.type::text                                      AS removal_type,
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
  (SELECT count(*)::integer FROM public.weighing_measurements wm WHERE wm.job_id = j.id) AS measurement_count,
  (SELECT we.status::text FROM public.weighing_exceptions we WHERE we.job_id = j.id ORDER BY we.created_at DESC LIMIT 1) AS active_exception_status,
  sc.id                                             AS space_certificate_id,
  sc.certificate_number                             AS space_certificate_number,
  sc.status                                         AS space_certificate_status,
  sc.space_allocated_sqm,
  coalesce(ir.eta, j.inward_eta)                    AS inward_eta,
  gir.id                                            AS inward_gate_id,
  gra.id                                            AS gra_id,
  gra.gra_number,
  inv.available_package_count,
  inv.available_weight_kg,
  (SELECT count(*)::integer FROM public.handling_activities ha WHERE ha.job_id = j.id) AS handling_count,
  (SELECT count(*)::integer FROM public.removals r2 WHERE r2.job_id = j.id AND r2.status NOT IN ('gate_exited', 'removal_closed')) AS open_removal_count,
  j.assigned_to,
  op.full_name                                      AS assigned_to_name,
  j.accounts_verification_status,
  j.accounts_verified_at,
  coalesce((SELECT sum(oe.amount) FROM public.order_expenses oe WHERE oe.job_id = j.id), 0)::numeric(12,2) AS total_order_expense,
  (SELECT count(*)::integer FROM public.job_documents jd WHERE jd.job_id = j.id) AS document_count
FROM public.jobs j
JOIN public.customers c ON c.id = j.customer_id
LEFT JOIN public.profiles op ON op.id = j.assigned_to
LEFT JOIN LATERAL (
  SELECT * FROM public.inward_receipts ir
  WHERE ir.job_id = j.id
  ORDER BY ir.created_at DESC LIMIT 1
) ir ON true
LEFT JOIN LATERAL (
  SELECT * FROM public.removals r
  WHERE r.job_id = j.id
  ORDER BY r.created_at DESC LIMIT 1
) r ON true
LEFT JOIN LATERAL (
  SELECT ii.available_package_count, ii.available_weight_kg, b.bin_code
  FROM public.inventory_items ii
  LEFT JOIN public.warehouse_bins b ON b.id = ii.bin_id
  WHERE ii.job_id = j.id
  ORDER BY ii.created_at DESC
  LIMIT 1
) inv ON true
LEFT JOIN LATERAL (
  SELECT * FROM public.space_certificates sc
  WHERE sc.job_id = j.id
  ORDER BY sc.created_at DESC LIMIT 1
) sc ON true
LEFT JOIN LATERAL (
  SELECT * FROM public.gate_inward_register gir
  WHERE gir.job_id = j.id
  ORDER BY gir.created_at DESC LIMIT 1
) gir ON true
LEFT JOIN LATERAL (
  SELECT * FROM public.goods_received_acknowledgements gra
  WHERE gra.job_id = j.id
  ORDER BY gra.created_at DESC LIMIT 1
) gra ON true;

