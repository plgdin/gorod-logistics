-- ==============================================================================
-- GOROD LOGISTICS — PRESERVE ACTOR NAME/ROLE IN AUDIT LOGS AFTER USER DELETION
-- Run AFTER supabase_profile_and_delete.sql in Supabase SQL Editor.
-- Safe to re-run (idempotent).
-- ==============================================================================

-- 1. Snapshot actor name, role, and badge directly on audit_logs
ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS performed_by_name text,
  ADD COLUMN IF NOT EXISTS performed_by_role text,
  ADD COLUMN IF NOT EXISTS performed_by_badge text;

-- 2. Backfill existing audit_logs rows whose profiles still exist
UPDATE public.audit_logs a
SET performed_by_name  = coalesce(a.performed_by_name, p.full_name),
    performed_by_role  = coalesce(a.performed_by_role, p.role::text),
    performed_by_badge = coalesce(a.performed_by_badge, p.badge_number)
FROM public.profiles p
WHERE a.performed_by = p.id
  AND (a.performed_by_name IS NULL OR a.performed_by_role IS NULL);

-- 3. Snapshot actor details automatically inside write_audit()
CREATE OR REPLACE FUNCTION public.write_audit(
  p_entity_type text,
  p_entity_id   uuid,
  p_action      text,
  p_details     jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  v_name  text;
  v_role  text;
  v_badge text;
BEGIN
  IF v_uid IS NOT NULL THEN
    SELECT full_name, role::text, badge_number
    INTO v_name, v_role, v_badge
    FROM public.profiles
    WHERE id = v_uid;
  END IF;

  INSERT INTO public.audit_logs (
    entity_type, entity_id, action, performed_by,
    performed_by_name, performed_by_role, performed_by_badge, details
  )
  VALUES (
    p_entity_type,
    p_entity_id,
    p_action,
    v_uid,
    v_name,
    v_role,
    v_badge,
    coalesce(p_details, '{}'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.write_audit(text, uuid, text, jsonb) FROM public;
REVOKE ALL ON FUNCTION public.write_audit(text, uuid, text, jsonb) FROM anon;

-- 4. Update admin_delete_user_account() to preserve actor name/role on old logs
CREATE OR REPLACE FUNCTION public.admin_delete_user_account(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_target public.profiles%rowtype;
  v_actor  uuid := auth.uid();
BEGIN
  IF coalesce(public.current_user_role()::text, '') <> 'warehouse_keeper' THEN
    RAISE EXCEPTION 'Only the Main Admin (Warehouse Keeper) can delete user accounts.';
  END IF;

  IF p_user_id = v_actor THEN
    RAISE EXCEPTION 'You cannot delete your own account.';
  END IF;

  SELECT * INTO v_target FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  IF v_target.id IS NULL THEN
    RAISE EXCEPTION 'User account not found.';
  END IF;

  PERFORM public.write_audit(
    'profile',
    p_user_id,
    'USER_ACCOUNT_DELETED',
    jsonb_build_object('email', v_target.email, 'full_name', v_target.full_name, 'role', v_target.role)
  );

  -- Preserve who performed each historical action before unlinking performed_by
  UPDATE public.audit_logs
  SET performed_by_name  = coalesce(performed_by_name, v_target.full_name || ' (Deleted)'),
      performed_by_role  = coalesce(performed_by_role, v_target.role::text),
      performed_by_badge = coalesce(performed_by_badge, v_target.badge_number),
      performed_by       = NULL
  WHERE performed_by = p_user_id;

  UPDATE public.space_certificates SET prepared_by = v_actor WHERE prepared_by = p_user_id;
  UPDATE public.space_certificates SET approved_by = NULL WHERE approved_by = p_user_id;
  UPDATE public.goods_received_acknowledgements SET signed_by = v_actor WHERE signed_by = p_user_id;
  UPDATE public.gate_inward_register SET created_by = v_actor WHERE created_by = p_user_id;
  UPDATE public.gate_outward_register SET verified_by = v_actor WHERE verified_by = p_user_id;

  IF to_regclass('public.weighing_measurements') IS NOT NULL THEN
    EXECUTE 'UPDATE public.weighing_measurements SET captured_by = $1 WHERE captured_by = $2' USING v_actor, p_user_id;
  END IF;
  IF to_regclass('public.weighing_exceptions') IS NOT NULL THEN
    EXECUTE 'UPDATE public.weighing_exceptions SET created_by = $1 WHERE created_by = $2' USING v_actor, p_user_id;
    EXECUTE 'UPDATE public.weighing_exceptions SET reviewed_by = NULL WHERE reviewed_by = $1' USING p_user_id;
    EXECUTE 'UPDATE public.weighing_exceptions SET resolved_by = NULL WHERE resolved_by = $1' USING p_user_id;
  END IF;
  IF to_regclass('public.warehouse_scale_config') IS NOT NULL THEN
    EXECUTE 'UPDATE public.warehouse_scale_config SET updated_by = NULL WHERE updated_by = $1' USING p_user_id;
  END IF;

  UPDATE public.jobs SET created_by = NULL WHERE created_by = p_user_id;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'jobs' AND column_name = 'assigned_to') THEN
    EXECUTE 'UPDATE public.jobs SET assigned_to = NULL WHERE assigned_to = $1' USING p_user_id;
    EXECUTE 'UPDATE public.jobs SET accounts_verified_by = NULL WHERE accounts_verified_by = $1' USING p_user_id;
  END IF;
  UPDATE public.inward_receipts SET security_officer_id = NULL WHERE security_officer_id = p_user_id;
  UPDATE public.inward_receipts SET checklist_completed_by = NULL WHERE checklist_completed_by = p_user_id;
  UPDATE public.inward_receipts SET verified_by = NULL WHERE verified_by = p_user_id;
  UPDATE public.inventory_items SET binned_by = NULL WHERE binned_by = p_user_id;
  UPDATE public.removals SET delivery_zone_verified_by = NULL WHERE delivery_zone_verified_by = p_user_id;
  UPDATE public.removals SET ndc_issued_by = NULL WHERE ndc_issued_by = p_user_id;
  UPDATE public.removals SET outpass_issued_by = NULL WHERE outpass_issued_by = p_user_id;
  UPDATE public.handling_activities SET warehouse_keeper_id = NULL WHERE warehouse_keeper_id = p_user_id;
  UPDATE public.monthly_returns SET approved_by = NULL WHERE approved_by = p_user_id;
  UPDATE public.monthly_returns SET filed_by = NULL WHERE filed_by = p_user_id;
  IF to_regclass('public.job_documents') IS NOT NULL THEN
    EXECUTE 'UPDATE public.job_documents SET uploaded_by = NULL WHERE uploaded_by = $1' USING p_user_id;
  END IF;
  IF to_regclass('public.order_expenses') IS NOT NULL THEN
    EXECUTE 'UPDATE public.order_expenses SET created_by = NULL WHERE created_by = $1' USING p_user_id;
  END IF;

  DELETE FROM auth.users WHERE id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_user_account(uuid) FROM public;
REVOKE ALL ON FUNCTION public.admin_delete_user_account(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_user_account(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';

