import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FileUp,
  IndianRupee,
  Printer,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import type { UserRole } from '../auth/AuthContext';
import {
  addOrderExpense,
  assignJobOperator,
  fetchJobDocuments,
  fetchOrderExpenses,
  fetchStaffProfiles,
  recordJobDocument,
  verifyOrderExpenses,
  type DashboardJob,
  type JobDocCategory,
  type JobDocumentRecord,
  type OrderExpenseRecord,
  type StaffAccountRecord,
} from '../../lib/jobsApi';
import { getCbwDocumentSignedUrl, uploadCbwDocument } from '../../lib/documentsApi';
import { formatCurrency, formatDateTime } from '../../lib/format';
import {
  emailNoticeSuffix,
  notifyCustomerStep,
  notifyCustomsDiscrepancy,
} from '../../lib/emailApi';
import { calculateOrderExpenses } from './orderExpenses';
import { SpaceCertificatePrintModal } from './SpaceCertificatePrintModal';
import { GraPrintModal } from './GraPrintModal';
import { NdcPrintModal } from './NdcPrintModal';
import { OpsPackageAndBarcodePanel } from './OpsPackageAndBarcodePanel';
import { JobCommunicationPanel } from './JobCommunicationPanel';
import { approveAndGenerateSpaceCertificateV2 } from '../../lib/v2Api';

interface OrderDocumentsAndExpensesPanelProps {
  job: DashboardJob;
  currentRole: UserRole | null;
  refreshKey: number;
  onSaved: (message: string) => void;
}

export const OrderDocumentsAndExpensesPanel: React.FC<OrderDocumentsAndExpensesPanelProps> = ({
  job,
  currentRole,
  refreshKey,
  onSaved,
}) => {
  const [docs, setDocs] = useState<JobDocumentRecord[]>([]);
  const [expenses, setExpenses] = useState<OrderExpenseRecord[]>([]);
  const [operators, setOperators] = useState<StaffAccountRecord[]>([]);
  const [selectedOperator, setSelectedOperator] = useState(job.assignedTo || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quick add union bill / expense state
  const [newExpCategory, setNewExpCategory] =
    useState<OrderExpenseRecord['category']>('union_labour');
  const [newExpDesc, setNewExpDesc] = useState('');
  const [newExpAmount, setNewExpAmount] = useState('');
  const [verifyNotes, setVerifyNotes] = useState('');
  const [showSpaceCertPrint, setShowSpaceCertPrint] = useState(false);
  const [showGraPrint, setShowGraPrint] = useState(false);
  const [showNdcPrint, setShowNdcPrint] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{
    fileName: string;
    blobUrl: string;
    isImage: boolean;
    isPdf: boolean;
  } | null>(null);

  const canAssign = currentRole === 'warehouse_keeper' || currentRole === 'admin_compliance';
  const canVerifyAccounts = currentRole === 'accounts_team' || currentRole === 'warehouse_keeper';

  const loadData = useCallback(async () => {
    try {
      const [docRows, expRows] = await Promise.all([
        fetchJobDocuments(job.id),
        fetchOrderExpenses(job.id),
      ]);
      setDocs(docRows);
      setExpenses(expRows);

      if (canAssign) {
        const staff = await fetchStaffProfiles().catch(() => []);
        setOperators(
          staff.filter((s) => s.isActive && s.role === 'warehouse_manager')
        );
      }
    } catch {
      // Non-blocking if migration not yet run
    }
  }, [job.id, canAssign]);

  useEffect(() => {
    setSelectedOperator(job.assignedTo || '');
    void loadData();
  }, [loadData, job.assignedTo, refreshKey]);

  const summary = calculateOrderExpenses(expenses);

  const closePreview = () => {
    if (previewDoc) {
      URL.revokeObjectURL(previewDoc.blobUrl);
      setPreviewDoc(null);
    }
  };

  const handleOpenDoc = async (path: string, fileName?: string) => {
    try {
      const url = await getCbwDocumentSignedUrl(path);
      const res = await fetch(url);
      if (!res.ok) throw new Error('Could not load file preview.');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const name = fileName || path.split('/').pop() || 'document';
      const lower = name.toLowerCase();
      const isImage =
        blob.type.startsWith('image/') ||
        /\.(png|jpe?g|webp|gif|bmp|svg)$/.test(lower);
      const isPdf = blob.type === 'application/pdf' || lower.endsWith('.pdf');
      setPreviewDoc((prev) => {
        if (prev) URL.revokeObjectURL(prev.blobUrl);
        return { fileName: name, blobUrl, isImage, isPdf };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open file.');
    }
  };

  const handleQuickUpload = async (
    category: JobDocCategory,
    operationType: JobDocumentRecord['operationType'],
    file: File
  ) => {
    setBusy(true);
    setError(null);
    try {
      const uploaded = await uploadCbwDocument(file, `jobs/${job.id}`, category);
      await recordJobDocument({
        jobId: job.id,
        operationType,
        docCategory: category,
        filePath: uploaded.path,
        fileName: file.name,
      });
      await loadData();
      onSaved(`Uploaded ${file.name} to ${job.jobNumber}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAssign = async (operatorId: string | null) => {
    setBusy(true);
    setError(null);
    try {
      await assignJobOperator(job.id, operatorId);
      onSaved(
        operatorId
          ? `Assigned ${job.jobNumber} to operations personnel.`
          : `Auto-assigned ${job.jobNumber} to available operations personnel.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assignment failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(newExpAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Enter an expense amount greater than zero.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await addOrderExpense({
        jobId: job.id,
        operationType: newExpCategory === 'loading_charges' ? 'loading' : 'unloading',
        category: newExpCategory,
        description: newExpDesc.trim() || newExpCategory.replace(/_/g, ' '),
        amount: amt,
      });
      setNewExpDesc('');
      setNewExpAmount('');
      await loadData();
      onSaved(`Added ₹${amt} expense to ${job.jobNumber}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add expense.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (status: 'verified' | 'discrepancy') => {
    setBusy(true);
    setError(null);
    try {
      await verifyOrderExpenses(job.id, status, verifyNotes);
      if (status === 'discrepancy') {
        const emailRes = await notifyCustomsDiscrepancy({
          jobId: job.id,
          jobNumber: job.jobNumber,
          boeNumber: job.boeNumber,
          customerName: job.customerName,
          title: 'Accounts / Document Discrepancy',
          details: [
            `Flagged By: Accounts Verification`,
            `Notes: ${verifyNotes.trim() || 'Expense/document discrepancy flagged in ERP.'}`,
          ],
        });
        onSaved(
          `Accounts flagged expense discrepancy on ${job.jobNumber}.` +
            emailNoticeSuffix(emailRes, 'Customs officer')
        );
      } else {
        const emailRes = await notifyCustomerStep(
          job,
          'Accounts Expense Verification Approved',
          `Accounts verified order expenses for ${job.jobNumber}.${verifyNotes.trim() ? ` Notes: ${verifyNotes.trim()}` : ''}`
        );
        onSaved(
          `Accounts verified expenses for ${job.jobNumber}.` +
            emailNoticeSuffix(emailRes, 'Customer')
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 rounded-[6px] border border-[#D8D8D8] bg-white p-4 text-xs">
      {/* 1. Space Survey & Assignment Bar */}
      <div className="grid grid-cols-1 gap-3 border-b border-[#F2F2F2] pb-3 sm:grid-cols-2">
        <div className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#191919]">Space Survey &amp; Certificate</span>
            <span className="rounded-[2px] bg-[#191919] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white">
              {job.spaceCertificateStatus || 'draft'}
            </span>
          </div>
          <div className="mt-1 font-mono text-xs text-[#5A5A5A]">
            {job.spaceCertificateNumber || 'Auto-Generated'} ·{' '}
            {job.spaceAllocatedSqm ? `${job.spaceAllocatedSqm} sqm` : 'Survey ready'}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {canAssign &&
              job.spaceCertificateStatus !== 'approved' &&
              job.spaceCertificateStatus !== 'issued' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await approveAndGenerateSpaceCertificateV2(
                        job.id,
                        job.spaceAllocatedSqm || 40
                      );
                      const emailRes = await notifyCustomerStep(
                        job,
                        'Space Certificate Approved & Generated',
                        `Your Space Availability Certificate for ${job.jobNumber} (BOE ${job.boeNumber}) has been approved and issued.`
                      );
                      onSaved(
                        'Space Certificate approved and generated.' +
                          emailNoticeSuffix(emailRes, 'Customer')
                      );
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Approval failed.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#852929] px-2 py-0.5 text-[11px] font-bold text-white disabled:opacity-50"
                >
                  Approve &amp; Generate Space Cert
                </button>
              )}
            {(job.spaceCertificateStatus === 'approved' ||
              job.spaceCertificateStatus === 'issued' ||
              job.spaceCertificateNumber) && (
              <button
                type="button"
                onClick={() => setShowSpaceCertPrint(true)}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#852929] underline"
              >
                <Printer className="h-3 w-3" />
                <span>Print Space Certificate</span>
              </button>
            )}
            {job.graNumber && (
              <button
                type="button"
                onClick={() => setShowGraPrint(true)}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-emerald-700 underline"
              >
                <Printer className="h-3 w-3" />
                <span>Print GRA</span>
              </button>
            )}
            {(job.ndcNumber || job.removalId) && (
              <button
                type="button"
                onClick={() => setShowNdcPrint(true)}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#191919] underline"
              >
                <Printer className="h-3 w-3" />
                <span>Print Tariff NDC</span>
              </button>
            )}
          </div>
        </div>

        <div className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 font-bold text-[#191919]">
              <UserCheck className="h-3.5 w-3.5 text-[#852929]" />
              <span>Operations Assignment</span>
            </span>
            <span className="font-mono text-[11px] font-semibold text-[#191919]">
              {job.assignedToName || 'Unassigned'}
            </span>
          </div>
          {canAssign && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <select
                value={selectedOperator}
                onChange={(e) => setSelectedOperator(e.target.value)}
                className="h-8 flex-1 rounded-[4px] border border-[#C1C1C1] bg-white px-2 text-xs"
              >
                <option value="">Select Ops Personnel…</option>
                {operators.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.fullName} ({op.email})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy || !selectedOperator}
                onClick={() => void handleAssign(selectedOperator)}
                className="h-8 cursor-pointer rounded-[4px] bg-[#191919] px-2.5 text-[11px] font-bold text-white disabled:opacity-50"
              >
                Assign
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAssign(null)}
                className="h-8 cursor-pointer rounded-[4px] bg-[#852929] px-2.5 text-[11px] font-bold text-white disabled:opacity-50"
              >
                Auto-Assign
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. Unified BOE, Receipts, Union Bills & Photos Visibility */}
      <div className="space-y-2 border-b border-[#F2F2F2] pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#191919]">
            <FileText className="h-3.5 w-3.5 text-[#852929]" />
            <span>BOE, Union Bills &amp; Photo Documentation ({docs.length})</span>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-2.5 text-[11px] font-semibold text-[#852929] hover:bg-[#852929] hover:text-white">
              <FileUp className="h-3 w-3" />
              <span>+ Upload Union Bill</span>
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                disabled={busy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleQuickUpload('union_bill', 'unloading', f);
                }}
              />
            </label>
          </div>
        </div>

        {docs.length === 0 ? (
          <div className="rounded-[4px] bg-[#F2F2F2]/60 px-3 py-2 text-[11px] text-[#5A5A5A]">
            No BOE, receipts, union bills, or operation photos uploaded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {docs.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => void handleOpenDoc(doc.filePath, doc.fileName)}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/40 px-2.5 py-1.5 text-left hover:border-[#191919]"
              >
                <div className="min-w-0">
                  <span className="block truncate font-semibold text-[#191919]">
                    {doc.fileName}
                  </span>
                  <span className="font-mono text-[10px] uppercase text-[#5A5A5A]">
                    {doc.docCategory.replace(/_/g, ' ')} · {doc.operationType}
                  </span>
                </div>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#852929]" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 3. Automated Order Expense Breakdown & Accounts Verification */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#191919]">
            <IndianRupee className="h-3.5 w-3.5 text-[#852929]" />
            <span>Automated Order Expense Breakdown</span>
          </span>
          <span
            className={`rounded-[3px] px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
              job.accountsVerificationStatus === 'verified'
                ? 'bg-[#191919] text-white'
                : job.accountsVerificationStatus === 'discrepancy'
                  ? 'bg-[#852929] text-white'
                  : 'border border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]'
            }`}
          >
            Accounts: {job.accountsVerificationStatus || 'pending'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <div className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/50 p-2">
            <span className="block text-[10px] text-[#5A5A5A]">Unloading</span>
            <span className="font-mono font-bold">{formatCurrency(summary.unloadingCharges)}</span>
          </div>
          <div className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/50 p-2">
            <span className="block text-[10px] text-[#5A5A5A]">Loading</span>
            <span className="font-mono font-bold">{formatCurrency(summary.loadingCharges)}</span>
          </div>
          <div className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/50 p-2">
            <span className="block text-[10px] text-[#5A5A5A]">Union Labour</span>
            <span className="font-mono font-bold">{formatCurrency(summary.unionLabourCharges)}</span>
          </div>
          <div className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/50 p-2">
            <span className="block text-[10px] text-[#5A5A5A]">Other</span>
            <span className="font-mono font-bold">{formatCurrency(summary.otherCharges)}</span>
          </div>
          <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] p-2">
            <span className="block text-[10px] font-semibold text-[#852929]">Total Expense</span>
            <span className="font-mono font-bold text-[#852929]">
              {formatCurrency(summary.totalExpense)}
            </span>
          </div>
        </div>

        <form onSubmit={handleAddExpense} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
          <select
            value={newExpCategory}
            onChange={(e) =>
              setNewExpCategory(e.target.value as OrderExpenseRecord['category'])
            }
            className="h-8 rounded-[4px] border border-[#C1C1C1] px-2 text-xs sm:col-span-3"
          >
            <option value="union_labour">Consolidated Union Labour Charge (Single)</option>
            <option value="unloading_charges">Unloading Charges</option>
            <option value="loading_charges">Loading Charges</option>
            <option value="other_charges">Other Charges</option>
          </select>
          <input
            type="text"
            placeholder="Description / Bill Ref"
            value={newExpDesc}
            onChange={(e) => setNewExpDesc(e.target.value)}
            className="h-8 rounded-[4px] border border-[#C1C1C1] px-2.5 text-xs sm:col-span-5"
          />
          <input
            type="number"
            min={0.01}
            step="0.01"
            placeholder="Amount (₹)"
            value={newExpAmount}
            onChange={(e) => setNewExpAmount(e.target.value)}
            className="h-8 rounded-[4px] border border-[#C1C1C1] px-2.5 font-mono text-xs sm:col-span-2"
          />
          <button
            type="submit"
            disabled={busy}
            className="h-8 cursor-pointer rounded-[4px] bg-[#191919] px-3 text-xs font-bold text-white sm:col-span-2"
          >
            + Add
          </button>
        </form>

        {canVerifyAccounts && (
          <div className="flex flex-wrap items-center gap-2 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-2.5">
            <input
              type="text"
              placeholder="Accounts verification notes…"
              value={verifyNotes}
              onChange={(e) => setVerifyNotes(e.target.value)}
              className="h-8 flex-1 rounded-[4px] border border-[#C1C1C1] bg-white px-2.5 text-xs"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleVerify('verified')}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[4px] bg-[#191919] px-3 text-xs font-bold text-white"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Verify Expenses</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleVerify('discrepancy')}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[4px] bg-[#852929] px-3 text-xs font-bold text-white"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Flag Discrepancy</span>
            </button>
          </div>
        )}

        {job.accountsVerifiedAt && (
          <div className="text-[11px] text-[#5A5A5A]">
            Accounts verification updated: {formatDateTime(job.accountsVerifiedAt)}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs text-[#852929]">
          {error}
        </div>
      )}
      {/* 4. Operations Package Dimensions, Barcodes & Vehicle Verification */}
      <OpsPackageAndBarcodePanel
        key={`ops-${job.id}`}
        job={job}
        currentRole={currentRole}
        onMutated={() => onSaved('Package details & barcodes saved.')}
      />

      {/* 5. Customer & Admin Communication */}
      <JobCommunicationPanel
        key={`comm-${job.id}`}
        jobId={job.id}
        jobNumber={job.jobNumber}
        boeNumber={job.boeNumber}
      />

      {showSpaceCertPrint && (
        <SpaceCertificatePrintModal
          job={job}
          onClose={() => setShowSpaceCertPrint(false)}
        />
      )}
      {showGraPrint && (
        <GraPrintModal job={job} onClose={() => setShowGraPrint(false)} />
      )}
      {showNdcPrint && (
        <NdcPrintModal job={job} onClose={() => setShowNdcPrint(false)} />
      )}
      {previewDoc && (
        <Modal open onClose={closePreview} title={previewDoc.fileName}>
          <div className="space-y-3">
            <div className="max-h-[72vh] overflow-auto rounded-xl border border-[#E5E3DD] bg-[#FAF9F6] p-2">
              {previewDoc.isImage ? (
                <img
                  src={previewDoc.blobUrl}
                  alt={previewDoc.fileName}
                  className="mx-auto max-h-[68vh] rounded-lg object-contain"
                />
              ) : previewDoc.isPdf ? (
                <iframe
                  src={previewDoc.blobUrl}
                  title={previewDoc.fileName}
                  className="h-[68vh] w-full rounded-lg border-0 bg-white"
                />
              ) : (
                <div className="py-10 text-center text-sm text-[#5A5A5A]">
                  Preview not available for this file type. Use Download below.
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <a
                href={previewDoc.blobUrl}
                download={previewDoc.fileName}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#191919] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#333333]"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
              <button
                type="button"
                onClick={closePreview}
                className="rounded-lg border border-[#D4D2CC] bg-white px-3 py-1.5 text-xs font-semibold text-[#191919] hover:bg-[#FAF9F6]"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

