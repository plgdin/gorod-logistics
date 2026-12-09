-- ==============================================================================
-- GOROD LOGISTICS — CLEAR ALL CONSIGNMENTS & TRANSACTION DATA
-- Keeps user accounts (auth.users, profiles) and warehouse bins intact.
-- Run in Supabase SQL Editor to start with a clean consignment slate.
-- ==============================================================================

DO $$
BEGIN
  IF to_regclass('public.weighing_exceptions') IS NOT NULL THEN
    DELETE FROM public.weighing_exceptions;
  END IF;
  IF to_regclass('public.weighing_measurements') IS NOT NULL THEN
    DELETE FROM public.weighing_measurements;
  END IF;
  IF to_regclass('public.job_documents') IS NOT NULL THEN
    DELETE FROM public.job_documents;
  END IF;
  IF to_regclass('public.order_expenses') IS NOT NULL THEN
    DELETE FROM public.order_expenses;
  END IF;
  IF to_regclass('public.gate_outward_register') IS NOT NULL THEN
    DELETE FROM public.gate_outward_register;
  END IF;
  IF to_regclass('public.gate_inward_register') IS NOT NULL THEN
    DELETE FROM public.gate_inward_register;
  END IF;
  IF to_regclass('public.goods_received_acknowledgements') IS NOT NULL THEN
    DELETE FROM public.goods_received_acknowledgements;
  END IF;
  IF to_regclass('public.inventory_items') IS NOT NULL THEN
    DELETE FROM public.inventory_items;
  END IF;
  IF to_regclass('public.removals') IS NOT NULL THEN
    DELETE FROM public.removals;
  END IF;
  IF to_regclass('public.handling_activities') IS NOT NULL THEN
    DELETE FROM public.handling_activities;
  END IF;
  IF to_regclass('public.inward_receipts') IS NOT NULL THEN
    DELETE FROM public.inward_receipts;
  END IF;
  IF to_regclass('public.space_certificates') IS NOT NULL THEN
    DELETE FROM public.space_certificates;
  END IF;
  IF to_regclass('public.monthly_returns') IS NOT NULL THEN
    DELETE FROM public.monthly_returns;
  END IF;
  IF to_regclass('public.jobs') IS NOT NULL THEN
    DELETE FROM public.jobs;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'customer_id'
  ) THEN
    UPDATE public.profiles SET customer_id = NULL WHERE customer_id IS NOT NULL;
  END IF;
  IF to_regclass('public.customers') IS NOT NULL THEN
    DELETE FROM public.customers;
  END IF;
  IF to_regclass('public.audit_logs') IS NOT NULL THEN
    DELETE FROM public.audit_logs WHERE entity_type <> 'profile';
  END IF;
END;
$$;

