-- ==============================================================================
-- GOROD LOGISTICS — CONTROLLED STEP REVERT FOR ADMIN / WAREHOUSE KEEPER
-- Run in the Supabase SQL Editor after supabase_production_hardening.sql
-- and supabase_weighing_integration.sql.
--
-- Adds:
--   public.revert_job_step(p_job_id uuid, p_target_step text, p_reason text)
--
-- Security & Audit:
--   - Restricted to admin_compliance and warehouse_keeper roles.
--   - Requires a non-empty written reason (minimum 5 characters).
--   - Refuses to revert consignments that have already exited the gate.
--   - Preserves immutable weighing_measurements rows and logs STEP_REVERTED
--     permanently to public.audit_logs via public.write_audit().
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.revert_job_step(
  p_job_id      uuid,
  p_target_step text,
  p_reason      text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role        text := public.current_user_role()::text;
  v_reason      text := btrim(coalesce(p_reason, ''));
  v_step        text := lower(btrim(coalesce(p_target_step, '')));
  v_job         public.jobs%rowtype;
  v_removal     public.removals%rowtype;
  v_receipt     public.inward_receipts%rowtype;
  v_has_gate_in boolean := false;
  v_has_bin     boolean := false;
  v_has_gra     boolean := false;
  v_has_removal boolean := false;
  v_wm_count    integer := 0;
  v_prev_state  jsonb := '{}'::jsonb;
  v_next_status public.inward_status;
BEGIN
  IF v_role IS NULL OR v_role NOT IN ('admin_compliance', 'warehouse_keeper') THEN
    RAISE EXCEPTION 'Only Admin Team or Warehouse Keeper can revert a workflow step.';
  END IF;

  IF char_length(v_reason) < 5 THEN
    RAISE EXCEPTION 'Please provide a clear written reason (at least 5 characters) for reverting this step.';
  END IF;

  IF v_step NOT IN ('outpass', 'ndc', 'delivery_weigh', 'removal', 'gra', 'bin', 'inward_weigh', 'gate_in', 'eta', 'space_cert') THEN
    RAISE EXCEPTION 'Unsupported revert target step: %', p_target_step;
  END IF;

  SELECT * INTO v_job FROM public.jobs WHERE id = p_job_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Consignment job not found.';
  END IF;

  -- Locate latest active (non-exited) removal if any
  SELECT * INTO v_removal
  FROM public.removals
  WHERE job_id = p_job_id
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF FOUND AND v_removal.status IN ('gate_exited', 'removal_closed') THEN
    RAISE EXCEPTION 'Cannot revert a consignment that has already exited the gate.';
  END IF;

  v_has_removal := FOUND;

  SELECT EXISTS (SELECT 1 FROM public.goods_received_acknowledgements WHERE job_id = p_job_id)
    INTO v_has_gra;
  SELECT EXISTS (SELECT 1 FROM public.inventory_items WHERE job_id = p_job_id)
    INTO v_has_bin;
  SELECT EXISTS (SELECT 1 FROM public.gate_inward_register WHERE job_id = p_job_id)
    INTO v_has_gate_in;

  -- 1. Revert Outpass issuance
  IF v_step = 'outpass' THEN
    IF NOT v_has_removal OR v_removal.outpass_number IS NULL THEN
      RAISE EXCEPTION 'No issued Outpass found to revert on this consignment.';
    END IF;

    v_prev_state := jsonb_build_object(
      'removal_id', v_removal.id,
      'outpass_number', v_removal.outpass_number,
      'previous_status', v_removal.status::text
    );

    UPDATE public.removals
    SET outpass_number    = NULL,
        outpass_issued_by = NULL,
        outpass_issued_at = NULL,
        status            = CASE
                              WHEN ndc_number IS NOT NULL THEN 'ndc_cleared'::public.removal_status
                              WHEN delivery_zone_verified_at IS NOT NULL THEN 'delivery_zone_verified'::public.removal_status
                              ELSE 'request_submitted'::public.removal_status
                            END,
        updated_at        = now()
    WHERE id = v_removal.id;

  -- 2. Revert Accounts NDC
  ELSIF v_step = 'ndc' THEN
    IF NOT v_has_removal OR v_removal.ndc_number IS NULL THEN
      RAISE EXCEPTION 'No issued NDC found to revert on this consignment.';
    END IF;
    IF v_removal.outpass_number IS NOT NULL THEN
      RAISE EXCEPTION 'Revert the Outpass Gate Pass first before reverting the NDC.';
    END IF;

    v_prev_state := jsonb_build_object(
      'removal_id', v_removal.id,
      'ndc_number', v_removal.ndc_number,
      'invoice_number', v_removal.invoice_number,
      'invoice_amount', v_removal.invoice_amount,
      'previous_status', v_removal.status::text
    );

    UPDATE public.removals
    SET payment_cleared = false,
        ndc_number      = NULL,
        ndc_issued_by   = NULL,
        ndc_issued_at   = NULL,
        invoice_number  = NULL,
        invoice_amount  = NULL,
        status          = CASE
                            WHEN delivery_zone_verified_at IS NOT NULL THEN 'delivery_zone_verified'::public.removal_status
                            ELSE 'request_submitted'::public.removal_status
                          END,
        updated_at      = now()
    WHERE id = v_removal.id;

  -- 3. Revert Delivery-Zone Weighing
  ELSIF v_step = 'delivery_weigh' THEN
    IF NOT v_has_removal OR v_removal.delivery_zone_verified_at IS NULL THEN
      RAISE EXCEPTION 'No delivery-zone weighment found to revert on this consignment.';
    END IF;
    IF v_removal.outpass_number IS NOT NULL THEN
      RAISE EXCEPTION 'Revert the Outpass Gate Pass first before reverting delivery weighing.';
    END IF;

    v_prev_state := jsonb_build_object(
      'removal_id', v_removal.id,
      'picked_package_count', v_removal.picked_package_count,
      'picked_actual_weight_kg', v_removal.picked_actual_weight_kg,
      'delivery_zone_verified_at', v_removal.delivery_zone_verified_at
    );

    UPDATE public.removals
    SET picked_package_count      = NULL,
        picked_actual_weight_kg   = NULL,
        delivery_zone_verified_by = NULL,
        delivery_zone_verified_at = NULL,
        status                    = CASE
                                      WHEN ndc_number IS NOT NULL THEN 'ndc_cleared'::public.removal_status
                                      ELSE 'request_submitted'::public.removal_status
                                    END,
        updated_at                = now()
    WHERE id = v_removal.id;

  -- 4. Revert Removal Request
  ELSIF v_step = 'removal' THEN
    IF NOT v_has_removal THEN
      RAISE EXCEPTION 'No active removal request found to revert.';
    END IF;
    IF v_removal.outpass_number IS NOT NULL THEN
      RAISE EXCEPTION 'Revert the Outpass Gate Pass first.';
    END IF;
    IF v_removal.ndc_number IS NOT NULL THEN
      RAISE EXCEPTION 'Revert the NDC first before reverting the removal request.';
    END IF;

    IF to_regclass('public.weighing_measurements') IS NOT NULL THEN
      SELECT count(*) INTO v_wm_count
      FROM public.weighing_measurements
      WHERE removal_id = v_removal.id;
      IF v_wm_count > 0 THEN
        RAISE EXCEPTION 'Cannot delete this removal request because % immutable weighing measurement(s) are linked to it. Revert the delivery weighment status instead or contact system admin.', v_wm_count;
      END IF;
    END IF;

    v_prev_state := jsonb_build_object(
      'removal_id', v_removal.id,
      'removal_number', v_removal.removal_number,
      'type', v_removal.type::text,
      'requested_package_count', v_removal.requested_package_count,
      'requested_weight_kg', v_removal.requested_weight_kg
    );

    DELETE FROM public.removals WHERE id = v_removal.id;

    v_next_status := CASE
      WHEN v_has_gra THEN 'gra_issued'::public.inward_status
      WHEN v_has_bin THEN 'binned_and_barcoded'::public.inward_status
      ELSE 'unloaded_and_weighed'::public.inward_status
    END;
    UPDATE public.jobs SET status = v_next_status, updated_at = now() WHERE id = p_job_id;

  -- 5. Revert GRA Issuance
  ELSIF v_step = 'gra' THEN
    IF NOT v_has_gra THEN
      RAISE EXCEPTION 'No GRA found to revert on this consignment.';
    END IF;
    IF v_has_removal THEN
      RAISE EXCEPTION 'Revert the active removal request first before reverting the GRA.';
    END IF;

    SELECT jsonb_build_object(
      'gra_numbers', coalesce(jsonb_agg(gra_number), '[]'::jsonb)
    ) INTO v_prev_state
    FROM public.goods_received_acknowledgements
    WHERE job_id = p_job_id;

    DELETE FROM public.goods_received_acknowledgements WHERE job_id = p_job_id;

    v_next_status := CASE
      WHEN v_has_bin THEN 'binned_and_barcoded'::public.inward_status
      ELSE 'unloaded_and_weighed'::public.inward_status
    END;
    UPDATE public.jobs SET status = v_next_status, updated_at = now() WHERE id = p_job_id;

  -- 6. Revert Storage Bin & Barcode Assignment
  ELSIF v_step = 'bin' THEN
    IF NOT v_has_bin THEN
      RAISE EXCEPTION 'No storage bin assignment found to revert on this consignment.';
    END IF;
    IF v_has_gra THEN
      RAISE EXCEPTION 'Revert the GRA first before reverting the bin assignment.';
    END IF;
    IF v_has_removal THEN
      RAISE EXCEPTION 'Revert the active removal request first before reverting the bin assignment.';
    END IF;

    SELECT jsonb_build_object(
      'barcodes', coalesce(jsonb_agg(barcode_label), '[]'::jsonb)
    ) INTO v_prev_state
    FROM public.inventory_items
    WHERE job_id = p_job_id;

    DELETE FROM public.inventory_items WHERE job_id = p_job_id;

    UPDATE public.jobs
    SET status = 'unloaded_and_weighed'::public.inward_status,
        updated_at = now()
    WHERE id = p_job_id;

  -- 7. Revert Inward Weighment (preserves immutable weighing_measurements ledger rows)
  ELSIF v_step = 'inward_weigh' THEN
    IF v_has_gra THEN
      RAISE EXCEPTION 'Revert the GRA first before reverting inward weighment.';
    END IF;
    IF v_has_bin THEN
      RAISE EXCEPTION 'Revert the bin assignment first before reverting inward weighment.';
    END IF;
    IF v_has_removal THEN
      RAISE EXCEPTION 'Revert the active removal request first before reverting inward weighment.';
    END IF;

    SELECT * INTO v_receipt
    FROM public.inward_receipts
    WHERE job_id = p_job_id
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND OR v_receipt.actual_gross_weight IS NULL THEN
      RAISE EXCEPTION 'No recorded inward weighment found to revert.';
    END IF;

    v_prev_state := jsonb_build_object(
      'receipt_id', v_receipt.id,
      'actual_package_count', v_receipt.actual_package_count,
      'actual_gross_weight', v_receipt.actual_gross_weight,
      'weight_variance', v_receipt.weight_variance,
      'weight_escalation_triggered', v_receipt.weight_escalation_triggered
    );

    UPDATE public.inward_receipts
    SET actual_package_count       = NULL,
        actual_gross_weight        = NULL,
        weight_variance            = NULL,
        weight_escalation_triggered = false,
        weight_escalation_reason   = NULL,
        weight_escalation_resolved = false,
        verified_by                = NULL,
        updated_at                 = now()
    WHERE id = v_receipt.id;

    v_next_status := CASE
      WHEN v_has_gate_in THEN 'vehicle_arrived'::public.inward_status
      ELSE 'enquiry_registered'::public.inward_status
    END;
    UPDATE public.jobs SET status = v_next_status, updated_at = now() WHERE id = p_job_id;

  -- 8. Revert Inward Gate-In
  ELSIF v_step = 'gate_in' THEN
    IF NOT v_has_gate_in THEN
      RAISE EXCEPTION 'No inward gate-in record found to revert.';
    END IF;
    IF v_has_removal OR v_has_gra OR v_has_bin THEN
      RAISE EXCEPTION 'Revert downstream steps (removal, GRA, bin, inward weighment) first before reverting gate-in.';
    END IF;

    SELECT * INTO v_receipt
    FROM public.inward_receipts
    WHERE job_id = p_job_id
    ORDER BY created_at DESC
    LIMIT 1;
    IF FOUND AND v_receipt.actual_gross_weight IS NOT NULL THEN
      RAISE EXCEPTION 'Revert Inward Weighment first before reverting gate-in.';
    END IF;

    SELECT jsonb_build_object(
      'gate_entries', coalesce(jsonb_agg(vehicle_number), '[]'::jsonb)
    ) INTO v_prev_state
    FROM public.gate_inward_register
    WHERE job_id = p_job_id;

    DELETE FROM public.gate_inward_register WHERE job_id = p_job_id;

    v_next_status := CASE
      WHEN v_receipt.eta IS NOT NULL THEN 'eta_notified'::public.inward_status
      WHEN EXISTS (SELECT 1 FROM public.space_certificates WHERE job_id = p_job_id AND status IN ('approved', 'issued'))
        THEN 'space_cert_issued'::public.inward_status
      ELSE 'enquiry_registered'::public.inward_status
    END;
    UPDATE public.jobs SET status = v_next_status, updated_at = now() WHERE id = p_job_id;

  -- 9. Revert Inward ETA
  ELSIF v_step = 'eta' THEN
    IF v_has_removal OR v_has_gra OR v_has_bin OR v_has_gate_in THEN
      RAISE EXCEPTION 'Revert Gate-In / downstream steps first before reverting Inward ETA.';
    END IF;

    SELECT * INTO v_receipt
    FROM public.inward_receipts
    WHERE job_id = p_job_id
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND OR v_receipt.eta IS NULL THEN
      RAISE EXCEPTION 'No inward ETA found to revert.';
    END IF;
    IF v_receipt.actual_gross_weight IS NOT NULL THEN
      RAISE EXCEPTION 'Revert Inward Weighment first before reverting Inward ETA.';
    END IF;

    v_prev_state := jsonb_build_object(
      'receipt_id', v_receipt.id,
      'previous_eta', v_receipt.eta
    );

    UPDATE public.inward_receipts
    SET eta = NULL,
        updated_at = now()
    WHERE id = v_receipt.id;

    v_next_status := CASE
      WHEN EXISTS (SELECT 1 FROM public.space_certificates WHERE job_id = p_job_id AND status IN ('approved', 'issued'))
        THEN 'space_cert_issued'::public.inward_status
      ELSE 'enquiry_registered'::public.inward_status
    END;
    UPDATE public.jobs SET status = v_next_status, updated_at = now() WHERE id = p_job_id;

  -- 10. Revert Space Certificate (reset to draft)
  ELSIF v_step = 'space_cert' THEN
    IF v_has_removal OR v_has_gra OR v_has_bin OR v_has_gate_in THEN
      RAISE EXCEPTION 'Revert Gate-In / downstream steps first before reverting Space Certificate.';
    END IF;

    SELECT * INTO v_receipt
    FROM public.inward_receipts
    WHERE job_id = p_job_id
    ORDER BY created_at DESC
    LIMIT 1;
    IF FOUND AND v_receipt.actual_gross_weight IS NOT NULL THEN
      RAISE EXCEPTION 'Revert Inward Weighment first before reverting Space Certificate.';
    END IF;
    IF FOUND AND v_receipt.eta IS NOT NULL THEN
      RAISE EXCEPTION 'Revert Inward ETA first before reverting Space Certificate.';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.space_certificates
      WHERE job_id = p_job_id AND status IN ('approved', 'issued')
    ) THEN
      RAISE EXCEPTION 'No issued or approved Space Certificate found to revert.';
    END IF;

    SELECT jsonb_build_object(
      'certificate_numbers', coalesce(jsonb_agg(certificate_number), '[]'::jsonb),
      'previous_statuses', coalesce(jsonb_agg(status), '[]'::jsonb)
    ) INTO v_prev_state
    FROM public.space_certificates
    WHERE job_id = p_job_id AND status IN ('approved', 'issued');

    UPDATE public.space_certificates
    SET status      = 'draft',
        approved_by = NULL,
        approved_at = NULL
    WHERE job_id = p_job_id
      AND status IN ('approved', 'issued');

    UPDATE public.jobs
    SET status = 'enquiry_registered'::public.inward_status,
        updated_at = now()
    WHERE id = p_job_id;
  END IF;

  PERFORM public.write_audit(
    'job',
    p_job_id,
    'STEP_REVERTED',
    jsonb_build_object(
      'reverted_step', v_step,
      'reason', v_reason,
      'job_number', v_job.job_number,
      'boe_number', v_job.boe_number,
      'previous_state', v_prev_state
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'job_id', p_job_id,
    'reverted_step', v_step,
    'reason', v_reason
  );
END;
$$;

REVOKE ALL ON FUNCTION public.revert_job_step(uuid, text, text) FROM public;
REVOKE ALL ON FUNCTION public.revert_job_step(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.revert_job_step(uuid, text, text) TO authenticated;
