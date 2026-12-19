-- ==============================================================================
-- GOROD LOGISTICS — SOP MINIMUM BOOKING FIELDS (GL-BWH-SOP-01)
-- Run in Supabase SQL Editor. Safe to re-run (idempotent).
--
-- Adds SOP-required intake fields on public.jobs and RPC
-- customer_save_boe_sop_details() to persist them on customer booking.
-- ==============================================================================

ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS customs_broker text,
  ADD COLUMN IF NOT EXISTS customs_auth_ref text,
  ADD COLUMN IF NOT EXISTS declared_vehicle_number text,
  ADD COLUMN IF NOT EXISTS declared_driver_name text,
  ADD COLUMN IF NOT EXISTS declared_otl_number text,
  ADD COLUMN IF NOT EXISTS special_instructions text;

CREATE OR REPLACE FUNCTION public.customer_save_boe_sop_details(
  p_job_id               uuid,
  p_bond_date            date DEFAULT NULL,
  p_origin_type          text DEFAULT NULL,
  p_origin_location      text DEFAULT NULL,
  p_customs_broker       text DEFAULT NULL,
  p_customs_auth_ref     text DEFAULT NULL,
  p_vehicle_number       text DEFAULT NULL,
  p_driver_name          text DEFAULT NULL,
  p_otl_number           text DEFAULT NULL,
  p_special_instructions text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.customer_owns_job(p_job_id)
     AND NOT public.is_internal_staff() THEN
    RAISE EXCEPTION 'Not authorized to update booking details for this job.';
  END IF;

  UPDATE public.jobs
  SET bond_date               = coalesce(p_bond_date, bond_date),
      origin_type             = coalesce(nullif(trim(p_origin_type), ''), origin_type),
      origin_location         = coalesce(nullif(trim(p_origin_location), ''), origin_location),
      customs_broker          = nullif(trim(p_customs_broker), ''),
      customs_auth_ref        = nullif(trim(p_customs_auth_ref), ''),
      declared_vehicle_number = nullif(upper(trim(p_vehicle_number)), ''),
      declared_driver_name    = nullif(trim(p_driver_name), ''),
      declared_otl_number     = nullif(upper(trim(p_otl_number)), ''),
      special_instructions    = nullif(trim(p_special_instructions), ''),
      updated_at              = now()
  WHERE id = p_job_id;
END;
$$;

REVOKE ALL ON FUNCTION public.customer_save_boe_sop_details(uuid, date, text, text, text, text, text, text, text, text) FROM public;
REVOKE ALL ON FUNCTION public.customer_save_boe_sop_details(uuid, date, text, text, text, text, text, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.customer_save_boe_sop_details(uuid, date, text, text, text, text, text, text, text, text) TO authenticated;

