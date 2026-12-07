-- ==============================================================================
-- GOROD LOGISTICS — CUSTOMER PORTAL & DEFAULT CUSTOMER REGISTRATION
-- Run AFTER supabase_sop_complete.sql in the Supabase SQL Editor.
--
-- Safe to re-run (idempotent).
-- ==============================================================================

-- 1. Add 'customer' role to enum
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'customer';

-- 2. Link profiles -> customers (optional explicit link; also falls back to email)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_customer_id ON public.profiles(customer_id);

-- 3. Self-registered users start as active 'customer' (Warehouse Keeper can reassign later)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin_provisioned boolean;
  v_role public.user_role;
BEGIN
  v_is_admin_provisioned := coalesce(new.raw_app_meta_data->>'provisioned_by', '') = 'admin';

  v_role := CASE
    WHEN v_is_admin_provisioned AND new.raw_user_meta_data->>'role' IN (
      'warehouse_keeper', 'admin_compliance', 'warehouse_manager',
      'security_team', 'accounts_team', 'customs_bond_officer', 'customer'
    ) THEN (new.raw_user_meta_data->>'role')::public.user_role
    ELSE 'customer'::public.user_role
  END;

  INSERT INTO public.profiles (
    id, email, full_name, role, department, badge_number, is_active
  )
  VALUES (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)),
    v_role,
    CASE
      WHEN v_role = 'customer'::public.user_role THEN 'Customer Portal'
      ELSE coalesce(nullif(trim(new.raw_user_meta_data->>'department'), ''), 'Operations')
    END,
    CASE
      WHEN v_role = 'customer'::public.user_role THEN 'CUSTOMER'
      ELSE coalesce(nullif(trim(new.raw_user_meta_data->>'badge_number'), ''), 'STAFF')
    END,
    true
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN new;
END;
$$;

-- 4. Helper: check if the current user owns a job (by customer_id or contact_email)
CREATE OR REPLACE FUNCTION public.customer_owns_job(p_job_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.jobs j
    JOIN public.customers c ON c.id = j.customer_id
    JOIN public.profiles p ON p.id = auth.uid()
    WHERE j.id = p_job_id
      AND (
        p.customer_id = c.id
        OR lower(trim(c.contact_email)) = lower(trim(p.email))
      )
  );
$$;

-- 5. Customer: fetch only their own consignments
CREATE OR REPLACE FUNCTION public.customer_get_my_jobs()
RETURNS SETOF public.dashboard_jobs
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT v.*
  FROM public.dashboard_jobs v
  JOIN public.customers c ON c.id = v.customer_id
  JOIN public.profiles p ON p.id = auth.uid()
  WHERE p.is_active = true
    AND (
      p.customer_id = c.id
      OR lower(trim(c.contact_email)) = lower(trim(p.email))
      OR public.current_user_role()::text IN ('warehouse_keeper', 'admin_compliance')
    )
  ORDER BY v.job_number DESC;
$$;

REVOKE ALL ON FUNCTION public.customer_get_my_jobs() FROM public;
REVOKE ALL ON FUNCTION public.customer_get_my_jobs() FROM anon;
GRANT EXECUTE ON FUNCTION public.customer_get_my_jobs() TO authenticated;

-- 6. Customer: submit new inward cargo storage request (1 BOE = 1 Job)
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
    UPDATE public.profiles SET customer_id = v_customer_id WHERE id = auth.uid();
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

-- 7. Customer: set/update ETA on their own job
CREATE OR REPLACE FUNCTION public.customer_set_eta(
  p_job_id uuid,
  p_eta    timestamptz,
  p_notes  text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.customer_owns_job(p_job_id)
     AND public.current_user_role()::text NOT IN ('warehouse_keeper', 'admin_compliance') THEN
    RAISE EXCEPTION 'You can only update ETA for your own consignments.';
  END IF;

  UPDATE public.jobs
  SET inward_eta = p_eta,
      updated_at = now()
  WHERE id = p_job_id;

  PERFORM public.write_audit(
    'job', p_job_id, 'CUSTOMER_ETA_UPDATED',
    jsonb_build_object('eta', p_eta, 'notes', p_notes)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.customer_set_eta(uuid, timestamptz, text) FROM public;
REVOKE ALL ON FUNCTION public.customer_set_eta(uuid, timestamptz, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.customer_set_eta(uuid, timestamptz, text) TO authenticated;

-- 8. Customer: submit Ex-Bond removal request on their own job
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
  v_job        public.jobs%rowtype;
  v_removal_id uuid;
  v_rem_no     text;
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

  IF p_requested_package_count <= 0 OR p_requested_weight <= 0 THEN
    RAISE EXCEPTION 'Requested package count and weight must be greater than zero.';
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

REVOKE ALL ON FUNCTION public.customer_request_removal(uuid, public.removal_type, integer, numeric, date, text, text) FROM public;
REVOKE ALL ON FUNCTION public.customer_request_removal(uuid, public.removal_type, integer, numeric, date, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.customer_request_removal(uuid, public.removal_type, integer, numeric, date, text, text) TO authenticated;

-- 9. Customer: submit Section 4.3 Handling / Extension / BG / Relinquishment request
CREATE OR REPLACE FUNCTION public.customer_request_handling(
  p_job_id                   uuid,
  p_activity_type            text,
  p_activity_date            date,
  p_description              text,
  p_purpose                  text DEFAULT NULL,
  p_requested_extension_date date DEFAULT NULL,
  p_relinquish_qty           integer DEFAULT NULL,
  p_bg_amount                numeric DEFAULT NULL,
  p_bg_expiry                date DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_act_id uuid;
  v_enum   public.handling_activity_type;
BEGIN
  IF NOT public.customer_owns_job(p_job_id)
     AND public.current_user_role()::text NOT IN ('warehouse_keeper', 'admin_compliance') THEN
    RAISE EXCEPTION 'You can only request handling for your own consignments.';
  END IF;

  v_enum := CASE p_activity_type
    WHEN 'sec_64' THEN 'section_64_operations'::public.handling_activity_type
    WHEN 'govt_sampling' THEN 'government_sampling'::public.handling_activity_type
    WHEN 'sec_61_extension' THEN 'warehousing_extension'::public.handling_activity_type
    WHEN 'bank_guarantee' THEN 'bank_guarantee_record'::public.handling_activity_type
    WHEN 'sec_68_relinquishment' THEN 'relinquishment_of_goods'::public.handling_activity_type
    ELSE p_activity_type::public.handling_activity_type
  END;

  INSERT INTO public.handling_activities (
    job_id,
    activity_type,
    activity_date,
    section_64_description,
    section_64_purpose,
    extended_expiry_date,
    relinquished_package_count,
    bank_guarantee_amount,
    bank_guarantee_expiry,
    warehouse_keeper_approved
  )
  VALUES (
    p_job_id,
    v_enum,
    coalesce(p_activity_date, current_date),
    trim(p_description),
    p_purpose,
    p_requested_extension_date,
    p_relinquish_qty,
    p_bg_amount,
    p_bg_expiry,
    false
  )
  RETURNING id INTO v_act_id;

  PERFORM public.write_audit(
    'handling_activity', v_act_id, 'CUSTOMER_HANDLING_REQUESTED',
    jsonb_build_object(
      'job_id', p_job_id,
      'activity_type', v_enum,
      'description', trim(p_description)
    )
  );

  RETURN v_act_id;
END;
$$;

REVOKE ALL ON FUNCTION public.customer_request_handling(uuid, text, date, text, text, date, integer, numeric, date) FROM public;
REVOKE ALL ON FUNCTION public.customer_request_handling(uuid, text, date, text, text, date, integer, numeric, date) FROM anon;
GRANT EXECUTE ON FUNCTION public.customer_request_handling(uuid, text, date, text, text, date, integer, numeric, date) TO authenticated;
