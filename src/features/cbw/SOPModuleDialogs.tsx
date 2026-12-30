import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileUp, Lock } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { DatePicker } from '../../components/ui/DatePicker';
import { SelectDropdown, type SelectOption } from '../../components/ui/SelectDropdown';
import {
  approveHandlingActivity,
  approveSpaceCertificate,
  assignInventoryBin,
  createHandlingActivity,
  fetchJobHandlingActivities,
  fetchWarehouseBins,
  issueGra,
  prepareSpaceCertificate,
  recordInwardEta,
  recordInwardGateEntry,
  type DashboardJob,
  type HandlingActivityRecord,
  type HandlingActivityType,
  type WarehouseBinRecord,
} from '../../lib/jobsApi';
import { uploadCbwDocument } from '../../lib/documentsApi';
import { fetchJobV2Details, updateJobVasV2 } from '../../lib/v2Api';
import { formatDate, formatKg, toDateTimeLocalValue } from '../../lib/format';
import {
  emailNoticeSuffix,
  notifyCustomerStep,
  notifyCustomsDiscrepancy,
  notifySmtpBestEffort,
} from '../../lib/emailApi';

const inputClass =
  'h-10 w-full rounded-[9px] border border-[#D8D8D8] bg-[#F8F8F8] px-3 text-sm text-[#191919] placeholder:text-[#5A5A5A] focus:border-[#852929] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#852929]/25 disabled:bg-[#F2F2F2]';
const labelClass = 'mb-1.5 block text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]';
const primaryBtn =
  'inline-flex h-10 cursor-pointer items-center justify-center rounded-[9px] bg-[#852929] px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-white hover:bg-[#6E2020] disabled:opacity-55';
const secondaryBtn =
  'inline-flex h-10 cursor-pointer items-center justify-center rounded-[9px] border border-[#D8D8D8] bg-white px-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#191919] hover:bg-[#F2F2F2]';

const ErrorBox: React.FC<{ msg: string | null }> = ({ msg }) =>
  msg ? (
    <div className="flex items-start gap-2 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs text-[#852929]">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{msg}</span>
    </div>
  ) : null;

interface JobModalProps {
  open: boolean;
  job: DashboardJob;
  onClose: () => void;
  onSaved: (message: string) => void;
}

// ---------------------------------------------------------------------------
// 1. SOP 4.1.3 — Space Certificate
// ---------------------------------------------------------------------------
export const SpaceCertDialog: React.FC<JobModalProps & { canApprove: boolean }> = ({
  open,
  job,
  canApprove,
  onClose,
  onSaved,
}) => {
  const [sqm, setSqm] = useState(String(job.spaceAllocatedSqm ?? '50'));
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [docPath, setDocPath] = useState('');
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const res = await uploadCbwDocument(file, job.jobNumber, 'space-cert');
      setDocPath(res.path);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handlePrepare = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const val = Number(sqm);
    if (!Number.isFinite(val) || val <= 0) {
      setError('Enter allocated space in sqm.');
      return;
    }
    setBusy(true);
    try {
      await prepareSpaceCertificate({
        jobId: job.id,
        spaceAllocatedSqm: val,
        validUntil,
        documentUrl: docPath,
      });
      const emailRes = await notifyCustomerStep(
        job,
        'Space Certificate Generated (Draft)',
        `Allocated Space: ${val} sqm | Valid Until: ${validUntil}. Awaiting Warehouse Keeper signature.`
      );
      onSaved(
        'Space Certificate prepared (draft). Awaiting Warehouse Keeper signature.' +
          emailNoticeSuffix(emailRes, 'Customer')
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to prepare certificate.');
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (approved: boolean) => {
    if (!job.spaceCertificateId) return;
    setBusy(true);
    setError(null);
    try {
      await approveSpaceCertificate(job.spaceCertificateId, approved);
      const emailRes = await notifyCustomerStep(
        job,
        approved ? 'Space Certificate Approved & Issued' : 'Space Certificate Rejected',
        approved
          ? `Space Certificate ${job.spaceCertificateNumber || ''} (${job.spaceAllocatedSqm ?? '—'} sqm) has been signed and issued. You can now submit your arrival ETA.`
          : `Space Certificate ${job.spaceCertificateNumber || ''} was rejected by the Warehouse Keeper. Please contact Operations for updated allocation.`
      );
      onSaved(
        (approved
          ? 'Space Certificate signed and issued by Warehouse Keeper.'
          : 'Space Certificate rejected.') + emailNoticeSuffix(emailRes, 'Customer')
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Space Certificate"
      description={`${job.jobNumber} · Confirms bonded warehouse space availability only (does not replace Customs approval).`}
      width="lg"
    >
      <div className="space-y-4 text-xs">
        {job.spaceCertificateId && (
          <div className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2] p-3">
            <div className="flex items-center justify-between font-bold text-[#191919]">
              <span className="font-mono">{job.spaceCertificateNumber}</span>
              <span className="uppercase">{job.spaceCertificateStatus}</span>
            </div>
            <div className="mt-1 text-[#5A5A5A]">
              Allocated: {job.spaceAllocatedSqm} sqm
            </div>
            {canApprove && job.spaceCertificateStatus === 'draft' && (
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleApprove(true)}
                  className={primaryBtn}
                >
                  Sign &amp; Issue (Keeper)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleApprove(false)}
                  className={secondaryBtn}
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handlePrepare} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Space Allocated (sqm)</label>
              <input
                type="number"
                min={1}
                step="0.5"
                className={`${inputClass} font-mono`}
                value={sqm}
                onChange={(e) => setSqm(e.target.value)}
                required
              />
            </div>
            <DatePicker
              label="Valid Until"
              required
              size="sm"
              value={validUntil}
              onChange={setValidUntil}
            />
          </div>

          <div>
            <label className={labelClass}>Upload Signed Space Certificate PDF (Optional)</label>
            <label className="flex cursor-pointer items-center gap-2 rounded-[4px] border border-dashed border-[#C1C1C1] bg-[#F2F2F2]/60 px-3 py-2 text-xs text-[#191919] hover:border-[#191919]">
              <FileUp className="h-4 w-4 text-[#852929]" />
              <span>{uploading ? 'Uploading…' : docPath ? `Uploaded: ${docPath}` : 'Choose PDF / Image'}</span>
              <input type="file" accept=".pdf,image/*" className="hidden" onChange={handleFile} />
            </label>
          </div>

          <ErrorBox msg={error} />
          <div className="flex justify-end gap-2 border-t border-[#D8D8D8] pt-3">
            <button type="button" onClick={onClose} className={secondaryBtn}>
              Close
            </button>
            <button type="submit" disabled={busy || uploading} className={primaryBtn}>
              {busy ? 'Saving…' : 'Prepare Draft'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// 2. SOP 4.1.4 — ETA & Pre-Arrival Coordination
// ---------------------------------------------------------------------------
export const EtaDialog: React.FC<JobModalProps> = ({ open, job, onClose, onSaved }) => {
  const [eta, setEta] = useState(() => {
    const d = new Date();
    d.setHours(d.getHours() + 6, 0, 0, 0);
    return toDateTimeLocalValue(d);
  });
  const [emailRef] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const dt = new Date(eta);
    if (Number.isNaN(dt.getTime())) {
      setError('Valid ETA date and time is required.');
      return;
    }
    setBusy(true);
    try {
      await recordInwardEta({
        jobId: job.id,
        etaIso: dt.toISOString(),
        customsEmailRef: emailRef,
        notes,
      });
      const emailRes = await notifyCustomerStep(
        job,
        'Inward Arrival ETA Scheduled',
        `Expected Arrival: ${dt.toLocaleString()}${notes.trim() ? ` | Notes: ${notes.trim()}` : ''}`
      );
      onSaved(
        'Inward ETA recorded. Operations team alerted.' +
          emailNoticeSuffix(emailRes, 'Customer')
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save ETA.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pre-Arrival ETA & Arrival Instructions"
      description={`${job.jobNumber} · ${job.boeNumber}`}
      width="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div>
          <label className={labelClass}>Expected Time of Arrival (ETA)</label>
          <input
            type="datetime-local"
            className={inputClass}
            value={eta}
            onChange={(e) => setEta(e.target.value)}
            required
          />
        </div>
        <div>
          <label className={labelClass}>Special Handling / Arrival Instructions</label>
          <textarea
            className={inputClass}
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Forklift / union labour / special handling notes"
          />
        </div>
        <ErrorBox msg={error} />
        <div className="flex justify-end gap-2 border-t border-[#D8D8D8] pt-3">
          <button type="button" onClick={onClose} className={secondaryBtn}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={primaryBtn}>
            {busy ? 'Saving…' : 'Save ETA & Alert Ops'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// 3. SOP 4.1.5 / 4.1.11 — Security Physical Inward Register
// ---------------------------------------------------------------------------
export const GateInDialog: React.FC<JobModalProps> = ({ open, job, onClose, onSaved }) => {
  const [vehicle, setVehicle] = useState('');
  const [driver, setDriver] = useState('');
  const [otlRef, setOtlRef] = useState('');
  const [pkgs, setPkgs] = useState(String(job.packages));
  const [gorodSig, setGorodSig] = useState('');
  const [driverSig, setDriverSig] = useState('');
  const [customsSig, setCustomsSig] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await recordInwardGateEntry({
        jobId: job.id,
        vehicleNumber: vehicle,
        driverName: driver,
        otlOrEscortRef: otlRef,
        packageCountReceived: Number(pkgs) || job.packages,
        gorodSig,
        driverSig,
        customsSig,
        notes,
      });
      const emailRes = await notifyCustomerStep(
        job,
        'Vehicle Arrived at Warehouse Gate',
        `Vehicle ${vehicle.trim().toUpperCase()} checked in at Security Gate (${Number(pkgs) || job.packages} packages). Proceeding to unloading & weighment.`
      );
      onSaved(
        'Physical inward gate register logged. Vehicle directed to acceptance zone.' +
          emailNoticeSuffix(emailRes, 'Customer')
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log gate entry.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Security Inward Gate Register"
      description={`${job.jobNumber} · Permanent gate backup log before unloading.`}
      width="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Vehicle Registration *</label>
            <input
              className={`${inputClass} font-mono uppercase`}
              required
              value={vehicle}
              onChange={(e) => setVehicle(e.target.value)}
              placeholder="KL-01-AB-1234"
            />
          </div>
          <div>
            <label className={labelClass}>Driver Name *</label>
            <input
              className={inputClass}
              required
              value={driver}
              onChange={(e) => setDriver(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>OTL / Customs Escort Ref *</label>
            <input
              className={`${inputClass} font-mono`}
              required
              value={otlRef}
              onChange={(e) => setOtlRef(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Package Count *</label>
            <input
              type="number"
              min={1}
              className={inputClass}
              required
              value={pkgs}
              onChange={(e) => setPkgs(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Gorod Security Signature *</label>
            <input
              className={inputClass}
              required
              value={gorodSig}
              onChange={(e) => setGorodSig(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Driver Signature *</label>
            <input
              className={inputClass}
              required
              value={driverSig}
              onChange={(e) => setDriverSig(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Customs Inspector Signature (If Escorted)</label>
            <input
              className={inputClass}
              value={customsSig}
              onChange={(e) => setCustomsSig(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Gate Notes</label>
            <input className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <ErrorBox msg={error} />
        <div className="flex justify-end gap-2 border-t border-[#D8D8D8] pt-3">
          <button type="button" onClick={onClose} className={secondaryBtn}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={primaryBtn}>
            {busy ? 'Logging…' : 'Log Inward Gate Entry'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// 4. SOP 4.1.9 — Bin Allocation & Barcode Scan
// ---------------------------------------------------------------------------
export const AssignBinDialog: React.FC<JobModalProps> = ({ open, job, onClose, onSaved }) => {
  const [bins, setBins] = useState<WarehouseBinRecord[]>([]);
  const [binCode, setBinCode] = useState('BAY-A-01');
  const [barcode, setBarcode] = useState(`BC-${job.jobNumber}`);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    void fetchWarehouseBins().then((list) => {
      setBins(list);
      if (list.length > 0) setBinCode(list[0].binCode);
    });
  }, [open]);

  const binOptions: Array<SelectOption<string>> =
    bins.length > 0
      ? bins.map((b) => ({
          value: b.binCode,
          label: `${b.binCode} — ${b.zoneName}`,
          description: `${b.capacitySqm} sqm${b.isOccupied ? ' · Occupied' : ' · Available'}`,
        }))
      : [
          { value: 'BAY-A-01', label: 'BAY-A-01 — Covered Storage Bay A' },
          { value: 'BAY-A-02', label: 'BAY-A-02 — Covered Storage Bay A' },
          { value: 'BAY-B-01', label: 'BAY-B-01 — Heavy Handling Bay B' },
        ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await assignInventoryBin({ jobId: job.id, binCode, barcodeLabel: barcode, notes });
      const emailRes = await notifyCustomerStep(
        job,
        'Cargo Barcoded & Stored in Warehouse Bin',
        `Assigned Bin: ${binCode} | Barcode: ${barcode}.`
      );
      onSaved(
        `Cargo barcoded (${barcode}) and stored in ${binCode}.` +
          emailNoticeSuffix(emailRes, 'Customer')
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign bin.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Bin Allocation & Barcode Scan"
      description={`${job.jobNumber} · Verified ${formatKg(job.actualWeightKg)}`}
      width="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <SelectDropdown
          label="Assigned Warehouse Bin *"
          value={binCode}
          onChange={setBinCode}
          options={binOptions}
        />
        <div>
          <label className={labelClass}>Scanned Barcode Label *</label>
          <input
            className={`${inputClass} font-mono`}
            required
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
          />
        </div>
        <div>
          <label className={labelClass}>Storage Notes</label>
          <input className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <ErrorBox msg={error} />
        <div className="flex justify-end gap-2 border-t border-[#D8D8D8] pt-3">
          <button type="button" onClick={onClose} className={secondaryBtn}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={primaryBtn}>
            {busy ? 'Storing…' : 'Confirm Bin & Barcode'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// 5. SOP 4.1.10 & 4.1.12 — Goods Received Acknowledgement (GRA)
// ---------------------------------------------------------------------------
export const GraDialog: React.FC<JobModalProps> = ({ open, job, onClose, onSaved }) => {
  const [discrepancies, setDiscrepancies] = useState(
    job.escalationTriggered
      ? `Weight variance ${job.weightVarianceKg ?? 0} kg recorded against BOE.`
      : ''
  );
  const [sealApplied, setSealApplied] = useState(true);
  const [emailedCustomer, setEmailedCustomer] = useState(true);
  const [vasApplicable, setVasApplicable] = useState<boolean>(Boolean(job.vasApplicable));
  const [vasAccounted, setVasAccounted] = useState<boolean>(job.vasAccounted !== false);
  const [docPath, setDocPath] = useState('');
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchJobV2Details(job.id)
      .then((details) => {
        if (!active || !details) return;
        setVasApplicable(Boolean(details.vasApplicable));
        setVasAccounted(details.vasAccounted !== false);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [job.id]);

  const vasPending = vasApplicable && !vasAccounted;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadCbwDocument(file, job.jobNumber, 'gra');
      setDocPath(res.path);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (vasPending) {
      setError('Value Added Services (VAS) must be recorded and accounted for before issuing GRA.');
      return;
    }
    setBusy(true);
    try {
      if (vasApplicable && vasAccounted) {
        await updateJobVasV2(job.id, true, true);
      }
      await issueGra({
        jobId: job.id,
        discrepanciesNoted: discrepancies,
        officialSeal: sealApplied,
        emailedToCustomer: emailedCustomer,
        emailedToCustoms: false,
        documentUrl: docPath,
      });

      const notices: string[] = [];
      if (emailedCustomer) {
        const res = await notifySmtpBestEffort({
          recipientRole: 'customer',
          jobId: job.id,
          subject: `Goods Received Acknowledgement (GRA): ${job.jobNumber} (BOE ${job.boeNumber})`,
          body: [
            `Goods Received Acknowledgement issued for ${job.jobNumber} (BOE ${job.boeNumber}).`,
            `Actual Weight: ${formatKg(job.actualWeightKg)} | Packages: ${job.actualPackageCount ?? job.packages}`,
            discrepancies.trim()
              ? `Discrepancies Noted: ${discrepancies.trim()}`
              : 'Received in good order without discrepancies.',
          ].join('\n'),
        });
        notices.push(emailNoticeSuffix(res, 'Customer'));
      }
      if (discrepancies.trim()) {
        const res = await notifyCustomsDiscrepancy({
          jobId: job.id,
          jobNumber: job.jobNumber,
          boeNumber: job.boeNumber,
          customerName: job.customerName,
          title: 'GRA Discrepancy Notice',
          details: [
            `Actual Weight: ${formatKg(job.actualWeightKg)} | Packages: ${job.actualPackageCount ?? job.packages}`,
            `Discrepancy: ${discrepancies.trim()}`,
          ],
        });
        notices.push(emailNoticeSuffix(res, 'Customs'));
      }

      onSaved('Goods Received Acknowledgement (GRA) issued and receipt closed.' + notices.join(''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to issue GRA.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Issue Goods Received Acknowledgement"
      description={`${job.jobNumber} · Actual ${formatKg(job.actualWeightKg)} · ${job.actualPackageCount ?? job.packages} pkgs`}
      width="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        {vasApplicable && (
          <div
            className={`rounded-[4px] border px-3 py-2 text-xs ${
              vasPending
                ? 'border-[#852929] bg-[#F4E9E9] text-[#852929]'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {vasPending ? (
              <label className="flex cursor-pointer items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={vasAccounted}
                  onChange={(e) => setVasAccounted(e.target.checked)}
                />
                <span>
                  Value Added Services (VAS) applicable — tick once all VAS items are recorded &amp; accounted before issuing GRA.
                </span>
              </label>
            ) : (
              <span className="font-semibold">✓ Applicable Value Added Services (VAS) accounted for.</span>
            )}
          </div>
        )}

        <div>
          <label className={labelClass}>
            Discrepancies Noted {job.escalationTriggered && <span className="text-[#852929]">*</span>}
          </label>
          <textarea
            className={inputClass}
            rows={2}
            value={discrepancies}
            onChange={(e) => setDiscrepancies(e.target.value)}
            placeholder="Leave blank only if received without any discrepancy"
          />
        </div>

        <div className="space-y-2 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-3">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={sealApplied} onChange={(e) => setSealApplied(e.target.checked)} />
            <span>Gorod Logistics official seal applied &amp; signed</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={emailedCustomer} onChange={(e) => setEmailedCustomer(e.target.checked)} />
            <span>Shared with Customer (Space Certificate &amp; GRA portal)</span>
          </label>
        </div>

        <div>
          <label className={labelClass}>Upload Signed GRA PDF (Optional)</label>
          <label className="flex cursor-pointer items-center gap-2 rounded-[4px] border border-dashed border-[#C1C1C1] bg-[#F2F2F2]/60 px-3 py-2 text-xs text-[#191919]">
            <FileUp className="h-4 w-4 text-[#852929]" />
            <span>{uploading ? 'Uploading…' : docPath ? `Uploaded: ${docPath}` : 'Choose Signed GRA PDF'}</span>
            <input type="file" accept=".pdf,image/*" className="hidden" onChange={handleFile} />
          </label>
        </div>

        <ErrorBox msg={error} />
        <div className="flex justify-end gap-2 border-t border-[#D8D8D8] pt-3">
          <button type="button" onClick={onClose} className={secondaryBtn}>
            Cancel
          </button>
          <button type="submit" disabled={busy || uploading} className={primaryBtn}>
            {busy ? 'Issuing…' : 'Issue GRA & Close Receipt'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// 6. SOP 4.3 — Handling & Storage Activities
// ---------------------------------------------------------------------------
const HANDLING_OPTIONS: Array<SelectOption<HandlingActivityType>> = [
  { value: 'section_64_operations', label: 'Section 64 Operations (Sort / Label / Repack)' },
  { value: 'government_sampling', label: 'Government Agency Sampling' },
  { value: 'warehousing_extension', label: 'Section 61 Warehousing Period Extension' },
  { value: 'bank_guarantee_record', label: 'Bank Guarantee Executed / Renewed' },
  { value: 'relinquishment_of_goods', label: 'Section 68 Relinquishment of Goods' },
];

export const HandlingDialog: React.FC<JobModalProps & { canApprove: boolean }> = ({
  open,
  job,
  canApprove,
  onClose,
  onSaved,
}) => {
  const [items, setItems] = useState<HandlingActivityRecord[]>([]);
  const [activityType, setActivityType] = useState<HandlingActivityType>('section_64_operations');
  const [activityDate, setActivityDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [purpose, setPurpose] = useState('');
  const [agency, setAgency] = useState('');
  const [orderRef, setOrderRef] = useState('');
  const [qty, setQty] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [origExpiry, setOrigExpiry] = useState('');
  const [extExpiry, setExtExpiry] = useState('');
  const [bgAmount, setBgAmount] = useState('');
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    void fetchJobHandlingActivities(job.id).then(setItems).catch(() => undefined);
  }, [open, job.id]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadCbwDocument(file, job.jobNumber, 'handling');
      setMediaUrls((prev) => [...prev, res.path]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await createHandlingActivity({
        jobId: job.id,
        activityType,
        activityDate,
        description,
        purpose,
        samplingAgency: activityType === 'government_sampling' ? agency : undefined,
        samplingRef: activityType === 'government_sampling' ? orderRef : undefined,
        sampleQty: activityType === 'government_sampling' && qty ? Number(qty) : undefined,
        sampleUnit: activityType === 'government_sampling' ? unit : undefined,
        originalExpiry: activityType === 'warehousing_extension' ? origExpiry : undefined,
        extendedExpiry: activityType === 'warehousing_extension' ? extExpiry : undefined,
        extensionOrder: activityType === 'warehousing_extension' ? orderRef : undefined,
        bgAmount: activityType === 'bank_guarantee_record' && bgAmount ? Number(bgAmount) : undefined,
        bgExpiry: activityType === 'bank_guarantee_record' ? extExpiry : undefined,
        bgRef: activityType === 'bank_guarantee_record' ? orderRef : undefined,
        relinquishPkgs: activityType === 'relinquishment_of_goods' && qty ? Number(qty) : undefined,
        relinquishOrder: activityType === 'relinquishment_of_goods' ? orderRef : undefined,
        mediaUrls,
      });
      onSaved('Handling & storage activity logged against Job Number.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log activity.');
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (id: string) => {
    setBusy(true);
    try {
      await approveHandlingActivity(id, true);
      const updated = await fetchJobHandlingActivities(job.id);
      setItems(updated);
      const approvedItem = updated.find((item) => item.id === id);
      const emailRes = await notifyCustomerStep(
        job,
        'Handling / Storage Activity Approved',
        `${approvedItem ? approvedItem.activityType.replace(/_/g, ' ') : 'Activity'} approved by Warehouse Keeper.`
      );
      onSaved(
        'Handling activity approved by Warehouse Keeper.' +
          emailNoticeSuffix(emailRes, 'Customer')
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Handling & Storage Activities"
      description={`${job.jobNumber} · Section 64, Sampling, Extensions (Sec 61), Bank Guarantees & Relinquishment (Sec 68).`}
      width="2xl"
    >
      <div className="space-y-4 text-xs">
        {items.length > 0 && (
          <div className="space-y-2 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-3">
            <div className="font-bold uppercase tracking-wider text-[#5A5A5A]">
              Recorded Activities ({items.length})
            </div>
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[#D8D8D8] bg-white px-3 py-2"
              >
                <div>
                  <div className="font-bold text-[#191919]">
                    {item.activityType.replace(/_/g, ' ')} · {formatDate(item.activityDate)}
                  </div>
                  <div className="text-[#5A5A5A]">
                    {item.description || item.purpose || 'Logged'} · Media: {item.mediaUrls.length}
                  </div>
                </div>
                {item.warehouseKeeperApproved ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#191919]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> APPROVED
                  </span>
                ) : canApprove ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleApprove(item.id)}
                    className="h-7 cursor-pointer rounded-[3px] bg-[#852929] px-2.5 text-[11px] font-bold text-white"
                  >
                    Approve (Keeper)
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#852929]">
                    <Lock className="h-3 w-3" /> Pending Keeper
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectDropdown
              label="Activity Type *"
              value={activityType}
              onChange={setActivityType}
              options={HANDLING_OPTIONS}
            />
            <DatePicker
              label="Activity Date"
              required
              size="sm"
              value={activityDate}
              onChange={setActivityDate}
            />

            {activityType === 'government_sampling' && (
              <>
                <div>
                  <label className={labelClass}>Agency Name</label>
                  <input className={inputClass} value={agency} onChange={(e) => setAgency(e.target.value)} placeholder="FSSAI / Customs / PQ" />
                </div>
                <div>
                  <label className={labelClass}>Sample Qty &amp; Unit</label>
                  <div className="flex gap-2">
                    <input type="number" step="0.01" className={inputClass} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" />
                    <input className="w-24 rounded-[4px] border border-[#C1C1C1] px-2 text-xs" value={unit} onChange={(e) => setUnit(e.target.value)} />
                  </div>
                </div>
              </>
            )}

            {activityType === 'warehousing_extension' && (
              <>
                <DatePicker
                  label="Original Expiry Date"
                  size="sm"
                  value={origExpiry}
                  onChange={setOrigExpiry}
                />
                <DatePicker
                  label="Extended Expiry Date"
                  size="sm"
                  value={extExpiry}
                  onChange={setExtExpiry}
                />
              </>
            )}

            {activityType === 'bank_guarantee_record' && (
              <>
                <div>
                  <label className={labelClass}>Bank Guarantee Amount (INR)</label>
                  <input type="number" className={inputClass} value={bgAmount} onChange={(e) => setBgAmount(e.target.value)} />
                </div>
                <DatePicker
                  label="BG Expiry Date"
                  size="sm"
                  value={extExpiry}
                  onChange={setExtExpiry}
                />
              </>
            )}

            {activityType === 'relinquishment_of_goods' && (
              <div>
                <label className={labelClass}>Packages Proposed for Relinquishment</label>
                <input type="number" min={1} className={inputClass} value={qty} onChange={(e) => setQty(e.target.value)} />
              </div>
            )}

            <div>
              <label className={labelClass}>Customs Order / Reference</label>
              <input className={`${inputClass} font-mono`} value={orderRef} onChange={(e) => setOrderRef(e.target.value)} />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>Description / Scope</label>
              <input className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Details of Section 64 / handling / extension" />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>Purpose / Reason</label>
              <input className={inputClass} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>Upload Order / Before-After Photos / PDF ({mediaUrls.length} attached)</label>
              <label className="flex cursor-pointer items-center gap-2 rounded-[4px] border border-dashed border-[#C1C1C1] bg-[#F2F2F2]/60 px-3 py-2 text-xs text-[#191919]">
                <FileUp className="h-4 w-4 text-[#852929]" />
                <span>{uploading ? 'Uploading…' : 'Attach Photo or PDF'}</span>
                <input type="file" accept=".pdf,image/*" className="hidden" onChange={handleUpload} />
              </label>
            </div>
          </div>

          <ErrorBox msg={error} />
          <div className="flex justify-end gap-2 border-t border-[#D8D8D8] pt-3">
            <button type="button" onClick={onClose} className={secondaryBtn}>
              Close
            </button>
            <button type="submit" disabled={busy || uploading} className={primaryBtn}>
              {busy ? 'Saving…' : 'Log Activity'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
