-- ==============================================================================
-- GOROD LOGISTICS — STAFF REGISTRATION, APPROVAL & ROLE MANAGEMENT
-- Run AFTER supabase_sop_schema.sql, supabase_live_setup.sql,
-- supabase_production_hardening.sql, and supabase_weighing_integration.sql.
--
-- Safe to re-run (idempotent).
-- Implements:
--   1. Secure self-registration: new signups start with is_active = false
--      until the Warehouse Keeper approves and assigns their SOP role.
--   2. Active-account enforcement inside current_user_role().
--   3. admin_update_staff_account() RPC (Warehouse Keeper only, audited).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ENFORCE is_active IN current_user_role()
-- ------------------------------------------------------------------------------
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select case when is_active then role else null end
  from public.profiles
  where id = auth.uid();
$$;

-- ------------------------------------------------------------------------------
-- 2. SECURE handle_new_user() TRIGGER
-- Client signUp() cannot set raw_app_meta_data, so self-registered accounts
-- always start inactive (is_active = false) until approved by Warehouse Keeper.
-- ------------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_admin_provisioned boolean;
  v_role public.user_role;
begin
  v_is_admin_provisioned := coalesce(new.raw_app_meta_data->>'provisioned_by', '') = 'admin';

  v_role := case
    when v_is_admin_provisioned and new.raw_user_meta_data->>'role' in (
      'warehouse_keeper', 'admin_compliance', 'warehouse_manager',
      'security_team', 'accounts_team', 'customs_bond_officer'
    ) then (new.raw_user_meta_data->>'role')::public.user_role
    else 'security_team'::public.user_role
  end;

  insert into public.profiles (
    id, email, full_name, role, department, badge_number, is_active
  )
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)),
    v_role,
    coalesce(nullif(trim(new.raw_user_meta_data->>'department'), ''), 'Pending Assignment'),
    coalesce(nullif(trim(new.raw_user_meta_data->>'badge_number'), ''), 'PENDING'),
    v_is_admin_provisioned
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- ------------------------------------------------------------------------------
-- 3. WAREHOUSE KEEPER STAFF APPROVAL & ROLE ASSIGNMENT RPC
-- ------------------------------------------------------------------------------
create or replace function public.admin_update_staff_account(
  p_user_id      uuid,
  p_role         public.user_role,
  p_is_active    boolean,
  p_badge_number text default null,
  p_department   text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target public.profiles%rowtype;
begin
  if public.current_user_role()::text <> 'warehouse_keeper' then
    raise exception 'Only the Warehouse Keeper can approve accounts or assign staff roles.';
  end if;

  select * into v_target from public.profiles where id = p_user_id for update;
  if v_target.id is null then
    raise exception 'Staff profile not found.';
  end if;

  if p_user_id = auth.uid() and (not p_is_active or p_role <> 'warehouse_keeper') then
    raise exception 'You cannot deactivate or demote your own Warehouse Keeper account.';
  end if;

  update public.profiles
  set role = p_role,
      is_active = p_is_active,
      badge_number = coalesce(nullif(trim(p_badge_number), ''), badge_number),
      department = coalesce(nullif(trim(p_department), ''), department),
      updated_at = now()
  where id = p_user_id;

  perform public.write_audit(
    'profile',
    p_user_id,
    case
      when not v_target.is_active and p_is_active then 'STAFF_ACCOUNT_APPROVED'
      else 'STAFF_ROLE_UPDATED'
    end,
    jsonb_build_object(
      'email', v_target.email,
      'previous_role', v_target.role,
      'new_role', p_role,
      'previous_active', v_target.is_active,
      'new_active', p_is_active,
      'badge_number', coalesce(nullif(trim(p_badge_number), ''), v_target.badge_number)
    )
  );
end;
$$;

revoke all on function public.admin_update_staff_account(uuid, public.user_role, boolean, text, text) from public;
revoke all on function public.admin_update_staff_account(uuid, public.user_role, boolean, text, text) from anon;
grant execute on function public.admin_update_staff_account(uuid, public.user_role, boolean, text, text) to authenticated;

