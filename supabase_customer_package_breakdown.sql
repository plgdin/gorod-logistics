-- ==============================================================================
-- GOROD LOGISTICS — OPTIONAL CUSTOMER PACKAGE BREAKDOWN ON BOE BOOKING
-- Run in Supabase SQL Editor. Safe to re-run (idempotent).
--
-- Stores optional customer-declared boxes, pieces, sacks, and per-box
-- dimensions/weights on jobs.package_breakdown for Operations verification.
-- ==============================================================================

ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS package_breakdown jsonb;

CREATE OR REPLACE FUNCTION public.customer_save_package_breakdown(
  p_job_id    uuid,
  p_breakdown jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.customer_owns_job(p_job_id)
     AND NOT public.is_internal_staff() THEN
    RAISE EXCEPTION 'Not authorized to update package breakdown for this job.';
  END IF;

  UPDATE public.jobs
  SET package_breakdown = p_breakdown,
      updated_at = now()
  WHERE id = p_job_id;
END;
$$;

REVOKE ALL ON FUNCTION public.customer_save_package_breakdown(uuid, jsonb) FROM public;
REVOKE ALL ON FUNCTION public.customer_save_package_breakdown(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.customer_save_package_breakdown(uuid, jsonb) TO authenticated;

