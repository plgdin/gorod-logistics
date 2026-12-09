import { supabase } from './supabase';

export type AccountPaymentMethod = 'cash' | 'bank_transfer' | 'upi' | 'card' | 'cheque' | 'other';

export interface AccountsInvoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  jobId?: string;
  removalId?: string;
  issueDate: string;
  dueDate?: string;
  subtotal: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  totalAmount: number;
  paidAmount: number;
  creditAmount: number;
  outstandingAmount: number;
  status: string;
  notes?: string;
}

export interface AccountsPayment {
  id: string;
  receiptNumber: string;
  customerId: string;
  paymentDate: string;
  amount: number;
  method: AccountPaymentMethod;
  reference?: string;
  bankAccount?: string;
  status: string;
  notes?: string;
}

export interface AccountsReconciliation {
  id: string;
  accountName: string;
  periodStart: string;
  periodEnd: string;
  statementClosingBalance: number;
  ledgerClosingBalance: number;
  reconciledOn: string;
  status: string;
  notes?: string;
}

export interface AccountsAdjustmentSummary {
  creditTotal: number;
  refundTotal: number;
}

function fail(error: { message?: string } | null, fallback: string): never | void {
  if (error) throw new Error(error.message || fallback);
}

function mapInvoice(row: Record<string, unknown>): AccountsInvoice {
  const total = Number(row.total_amount || 0);
  const paid = Number(row.paid_amount || 0);
  const credit = Number(row.credit_amount || 0);
  return {
    id: String(row.id),
    invoiceNumber: String(row.invoice_number),
    customerId: String(row.customer_id),
    customerName: String(row.customer_name || ''),
    jobId: row.job_id ? String(row.job_id) : undefined,
    removalId: row.removal_id ? String(row.removal_id) : undefined,
    issueDate: String(row.issue_date),
    dueDate: row.due_date ? String(row.due_date) : undefined,
    subtotal: Number(row.subtotal || 0),
    cgstRate: Number(row.cgst_rate || 0),
    sgstRate: Number(row.sgst_rate || 0),
    igstRate: Number(row.igst_rate || 0),
    totalAmount: total,
    paidAmount: paid,
    creditAmount: credit,
    outstandingAmount: Math.max(0, total - paid - credit),
    status: String(row.status),
    notes: row.notes ? String(row.notes) : undefined,
  };
}

export async function fetchAccountsInvoices(): Promise<AccountsInvoice[]> {
  const { data, error } = await supabase
    .from('accounts_invoice_balances')
    .select('*')
    .order('issue_date', { ascending: false });
  fail(error, 'Could not load invoices.');
  return ((data || []) as Array<Record<string, unknown>>).map(mapInvoice);
}

export async function fetchAccountsPayments(): Promise<AccountsPayment[]> {
  const { data, error } = await supabase
    .from('accounts_payments')
    .select('*')
    .order('payment_date', { ascending: false });
  fail(error, 'Could not load payments.');
  return ((data || []) as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    receiptNumber: String(row.receipt_number),
    customerId: String(row.customer_id),
    paymentDate: String(row.payment_date),
    amount: Number(row.amount || 0),
    method: row.method as AccountPaymentMethod,
    reference: row.reference ? String(row.reference) : undefined,
    bankAccount: row.bank_account ? String(row.bank_account) : undefined,
    status: String(row.status),
    notes: row.notes ? String(row.notes) : undefined,
  }));
}

export async function fetchAccountsReconciliations(): Promise<AccountsReconciliation[]> {
  const { data, error } = await supabase
    .from('accounts_reconciliations')
    .select('*')
    .order('period_end', { ascending: false });
  fail(error, 'Could not load reconciliations.');
  return ((data || []) as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    accountName: String(row.account_name),
    periodStart: String(row.period_start),
    periodEnd: String(row.period_end),
    statementClosingBalance: Number(row.statement_closing_balance || 0),
    ledgerClosingBalance: Number(row.ledger_closing_balance || 0),
    reconciledOn: String(row.reconciled_on),
    status: String(row.status),
    notes: row.notes ? String(row.notes) : undefined,
  }));
}

export async function fetchAccountsAdjustmentSummary(): Promise<AccountsAdjustmentSummary> {
  const [{ data: credits, error: creditError }, { data: refunds, error: refundError }] =
    await Promise.all([
      supabase.from('accounts_credit_notes').select('amount').neq('status', 'void'),
      supabase.from('accounts_refunds').select('amount').neq('status', 'reversed'),
    ]);
  fail(creditError, 'Could not load credit notes.');
  fail(refundError, 'Could not load refunds.');
  return {
    creditTotal: ((credits || []) as Array<{ amount: number }>).reduce((sum, row) => sum + Number(row.amount || 0), 0),
    refundTotal: ((refunds || []) as Array<{ amount: number }>).reduce((sum, row) => sum + Number(row.amount || 0), 0),
  };
}

export async function createAccountsInvoice(input: {
  invoiceNumber: string;
  customerId: string;
  jobId?: string;
  removalId?: string;
  issueDate: string;
  dueDate?: string;
  subtotal: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  notes?: string;
}): Promise<void> {
  const { error } = await supabase.from('accounts_invoices').insert({
    invoice_number: input.invoiceNumber.trim(),
    customer_id: input.customerId,
    job_id: input.jobId || null,
    removal_id: input.removalId || null,
    issue_date: input.issueDate,
    due_date: input.dueDate || null,
    subtotal: input.subtotal,
    cgst_rate: input.cgstRate,
    sgst_rate: input.sgstRate,
    igst_rate: input.igstRate,
    notes: input.notes?.trim() || null,
  });
  fail(error, 'Could not create invoice.');
}

export async function createAccountsPayment(input: {
  receiptNumber: string;
  customerId: string;
  paymentDate: string;
  amount: number;
  method: AccountPaymentMethod;
  reference?: string;
  bankAccount?: string;
  notes?: string;
}): Promise<void> {
  const { error } = await supabase.from('accounts_payments').insert({
    receipt_number: input.receiptNumber.trim(),
    customer_id: input.customerId,
    payment_date: input.paymentDate,
    amount: input.amount,
    method: input.method,
    reference: input.reference?.trim() || null,
    bank_account: input.bankAccount?.trim() || null,
    notes: input.notes?.trim() || null,
  });
  fail(error, 'Could not record payment.');
}

export async function allocateAccountsPayment(
  paymentId: string,
  invoiceId: string,
  amount: number
): Promise<void> {
  const { error } = await supabase.rpc('accounts_allocate_payment', {
    p_payment_id: paymentId,
    p_invoice_id: invoiceId,
    p_amount: amount,
  });
  fail(error, 'Could not allocate payment.');
}

export async function createAccountsCreditNote(input: {
  creditNoteNumber: string;
  customerId: string;
  invoiceId?: string;
  issueDate: string;
  amount: number;
  reason: string;
}): Promise<void> {
  const { error } = await supabase.from('accounts_credit_notes').insert({
    credit_note_number: input.creditNoteNumber.trim(),
    customer_id: input.customerId,
    invoice_id: input.invoiceId || null,
    issue_date: input.issueDate,
    amount: input.amount,
    reason: input.reason.trim(),
  });
  fail(error, 'Could not create credit note.');
}

export async function createAccountsRefund(input: {
  refundNumber: string;
  customerId: string;
  paymentId?: string;
  refundDate: string;
  amount: number;
  method: AccountPaymentMethod;
  reference?: string;
  reason: string;
}): Promise<void> {
  const { error } = await supabase.from('accounts_refunds').insert({
    refund_number: input.refundNumber.trim(),
    customer_id: input.customerId,
    payment_id: input.paymentId || null,
    refund_date: input.refundDate,
    amount: input.amount,
    method: input.method,
    reference: input.reference?.trim() || null,
    reason: input.reason.trim(),
  });
  fail(error, 'Could not record refund.');
}

export async function createAccountsReconciliation(input: {
  accountName: string;
  periodStart: string;
  periodEnd: string;
  statementClosingBalance: number;
  ledgerClosingBalance: number;
  status: 'reconciled' | 'exception';
  notes?: string;
}): Promise<void> {
  const { error } = await supabase.from('accounts_reconciliations').insert({
    account_name: input.accountName.trim(),
    period_start: input.periodStart,
    period_end: input.periodEnd,
    statement_closing_balance: input.statementClosingBalance,
    ledger_closing_balance: input.ledgerClosingBalance,
    status: input.status,
    notes: input.notes?.trim() || null,
  });
  fail(error, 'Could not save reconciliation.');
}
