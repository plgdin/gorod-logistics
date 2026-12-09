-- ==============================================================================
-- GOROD LOGISTICS — FIX CUSTOMER BOOKING PROFILE LINKING TRIGGER
-- Run AFTER supabase_security_p0_fixes.sql in Supabase SQL Editor.
-- Safe to re-run (idempotent).
--
-- Fixes:
--   "Only the Warehouse Keeper can change account roles or active status."
--   when a customer submits their first booking in Request Cargo Storage (BOE).
-- ==============================================================================

-- 1. Allow customer_create_booking() to link profiles.customer_id once (when NULL),
--    while keeping role, is_active, and direct REST customer_id edits locked.
CREATE OR REPLACE FUNCTION public.protect_profile_role_active()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (new.role IS DISTINCT FROM old.role
      OR new.is_active IS DISTINCT FROM old.is_active) THEN
    IF auth.uid() IS NOT NULL
       AND coalesce(public.current_user_role()::text, '') <> 'warehouse_keeper' THEN
      RAISE EXCEPTION 'Only the Warehouse Keeper can change account roles or active status.';
    END IF;
  END IF;

  IF (new.customer_id IS DISTINCT FROM old.customer_id) THEN
    IF NOT (
      old.customer_id IS NULL
      AND current_setting('app.linking_customer', true) = '1'
    ) THEN
      IF auth.uid() IS NOT NULL
         AND coalesce(public.current_user_role()::text, '') <> 'warehouse_keeper' THEN
        RAISE EXCEPTION 'Only the Warehouse Keeper can change linked customer records.';
      END IF;
    END IF;
  END IF;

  RETURN new;
END;
$$;

-- 2. Mark internal customer linking inside customer_create_booking()
CREATE OR REPLACE FUNCTION public.customer_create_booking(
  p_customer_name     text,
  p_iec_code          text,
  p_contact_person    text,
  p_contact_email     text,
  p_contact_phone     text,
  p_address_line      text,
  p_city              text,
  p_boe_number        text,
  p_boe_date          date,
  p_cargo_description text,
  p_package_count     integer,
  p_declared_weight   numeric,
  p_inward_eta        timestamptz DEFAULT NULL,
  p_bond_number       text DEFAULT NULL,
  p_port_code         text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile     public.profiles%rowtype;
  v_customer_id uuid;
  v_job_id      uuid;
  v_job_number  text;
  v_email       text;
BEGIN
  SELECT * INTO v_profile FROM public.profiles WHERE id = auth.uid();
  IF v_profile.id IS NULL OR NOT v_profile.is_active THEN
    RAISE EXCEPTION 'Active account required.';
  END IF;

  v_email := coalesce(nullif(trim(p_contact_email), ''), v_profile.email);

  IF v_profile.customer_id IS NOT NULL THEN
    v_customer_id := v_profile.customer_id;
  ELSE
    SELECT id INTO v_customer_id
    FROM public.customers
    WHERE lower(trim(contact_email)) = lower(trim(v_email))
       OR upper(trim(iec_code)) = upper(trim(p_iec_code))
    LIMIT 1;
  END IF;

  IF v_customer_id IS NULL THEN
    INSERT INTO public.customers (
      company_name, iec_code, contact_person, contact_email, contact_phone, address_line, city
    )
    VALUES (
      trim(p_customer_name),
      upper(trim(p_iec_code)),
      coalesce(nullif(trim(p_contact_person), ''), v_profile.full_name),
      v_email,
      coalesce(nullif(trim(p_contact_phone), ''), 'N/A'),
      coalesce(nullif(trim(p_address_line), ''), 'Pending Address'),
      coalesce(nullif(trim(p_city), ''), 'Thiruvananthapuram')
    )
    RETURNING id INTO v_customer_id;
  END IF;

  IF v_profile.customer_id IS NULL THEN
    PERFORM set_config('app.linking_customer', '1', true);
    UPDATE public.profiles SET customer_id = v_customer_id WHERE id = auth.uid();
    PERFORM set_config('app.linking_customer', '', true);
  END IF;

  v_job_number := 'GL-' || to_char(now(), 'YYYY') || '-' ||
    lpad((floor(random() * 90000) + 10000)::text, 5, '0');

  INSERT INTO public.jobs (
    job_number,
    customer_id,
    boe_number,
    boe_date,
    bond_number,
    bond_date,
    port_code,
    origin_type,
    origin_location,
    cargo_description,
    declared_package_count,
    declared_gross_weight,
    inward_eta,
    status,
    created_by
  )
  VALUES (
    v_job_number,
    v_customer_id,
    trim(p_boe_number),
    p_boe_date,
    coalesce(nullif(trim(p_bond_number), ''), 'PENDING'),
    coalesce(p_boe_date, current_date),
    coalesce(nullif(upper(trim(p_port_code)), ''), 'INTRV4'),
    'customs_station',
    'Customs Station',
    trim(p_cargo_description),
    p_package_count,
    p_declared_weight,
    p_inward_eta,
    'enquiry_registered'::public.inward_status,
    auth.uid()
  )
  RETURNING id INTO v_job_id;

  PERFORM public.write_audit(
    'job', v_job_id, 'CUSTOMER_BOOKING_SUBMITTED',
    jsonb_build_object(
      'job_number', v_job_number,
      'boe_number', trim(p_boe_number),
      'customer_email', v_email
    )
  );

  RETURN v_job_id;
END;
$$;

REVOKE ALL ON FUNCTION public.customer_create_booking(text, text, text, text, text, text, text, text, date, text, integer, numeric, timestamptz, text, text) FROM public;
REVOKE ALL ON FUNCTION public.customer_create_booking(text, text, text, text, text, text, text, text, date, text, integer, numeric, timestamptz, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.customer_create_booking(text, text, text, text, text, text, text, text, date, text, integer, numeric, timestamptz, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';

