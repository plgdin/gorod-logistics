import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, IndianRupee, RefreshCw, ShieldAlert } from 'lucide-react';
import type { DashboardJob } from '../../lib/jobsApi';
import {
  allocateAccountsPayment,
  createAccountsCreditNote,
  createAccountsInvoice,
  createAccountsPayment,
  createAccountsReconciliation,
  createAccountsRefund,
  fetchAccountsInvoices,
  fetchAccountsAdjustmentSummary,
  fetchAccountsPayments,
  fetchAccountsReconciliations,
  type AccountPaymentMethod,
  type AccountsInvoice,
  type AccountsPayment,
  type AccountsReconciliation,
} from '../../lib/accountsApi';
import { formatCurrency } from '../../lib/format';

const today = () => new Date().toISOString().slice(0, 10);
const inputClass = 'h-9 rounded-[4px] border border-[#C1C1C1] bg-white px-2.5 text-xs text-[#191919]';
const methods: AccountPaymentMethod[] = ['cash', 'bank_transfer', 'upi', 'card', 'cheque', 'other'];

interface Props {
  jobs: DashboardJob[];
  refreshKey: number;
}

export const AccountsLedgerPanel: React.FC<Props> = ({ jobs, refreshKey }) => {
  const [invoices, setInvoices] = useState<AccountsInvoice[]>([]);
  const [payments, setPayments] = useState<AccountsPayment[]>([]);
  const [reconciliations, setReconciliations] = useState<AccountsReconciliation[]>([]);
  const [adjustments, setAdjustments] = useState({ creditTotal: 0, refundTotal: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [selectedPayment, setSelectedPayment] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState('');
  const [allocationAmount, setAllocationAmount] = useState('');
  const [invoice, setInvoice] = useState({
    number: '', issueDate: today(), dueDate: '', subtotal: '', cgst: '0', sgst: '0', igst: '0', notes: '',
  });
  const [payment, setPayment] = useState({
    receipt: '', date: today(), amount: '', method: 'bank_transfer' as AccountPaymentMethod,
    reference: '', bankAccount: '', notes: '',
  });
  const [credit, setCredit] = useState({ number: '', amount: '', reason: '' });
  const [refund, setRefund] = useState({
    number: '', date: today(), amount: '', method: 'bank_transfer' as AccountPaymentMethod,
    reference: '', reason: '',
  });
  const [reconciliation, setReconciliation] = useState({
    account: 'Main Bank Account', start: today(), end: today(), statement: '', ledger: '', notes: '',
  });

  const customerOptions = useMemo(() => {
    const map = new Map<string, string>();
    jobs.forEach((job) => map.set(job.customerId, job.customerName));
    return [...map.entries()];
  }, [jobs]);

  const load = useCallback(async () => {
    try {
      const [nextInvoices, nextPayments, nextReconciliations, nextAdjustments] = await Promise.all([
        fetchAccountsInvoices(), fetchAccountsPayments(), fetchAccountsReconciliations(), fetchAccountsAdjustmentSummary(),
      ]);
      setInvoices(nextInvoices);
      setPayments(nextPayments);
      setReconciliations(nextReconciliations);
      setAdjustments(nextAdjustments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load accounts ledger.');
    }
  }, []);

  useEffect(() => { void load(); }, [load, refreshKey]);

  const run = async (action: () => Promise<void>, message: string) => {
    setBusy(true); setError(null);
    try { await action(); setNotice(message); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Accounts operation failed.'); }
    finally { setBusy(false); }
  };

  const totalInvoiced = invoices.reduce((sum, row) => sum + row.totalAmount, 0);
  const totalReceived = payments.filter((row) => row.status !== 'reversed').reduce((sum, row) => sum + row.amount, 0);
  const totalReceivable = invoices.reduce((sum, row) => sum + row.outstandingAmount, 0);
  const totalRefunded = adjustments.refundTotal + adjustments.creditTotal;
  const selectedPaymentRow = payments.find((row) => row.id === selectedPayment);
  const selectedInvoiceRow = invoices.find((row) => row.id === selectedInvoice);

  return (
    <div className="space-y-4 rounded-[6px] border border-[#D8D8D8] bg-white p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[#191919]">Accounts Financial Ledger</h2>
          <p className="mt-0.5 text-xs text-[#5A5A5A]">
            Invoices, customer receipts, allocations, credits, refunds and bank reconciliation.
          </p>
        </div>
        <button type="button" onClick={() => void load()} disabled={busy} className="inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-[#D8D8D8] px-3 font-semibold hover:bg-[#F2F2F2] disabled:opacity-50">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {[
          ['Invoiced', totalInvoiced],
          ['Receipts', totalReceived],
          ['Accounts Receivable', totalReceivable],
          ['Refunds / Credits', totalRefunded],
        ].map(([label, amount]) => (
          <div key={String(label)} className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-3">
            <span className="block text-[10px] uppercase text-[#5A5A5A]">{label}</span>
            <span className="mt-1 inline-flex items-center gap-1 font-mono text-sm font-bold"><IndianRupee className="h-3.5 w-3.5" />{formatCurrency(Number(amount))}</span>
          </div>
        ))}
      </div>

      {notice && <div className="flex items-center gap-2 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2] px-3 py-2 text-[#191919]"><CheckCircle2 className="h-3.5 w-3.5" />{notice}</div>}
      {error && <div className="flex items-center gap-2 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-[#852929]"><ShieldAlert className="h-3.5 w-3.5" />{error}</div>}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="space-y-2 rounded-[4px] border border-[#D8D8D8] p-3">
          <h3 className="font-bold">Create Customer Invoice</h3>
          <div className="grid grid-cols-2 gap-2">
            <select className={inputClass} value={selectedCustomer} onChange={(e) => setSelectedCustomer(e.target.value)}><option value="">Customer…</option>{customerOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
            <input className={inputClass} placeholder="Invoice number" value={invoice.number} onChange={(e) => setInvoice({ ...invoice, number: e.target.value })} />
            <input className={inputClass} type="date" value={invoice.issueDate} onChange={(e) => setInvoice({ ...invoice, issueDate: e.target.value })} />
            <input className={inputClass} type="date" value={invoice.dueDate} onChange={(e) => setInvoice({ ...invoice, dueDate: e.target.value })} />
            <input className={inputClass} type="number" min="0" step="0.01" placeholder="Subtotal ₹" value={invoice.subtotal} onChange={(e) => setInvoice({ ...invoice, subtotal: e.target.value })} />
            <input className={inputClass} type="number" min="0" step="0.01" placeholder="CGST %" value={invoice.cgst} onChange={(e) => setInvoice({ ...invoice, cgst: e.target.value })} />
            <input className={inputClass} type="number" min="0" step="0.01" placeholder="SGST %" value={invoice.sgst} onChange={(e) => setInvoice({ ...invoice, sgst: e.target.value })} />
            <input className={inputClass} type="number" min="0" step="0.01" placeholder="IGST %" value={invoice.igst} onChange={(e) => setInvoice({ ...invoice, igst: e.target.value })} />
          </div>
          <input className={`${inputClass} w-full`} placeholder="Invoice notes / service description" value={invoice.notes} onChange={(e) => setInvoice({ ...invoice, notes: e.target.value })} />
          <button type="button" disabled={busy || !selectedCustomer} onClick={() => void run(async () => {
            await createAccountsInvoice({ invoiceNumber: invoice.number, customerId: selectedCustomer, issueDate: invoice.issueDate, dueDate: invoice.dueDate || undefined, subtotal: Number(invoice.subtotal), cgstRate: Number(invoice.cgst), sgstRate: Number(invoice.sgst), igstRate: Number(invoice.igst), notes: invoice.notes });
          }, 'Invoice saved to Accounts ledger.')} className="h-9 rounded-[4px] bg-[#191919] px-3 font-bold text-white disabled:opacity-50">Save Invoice</button>
        </section>

        <section className="space-y-2 rounded-[4px] border border-[#D8D8D8] p-3">
          <h3 className="font-bold">Record Customer Money Inflow</h3>
          <div className="grid grid-cols-2 gap-2">
            <select className={inputClass} value={selectedCustomer} onChange={(e) => setSelectedCustomer(e.target.value)}><option value="">Customer…</option>{customerOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
            <input className={inputClass} placeholder="Receipt number" value={payment.receipt} onChange={(e) => setPayment({ ...payment, receipt: e.target.value })} />
            <input className={inputClass} type="date" value={payment.date} onChange={(e) => setPayment({ ...payment, date: e.target.value })} />
            <input className={inputClass} type="number" min="0.01" step="0.01" placeholder="Amount ₹" value={payment.amount} onChange={(e) => setPayment({ ...payment, amount: e.target.value })} />
            <select className={inputClass} value={payment.method} onChange={(e) => setPayment({ ...payment, method: e.target.value as AccountPaymentMethod })}>{methods.map((method) => <option key={method} value={method}>{method.replace('_', ' ')}</option>)}</select>
            <input className={inputClass} placeholder="Bank / cash / UPI reference" value={payment.reference} onChange={(e) => setPayment({ ...payment, reference: e.target.value })} />
          </div>
          <input className={`${inputClass} w-full`} placeholder="Bank account / cash book" value={payment.bankAccount} onChange={(e) => setPayment({ ...payment, bankAccount: e.target.value })} />
          <button type="button" disabled={busy || !selectedCustomer} onClick={() => void run(async () => {
            await createAccountsPayment({ receiptNumber: payment.receipt, customerId: selectedCustomer, paymentDate: payment.date, amount: Number(payment.amount), method: payment.method, reference: payment.reference, bankAccount: payment.bankAccount, notes: payment.notes });
          }, 'Payment receipt posted.')} className="h-9 rounded-[4px] bg-[#191919] px-3 font-bold text-white disabled:opacity-50">Post Receipt</button>
        </section>
      </div>

      <section className="space-y-2 rounded-[4px] border border-[#D8D8D8] p-3">
        <h3 className="font-bold">Allocate Receipt Against Invoice</h3>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
          <select className={inputClass} value={selectedPayment} onChange={(e) => setSelectedPayment(e.target.value)}><option value="">Receipt…</option>{payments.filter((p) => p.status !== 'allocated' && p.status !== 'reversed').map((p) => <option key={p.id} value={p.id}>{p.receiptNumber} · {formatCurrency(p.amount)}</option>)}</select>
          <select className={inputClass} value={selectedInvoice} onChange={(e) => setSelectedInvoice(e.target.value)}><option value="">Invoice…</option>{invoices.filter((i) => i.outstandingAmount > 0).map((i) => <option key={i.id} value={i.id}>{i.invoiceNumber} · {formatCurrency(i.outstandingAmount)}</option>)}</select>
          <input className={inputClass} type="number" min="0.01" step="0.01" placeholder="Allocation ₹" value={allocationAmount} onChange={(e) => setAllocationAmount(e.target.value)} />
          <button type="button" disabled={busy || !selectedPaymentRow || !selectedInvoiceRow} onClick={() => void run(() => allocateAccountsPayment(selectedPayment, selectedInvoice, Number(allocationAmount)), 'Payment allocated and balances updated.')} className="h-9 rounded-[4px] bg-[#852929] px-3 font-bold text-white disabled:opacity-50">Allocate</button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="space-y-2 rounded-[4px] border border-[#D8D8D8] p-3">
          <h3 className="font-bold">Credit Note / Refund</h3>
          <div className="grid grid-cols-2 gap-2">
            <input className={inputClass} placeholder="Credit note number" value={credit.number} onChange={(e) => setCredit({ ...credit, number: e.target.value })} />
            <input className={inputClass} type="number" min="0.01" step="0.01" placeholder="Credit amount ₹" value={credit.amount} onChange={(e) => setCredit({ ...credit, amount: e.target.value })} />
            <input className={`${inputClass} col-span-2`} placeholder="Reason" value={credit.reason} onChange={(e) => setCredit({ ...credit, reason: e.target.value })} />
          </div>
          <button type="button" disabled={busy || !selectedCustomer} onClick={() => void run(() => createAccountsCreditNote({ creditNoteNumber: credit.number, customerId: selectedCustomer, invoiceId: selectedInvoice || undefined, issueDate: today(), amount: Number(credit.amount), reason: credit.reason }), 'Credit note recorded.')} className="h-9 rounded-[4px] border border-[#191919] px-3 font-bold disabled:opacity-50">Save Credit Note</button>
          <div className="grid grid-cols-2 gap-2 border-t border-[#F2F2F2] pt-2">
            <input className={inputClass} placeholder="Refund number" value={refund.number} onChange={(e) => setRefund({ ...refund, number: e.target.value })} />
            <input className={inputClass} type="number" min="0.01" step="0.01" placeholder="Refund amount ₹" value={refund.amount} onChange={(e) => setRefund({ ...refund, amount: e.target.value })} />
            <select className={inputClass} value={refund.method} onChange={(e) => setRefund({ ...refund, method: e.target.value as AccountPaymentMethod })}>{methods.map((method) => <option key={method} value={method}>{method.replace('_', ' ')}</option>)}</select>
            <input className={inputClass} placeholder="Refund reference" value={refund.reference} onChange={(e) => setRefund({ ...refund, reference: e.target.value })} />
          </div>
          <input className={`${inputClass} w-full`} placeholder="Refund reason" value={refund.reason} onChange={(e) => setRefund({ ...refund, reason: e.target.value })} />
          <button type="button" disabled={busy || !selectedCustomer} onClick={() => void run(() => createAccountsRefund({ refundNumber: refund.number, customerId: selectedCustomer, paymentId: selectedPayment || undefined, refundDate: refund.date, amount: Number(refund.amount), method: refund.method, reference: refund.reference, reason: refund.reason }), 'Refund recorded.')} className="h-9 rounded-[4px] border border-[#852929] px-3 font-bold text-[#852929] disabled:opacity-50">Save Refund</button>
        </section>

        <section className="space-y-2 rounded-[4px] border border-[#D8D8D8] p-3">
          <h3 className="font-bold">Bank / Cash Reconciliation</h3>
          <div className="grid grid-cols-2 gap-2">
            <input className={`${inputClass} col-span-2`} placeholder="Account name" value={reconciliation.account} onChange={(e) => setReconciliation({ ...reconciliation, account: e.target.value })} />
            <input className={inputClass} type="date" value={reconciliation.start} onChange={(e) => setReconciliation({ ...reconciliation, start: e.target.value })} />
            <input className={inputClass} type="date" value={reconciliation.end} onChange={(e) => setReconciliation({ ...reconciliation, end: e.target.value })} />
            <input className={inputClass} type="number" step="0.01" placeholder="Statement closing ₹" value={reconciliation.statement} onChange={(e) => setReconciliation({ ...reconciliation, statement: e.target.value })} />
            <input className={inputClass} type="number" step="0.01" placeholder="Ledger closing ₹" value={reconciliation.ledger} onChange={(e) => setReconciliation({ ...reconciliation, ledger: e.target.value })} />
          </div>
          <input className={`${inputClass} w-full`} placeholder="Reconciliation notes / exception" value={reconciliation.notes} onChange={(e) => setReconciliation({ ...reconciliation, notes: e.target.value })} />
          <button type="button" disabled={busy} onClick={() => void run(() => createAccountsReconciliation({ accountName: reconciliation.account, periodStart: reconciliation.start, periodEnd: reconciliation.end, statementClosingBalance: Number(reconciliation.statement), ledgerClosingBalance: Number(reconciliation.ledger), status: Number(reconciliation.statement) === Number(reconciliation.ledger) ? 'reconciled' : 'exception', notes: reconciliation.notes }), 'Reconciliation saved.')} className="h-9 rounded-[4px] bg-[#191919] px-3 font-bold text-white disabled:opacity-50">Save Reconciliation</button>
        </section>
      </div>

      <section className="overflow-x-auto rounded-[4px] border border-[#D8D8D8]">
        <div className="border-b border-[#D8D8D8] bg-[#F2F2F2]/60 px-3 py-2 font-bold">Invoice History &amp; Accounts Receivable</div>
        <table className="w-full min-w-[760px] text-left text-[11px]">
          <thead><tr className="border-b border-[#D8D8D8] text-[#5A5A5A]"><th className="p-2">Invoice</th><th className="p-2">Customer</th><th className="p-2">Date</th><th className="p-2">Total</th><th className="p-2">Paid</th><th className="p-2">Balance</th><th className="p-2">Status</th></tr></thead>
          <tbody>{invoices.map((row) => <tr key={row.id} className="border-b border-[#F2F2F2]"><td className="p-2 font-mono font-semibold">{row.invoiceNumber}</td><td className="p-2">{row.customerName}</td><td className="p-2">{row.issueDate}</td><td className="p-2 font-mono">{formatCurrency(row.totalAmount)}</td><td className="p-2 font-mono">{formatCurrency(row.paidAmount)}</td><td className="p-2 font-mono font-bold">{formatCurrency(row.outstandingAmount)}</td><td className="p-2 uppercase">{row.status}</td></tr>)}</tbody>
        </table>
      </section>

      <section className="overflow-x-auto rounded-[4px] border border-[#D8D8D8]">
        <div className="border-b border-[#D8D8D8] bg-[#F2F2F2]/60 px-3 py-2 font-bold">Money Inflow Register</div>
        <table className="w-full min-w-[700px] text-left text-[11px]">
          <thead><tr className="border-b border-[#D8D8D8] text-[#5A5A5A]"><th className="p-2">Receipt</th><th className="p-2">Date</th><th className="p-2">Amount</th><th className="p-2">Method</th><th className="p-2">Reference</th><th className="p-2">Status</th></tr></thead>
          <tbody>{payments.map((row) => <tr key={row.id} className="border-b border-[#F2F2F2]"><td className="p-2 font-mono font-semibold">{row.receiptNumber}</td><td className="p-2">{row.paymentDate}</td><td className="p-2 font-mono">{formatCurrency(row.amount)}</td><td className="p-2 uppercase">{row.method.replace('_', ' ')}</td><td className="p-2">{row.reference || '—'}</td><td className="p-2 uppercase">{row.status}</td></tr>)}</tbody>
        </table>
      </section>

      {reconciliations.length > 0 && <div className="text-[11px] text-[#5A5A5A]">Latest reconciliation: {reconciliations[0].accountName} · {reconciliations[0].periodEnd} · {reconciliations[0].status}</div>}
    </div>
  );
};
