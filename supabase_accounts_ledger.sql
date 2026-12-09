-- =============================================================================
-- GOROD LOGISTICS — ACCOUNTS LEDGER
-- Run after the core SOP/CRD migrations.
-- Idempotent: safe to re-run.
-- =============================================================================

create table if not exists public.accounts_invoices (
  id uuid primary key default uuid_generate_v4(),
  invoice_number text not null unique,
  customer_id uuid not null references public.customers(id) on delete restrict,
  job_id uuid references public.jobs(id) on delete set null,
  removal_id uuid references public.removals(id) on delete set null,
  issue_date date not null default current_date,
  due_date date,
  currency text not null default 'INR',
  subtotal numeric(14,2) not null check (subtotal >= 0),
  cgst_rate numeric(5,2) not null default 0 check (cgst_rate >= 0),
  sgst_rate numeric(5,2) not null default 0 check (sgst_rate >= 0),
  igst_rate numeric(5,2) not null default 0 check (igst_rate >= 0),
  notes text,
  status text not null default 'issued'
    check (status in ('draft','issued','partially_paid','paid','overdue','void')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.accounts_payments (
  id uuid primary key default uuid_generate_v4(),
  receipt_number text not null unique,
  customer_id uuid not null references public.customers(id) on delete restrict,
  payment_date date not null default current_date,
  amount numeric(14,2) not null check (amount > 0),
  method text not null check (method in ('cash','bank_transfer','upi','card','cheque','other')),
  reference text,
  bank_account text,
  status text not null default 'posted'
    check (status in ('posted','partially_allocated','allocated','reversed')),
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.accounts_payment_allocations (
  id uuid primary key default uuid_generate_v4(),
  payment_id uuid not null references public.accounts_payments(id) on delete cascade,
  invoice_id uuid not null references public.accounts_invoices(id) on delete restrict,
  amount numeric(14,2) not null check (amount > 0),
  allocated_at timestamptz not null default now(),
  allocated_by uuid references public.profiles(id) on delete set null,
  unique (payment_id, invoice_id)
);

create table if not exists public.accounts_credit_notes (
  id uuid primary key default uuid_generate_v4(),
  credit_note_number text not null unique,
  invoice_id uuid references public.accounts_invoices(id) on delete set null,
  customer_id uuid not null references public.customers(id) on delete restrict,
  issue_date date not null default current_date,
  amount numeric(14,2) not null check (amount > 0),
  reason text not null,
  status text not null default 'issued'
    check (status in ('issued','applied','void')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.accounts_refunds (
  id uuid primary key default uuid_generate_v4(),
  refund_number text not null unique,
  payment_id uuid references public.accounts_payments(id) on delete set null,
  customer_id uuid not null references public.customers(id) on delete restrict,
  refund_date date not null default current_date,
  amount numeric(14,2) not null check (amount > 0),
  method text not null check (method in ('cash','bank_transfer','upi','card','cheque','other')),
  reference text,
  reason text not null,
  status text not null default 'posted'
    check (status in ('draft','posted','reversed')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.accounts_reconciliations (
  id uuid primary key default uuid_generate_v4(),
  account_name text not null,
  period_start date not null,
  period_end date not null,
  statement_closing_balance numeric(14,2) not null,
  ledger_closing_balance numeric(14,2) not null,
  reconciled_on date not null default current_date,
  status text not null default 'reconciled'
    check (status in ('reconciled','exception')),
  notes text,
  reconciled_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (period_end >= period_start)
);

create index if not exists idx_accounts_invoices_customer on public.accounts_invoices(customer_id);
create index if not exists idx_accounts_invoices_status on public.accounts_invoices(status);
create index if not exists idx_accounts_payments_customer on public.accounts_payments(customer_id);
create index if not exists idx_accounts_payments_date on public.accounts_payments(payment_date);
create index if not exists idx_accounts_allocations_invoice on public.accounts_payment_allocations(invoice_id);

-- Preserve invoice history already recorded by the existing NDC/removal workflow.
-- Payment method/reference cannot be inferred and is intentionally not fabricated.
insert into public.accounts_invoices (
  invoice_number, customer_id, job_id, removal_id, issue_date, subtotal, status, notes
)
select
  r.invoice_number,
  r.customer_id,
  r.job_id,
  r.id,
  coalesce(r.created_at::date, current_date),
  r.invoice_amount,
  case when r.payment_cleared then 'paid' else 'issued' end,
  'Migrated from existing removal financial clearance record.'
from public.removals r
where r.invoice_number is not null
  and r.invoice_amount is not null
on conflict (invoice_number) do nothing;

create or replace view public.accounts_invoice_balances as
select
  i.*,
  c.company_name as customer_name,
  coalesce((select sum(a.amount) from public.accounts_payment_allocations a
            where a.invoice_id = i.id), 0)::numeric(14,2) as paid_amount,
  coalesce((select sum(cn.amount) from public.accounts_credit_notes cn
            where cn.invoice_id = i.id and cn.status <> 'void'), 0)::numeric(14,2) as credit_amount,
  (i.subtotal
   + (i.subtotal * i.cgst_rate / 100)
   + (i.subtotal * i.sgst_rate / 100)
   + (i.subtotal * i.igst_rate / 100))::numeric(14,2) as total_amount
from public.accounts_invoices i
join public.customers c on c.id = i.customer_id;

create or replace function public.accounts_allocate_payment(
  p_payment_id uuid,
  p_invoice_id uuid,
  p_amount numeric
) returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_payment public.accounts_payments%rowtype;
  v_invoice public.accounts_invoice_balances%rowtype;
  v_allocated numeric;
  v_remaining numeric;
begin
  if public.current_user_role()::text not in ('accounts_team','warehouse_keeper','admin_compliance') then
    raise exception 'Only Accounts, Admin, or Warehouse Keeper can allocate payments.';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Allocation amount must be greater than zero.';
  end if;
  select * into v_payment from public.accounts_payments where id = p_payment_id for update;
  select * into v_invoice from public.accounts_invoice_balances where id = p_invoice_id;
  perform 1 from public.accounts_invoices where id = p_invoice_id for update;
  if v_payment.id is null or v_invoice.id is null then raise exception 'Payment or invoice not found.'; end if;
  if v_payment.customer_id <> v_invoice.customer_id then raise exception 'Payment and invoice customer do not match.'; end if;
  select coalesce(sum(amount),0) into v_allocated from public.accounts_payment_allocations where payment_id = p_payment_id;
  v_remaining := v_payment.amount - v_allocated;
  if p_amount > v_remaining then raise exception 'Allocation exceeds unallocated payment balance.'; end if;
  if p_amount > (v_invoice.total_amount - v_invoice.paid_amount - v_invoice.credit_amount) then
    raise exception 'Allocation exceeds invoice outstanding balance.';
  end if;
  insert into public.accounts_payment_allocations(payment_id, invoice_id, amount, allocated_by)
  values (p_payment_id, p_invoice_id, p_amount, auth.uid());
  update public.accounts_payments set status =
    case when p_amount + v_allocated >= amount then 'allocated' else 'partially_allocated' end
    where id = p_payment_id;
  update public.accounts_invoices set status =
    case when v_invoice.paid_amount + p_amount + v_invoice.credit_amount >= v_invoice.total_amount
      then 'paid' else 'partially_paid' end
    where id = p_invoice_id;
end;
$$;

alter table public.accounts_invoices enable row level security;
alter table public.accounts_payments enable row level security;
alter table public.accounts_payment_allocations enable row level security;
alter table public.accounts_credit_notes enable row level security;
alter table public.accounts_refunds enable row level security;
alter table public.accounts_reconciliations enable row level security;

do $$
declare t text;
begin
  foreach t in array array[
    'accounts_invoices','accounts_payments','accounts_payment_allocations',
    'accounts_credit_notes','accounts_refunds','accounts_reconciliations'
  ] loop
    execute format('drop policy if exists "Accounts staff can view %1$s" on public.%1$s', t);
    execute format(
      'create policy "Accounts staff can view %1$s" on public.%1$s for select to authenticated using (public.current_user_role()::text in (''accounts_team'',''warehouse_keeper'',''admin_compliance''))',
      t
    );
    execute format('drop policy if exists "Accounts staff can manage %1$s" on public.%1$s', t);
    execute format(
      'create policy "Accounts staff can manage %1$s" on public.%1$s for all to authenticated using (public.current_user_role()::text in (''accounts_team'',''warehouse_keeper'',''admin_compliance'')) with check (public.current_user_role()::text in (''accounts_team'',''warehouse_keeper'',''admin_compliance''))',
      t
    );
  end loop;
end $$;

revoke all on function public.accounts_allocate_payment(uuid, uuid, numeric) from public, anon;
grant execute on function public.accounts_allocate_payment(uuid, uuid, numeric) to authenticated;
