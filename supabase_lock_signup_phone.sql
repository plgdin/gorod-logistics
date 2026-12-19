-- ==============================================================================
-- GOROD LOGISTICS — SAVE SIGNUP MOBILE NUMBER & LOCK IN CUSTOMER PORTAL
-- Run in Supabase SQL Editor. Safe to re-run (idempotent).
-- ==============================================================================

-- 1. Save phone from auth.users metadata when a new profile is created
CREATE OR REPLACE FUNCTION public.sync_signup_phone_on_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_meta_phone text;
BEGIN
  IF new.phone IS NULL OR trim(new.phone) = '' THEN
    SELECT nullif(trim(raw_user_meta_data->>'phone'), '')
    INTO v_meta_phone
    FROM auth.users
    WHERE id = new.id;

    IF v_meta_phone IS NOT NULL THEN
      new.phone := v_meta_phone;
    END IF;
  END IF;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_sync_signup_phone ON public.profiles;
CREATE TRIGGER trg_profiles_sync_signup_phone
  BEFORE INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_signup_phone_on_profile();

-- 2. Lock phone inside update_my_customer_profile() once set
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
  v_locked_phone text;
BEGIN
  SELECT * INTO v_profile FROM public.profiles WHERE id = auth.uid();
  IF v_profile.id IS NULL THEN
    RAISE EXCEPTION 'Profile not found.';
  END IF;

  -- Preserve existing registered mobile number if already present
  v_locked_phone := coalesce(nullif(trim(v_profile.phone), ''), nullif(trim(p_phone), ''));

  UPDATE public.profiles
  SET full_name = coalesce(nullif(trim(p_full_name), ''), full_name),
      phone = v_locked_phone,
      contact_email = coalesce(nullif(trim(p_contact_email), ''), email),
      company_name = nullif(trim(p_company_name), ''),
      iec_code = nullif(upper(trim(p_iec_code)), ''),
      updated_at = now()
  WHERE id = auth.uid();

  IF v_profile.customer_id IS NOT NULL THEN
    UPDATE public.customers
    SET contact_person = coalesce(nullif(trim(p_full_name), ''), contact_person),
        contact_phone = coalesce(v_locked_phone, contact_phone),
        contact_email = coalesce(nullif(trim(p_contact_email), ''), contact_email)
    WHERE id = v_profile.customer_id;
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';

