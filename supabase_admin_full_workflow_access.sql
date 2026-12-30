-- ==============================================================================
-- GOROD LOGISTICS — GRANT ADMIN (`admin_compliance`) FULL WORKFLOW RPC ACCESS
-- Matches `warehouse_keeper` access across every workflow step RPC.
-- Run ONCE in the `gorod-logistics` Supabase SQL Editor.
-- Safe & idempotent: updates each installed function's role check in place
-- without overwriting any other logic.
-- ==============================================================================

DO $$
DECLARE
  v_fn   record;
  v_def  text;
  v_next text;
BEGIN
  FOR v_fn IN
    SELECT p.oid, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'issue_outpass',
        'issue_ndc',
        'gate_out',
        'resolve_weight_escalation',
        'verify_order_expenses',
        'record_inward_gate_entry',
        'ops_mark_payment_completed',
        'assign_inventory_bin',
        'ops_record_package_details'
      )
  LOOP
    v_def := pg_get_functiondef(v_fn.oid);
    v_next := v_def;

    -- Case-insensitive safe replacements for role allow-lists that lack admin_compliance
    IF v_next !~* '''admin_compliance''' THEN
      v_next := regexp_replace(
        v_next,
        E'\\(\\s*''accounts_team''\\s*,\\s*''warehouse_keeper''\\s*\\)',
        '(''accounts_team'', ''admin_compliance'', ''warehouse_keeper'')',
        'gi'
      );
      v_next := regexp_replace(
        v_next,
        E'\\(\\s*''security_team''\\s*,\\s*''warehouse_keeper''\\s*\\)',
        '(''security_team'', ''admin_compliance'', ''warehouse_keeper'')',
        'gi'
      );
      v_next := regexp_replace(
        v_next,
        E'\\(\\s*''customs_bond_officer''\\s*,\\s*''warehouse_keeper''\\s*\\)',
        '(''customs_bond_officer'', ''admin_compliance'', ''warehouse_keeper'')',
        'gi'
      );
      v_next := regexp_replace(
        v_next,
        E'\\(\\s*''warehouse_manager''\\s*,\\s*''warehouse_keeper''\\s*\\)',
        '(''warehouse_manager'', ''admin_compliance'', ''warehouse_keeper'')',
        'gi'
      );
      v_next := regexp_replace(
        v_next,
        E'\\(\\s*''warehouse_manager''\\s*,\\s*''warehouse_keeper''\\s*,\\s*''accounts_team''\\s*\\)',
        '(''warehouse_manager'', ''admin_compliance'', ''warehouse_keeper'', ''accounts_team'')',
        'gi'
      );
      v_next := regexp_replace(
        v_next,
        E'<>\\s*''warehouse_keeper''',
        'NOT IN (''warehouse_keeper'', ''admin_compliance'')',
        'gi'
      );
    END IF;

    IF v_next <> v_def THEN
      EXECUTE v_next;
      RAISE NOTICE 'Updated RPC public.% to allow admin_compliance.', v_fn.proname;
    ELSE
      RAISE NOTICE 'Skipped RPC public.% (already allows admin_compliance or pattern not found).', v_fn.proname;
    END IF;
  END LOOP;
END;
$$;
