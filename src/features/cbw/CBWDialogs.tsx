import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileUp, Lock } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { DatePicker } from '../../components/ui/DatePicker';
import { SelectDropdown, type SelectOption } from '../../components/ui/SelectDropdown';
import { CBW_DETAILS, REMOVAL_TYPES } from '../sop/sopData';
import { extractPdfDocumentDetails } from '../../lib/documentsApi';
import {
  createInwardJob,
  gateOut,
  issueNdc,
  issueOutpass,
  logCustomsNotification,
  recordInwardReweighment,
  recordInwardScaleWeighment,
  recordOutwardWeighment,
  requestRemoval,
  resolveWeightEscalation,
  type DashboardJob,
  type RemovalType,
} from '../../lib/jobsApi';
import { WeighingStationPanel, type WeightInputMode } from '../weighing/WeighingStationPanel';
import type {
  CapturedScaleReading,
  MeasurementPurpose,
} from '../weighing/types';
import {
  formatCurrency,
  formatDateTime,
  formatKg,
  toDateTimeLocalValue,
} from '../../lib/format';
import {
  persistOperationDocsAndExpenses,
  StandardOperationDocsSection,
  type OperationExpenseInputs,
} from './StandardOperationDocsSection';
import {
  validateOperationDocumentation,
  type StandardOperationDocsState,
} from './orderExpenses';
import { BarcodeSvg } from '../../components/ui/BarcodeSvg';
import { buildJobTariffNdcBreakdown } from './tariffNdc';
import { fetchRemovalV2Details, type RemovalV2Details } from '../../lib/v2Api';
import { useAutosaveDraft } from '../../lib/offlineSync';
import {
  emailNoticeSuffix,
  fetchCustomsOfficerEmail,
  notifyCustomerStep,
  notifyCustomsDiscrepancy,
  notifySmtpBestEffort,
  sendSmtpEmail,
} from '../../lib/emailApi';

const inputClass =
  'h-10 w-full rounded-[9px] border border-[#D8D8D8] bg-[#F8F8F8] px-3.5 text-sm text-[#191919] placeholder:text-[#5A5A5A] focus:border-[#852929] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#852929]/25 disabled:bg-[#F2F2F2] disabled:text-[#5A5A5A]';
const textareaClass =
  'w-full rounded-[9px] border border-[#D8D8D8] bg-[#F8F8F8] px-3.5 py-2.5 text-sm text-[#191919] placeholder:text-[#5A5A5A] focus:border-[#852929] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#852929]/25 disabled:bg-[#F2F2F2] disabled:text-[#5A5A5A]';
const labelClass =
  'mb-1.5 block text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]';
const primaryButtonClass =
  'inline-flex h-10 cursor-pointer items-center justify-center rounded-[9px] bg-[#852929] px-5 text-[11px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#6E2020] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#191919] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';
const secondaryButtonClass =
  'inline-flex h-10 cursor-pointer items-center justify-center rounded-[9px] border border-[#D8D8D8] bg-white px-5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#191919] transition-colors hover:bg-[#F2F2F2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#191919]';

const DialogError: React.FC<{ message: string | null }> = ({ message }) => {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2.5 text-xs font-medium leading-relaxed text-[#852929]"
    >
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
};

const DialogNotice: React.FC<{ message: string }> = ({ message }) => (
  <div className="flex items-start gap-2 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2] px-3 py-2.5 text-xs leading-relaxed text-[#191919]">
    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#191919]" />
    <span>{message}</span>
  </div>
);

const FormActions: React.FC<{
  busy: boolean;
  busyLabel: string;
  submitLabel: string;
  onCancel: () => void;
  disabled?: boolean;
}> = ({ busy, busyLabel, submitLabel, onCancel, disabled }) => (
  <div className="flex items-center justify-end gap-2 border-t border-[#D8D8D8] pt-4">
    <button type="button" className={secondaryButtonClass} onClick={onCancel}>
      Cancel
    </button>
    <button type="submit" className={primaryButtonClass} disabled={busy || disabled}>
      {busy ? busyLabel : submitLabel}
    </button>
  </div>
);

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

interface DialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

interface JobDialogProps extends DialogProps {
  job: DashboardJob;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

// ---------------------------------------------------------------------------
// New inward job
// ---------------------------------------------------------------------------

export interface NewJobPrefillCustomer {
  customerName: string;
  iecCode: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  addressLine: string;
  city: string;
}

export const NewJobDialog: React.FC<
  DialogProps & { prefillCustomer?: NewJobPrefillCustomer | null }
> = ({ open, onClose, onSaved, prefillCustomer }) => {
  const [form, setForm] = useState({
    customerName: prefillCustomer?.customerName || '',
    iecCode: prefillCustomer?.iecCode || '',
    contactPerson: prefillCustomer?.contactPerson || '',
    contactEmail: prefillCustomer?.contactEmail || '',
    contactPhone: prefillCustomer?.contactPhone || '',
    addressLine: prefillCustomer?.addressLine || '',
    city: prefillCustomer?.city || 'Thiruvananthapuram',
    boeNumber: '',
    boeDate: todayIso(),
    bondNumber: '',
    portCode: '',
    warehouseCode: '',
    chaName: '',
    igmNumber: '',
    mawbNumber: '',
    invoiceNumber: '',
    assessableValueInr: '',
    cargoDesc: '',
    packages: '1',
    declaredWeightKg: '',
  });
  const [busy, setBusy] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [boeFile, setBoeFile] = useState<File | null>(null);
  const [extractedNote, setExtractedNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const update = (key: keyof typeof form, value: string) =>
    setForm((previous) => ({ ...previous, [key]: value }));

  const handleBoePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(null);
    setExtractedNote(null);
    setExtracting(true);
    try {
      const extracted = await extractPdfDocumentDetails(file);
      setBoeFile(file);
      setForm((prev) => ({
        ...prev,
        customerName: extracted.customerName || prev.customerName,
        iecCode: extracted.iecCode || prev.iecCode,
        addressLine: extracted.addressLine || prev.addressLine,
        city: extracted.city || prev.city,
        boeNumber: extracted.boeNumber || prev.boeNumber,
        boeDate: extracted.boeDate || prev.boeDate,
        bondNumber: extracted.bondNumber || prev.bondNumber,
        portCode: extracted.portCode || prev.portCode,
        warehouseCode: extracted.warehouseCode || prev.warehouseCode,
        chaName: extracted.chaName || prev.chaName,
        igmNumber: extracted.igmNumber || prev.igmNumber,
        mawbNumber: extracted.mawbNumber || prev.mawbNumber,
        invoiceNumber: extracted.invoiceNumber || prev.invoiceNumber,
        assessableValueInr: extracted.assessableValueInr || prev.assessableValueInr,
        cargoDesc: extracted.cargoDesc || prev.cargoDesc,
        packages: extracted.packages ? String(extracted.packages) : prev.packages,
        declaredWeightKg: extracted.declaredWeightKg
          ? String(extracted.declaredWeightKg)
          : prev.declaredWeightKg,
      }));
      setExtractedNote(
        `Extracted fields from ${file.name}. Review and verify all values before saving.`
      );
    } catch (err) {
      setError(errorText(err, 'Could not read PDF. Enter details manually.'));
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const packages = Number(form.packages);
    const weight = Number(form.declaredWeightKg);
    if (!/^[A-Za-z0-9]{10}$/.test(form.iecCode.trim())) {
      setError('IEC code must be exactly 10 alphanumeric characters.');
      return;
    }
    if (!form.boeDate) {
      setError('BOE filing date is required.');
      return;
    }
    if (!Number.isFinite(packages) || packages <= 0) {
      setError('Package count must be greater than zero.');
      return;
    }
    if (!Number.isFinite(weight) || weight <= 0) {
      setError('Declared gross weight must be greater than zero.');
      return;
    }

    setBusy(true);
    try {
      const jobId = await createInwardJob({
        customerName: form.customerName,
        iecCode: form.iecCode,
        contactPerson: form.contactPerson,
        contactEmail: form.contactEmail,
        contactPhone: form.contactPhone,
        addressLine: form.addressLine,
        city: form.city,
        boeNumber: form.boeNumber,
        boeDate: form.boeDate,
        bondNumber: form.bondNumber,
        portCode: form.portCode,
        cargoDesc: form.cargoDesc,
        packages,
        declaredWeightKg: weight,
        boeFile: boeFile || undefined,
      });
      const emailRes = await notifySmtpBestEffort({
        recipientRole: 'customer',
        to: form.contactEmail,
        jobId,
        subject: `Inward Bonded Shipment Registered: BOE ${form.boeNumber}`,
        body: [
          `Hello ${form.contactPerson || form.customerName},`,
          '',
          `Your inward consignment for BOE ${form.boeNumber} has been registered at Gorod Logistics (TRV1U001).`,
          `Cargo: ${form.cargoDesc}`,
          `Packages: ${packages} | Declared Weight: ${weight} kg`,
        ].join('\n'),
      });
      onSaved(
        'Inward job registered. The 1:1 BOE-to-job record is now open.' +
          emailNoticeSuffix(emailRes, 'Customer')
      );
    } catch (submitError) {
      setError(errorText(submitError, 'Could not create the job.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Register inward shipment"
      sopTag="SOP 4.1.1"
      description="Create a new job for one Bill of Entry."
      width="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-dashed border-[#C1C1C1] bg-white px-4 py-2.5">
          <div className="text-xs text-[#5A5A5A]">
            <strong className="text-[#191919]">PDF Pre-Fill:</strong> Upload BOE / Invoice PDF to extract details and verify.
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#191919] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#333333]">
              <FileUp className="h-3.5 w-3.5" />
              <span>{extracting ? 'Extracting…' : boeFile ? boeFile.name.slice(0, 20) : 'Upload BOE PDF'}</span>
              <input
                type="file"
                accept=".pdf"
                className="hidden"
                disabled={extracting}
                onChange={handleBoePdfUpload}
              />
            </label>
            {boeFile && !extracting && (
              <button
                type="button"
                onClick={() => {
                  setBoeFile(null);
                  setExtractedNote(null);
                }}
                className="cursor-pointer rounded-[4px] border border-[#D8D8D8] px-2 py-1 text-xs font-semibold text-[#5A5A5A] hover:bg-[#F2F2F2]"
              >
                Clear PDF
              </button>
            )}
          </div>
        </div>

        {extractedNote && <DialogNotice message={extractedNote} />}

        <div className="space-y-3 rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/40 p-4">
          <div className="text-sm font-semibold text-[#191919]">
            1. Customer Details
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="new-customer">
                Customer / importer name <span className="text-[#852929]">*</span>
              </label>
              <input
                id="new-customer"
                className={inputClass}
                required
                value={form.customerName}
                onChange={(e) => update('customerName', e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="new-iec">
                IEC code (10 chars) <span className="text-[#852929]">*</span>
              </label>
              <input
                id="new-iec"
                className={`${inputClass} font-mono uppercase`}
                required
                maxLength={10}
                value={form.iecCode}
                onChange={(e) => update('iecCode', e.target.value)}
                placeholder="IEC0801001"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="new-contact-person">
                Contact person <span className="text-[#852929]">*</span>
              </label>
              <input
                id="new-contact-person"
                className={inputClass}
                required
                value={form.contactPerson}
                onChange={(e) => update('contactPerson', e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="new-contact-email">
                Contact email <span className="text-[#852929]">*</span>
              </label>
              <input
                id="new-contact-email"
                type="email"
                className={inputClass}
                required
                value={form.contactEmail}
                onChange={(e) => update('contactEmail', e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="new-contact-phone">
                Contact phone <span className="text-[#852929]">*</span>
              </label>
              <input
                id="new-contact-phone"
                className={inputClass}
                required
                value={form.contactPhone}
                onChange={(e) => update('contactPhone', e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="new-city">
                City <span className="text-[#852929]">*</span>
              </label>
              <input
                id="new-city"
                className={inputClass}
                required
                value={form.city}
                onChange={(e) => update('city', e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="new-address">
                Registered address <span className="text-[#852929]">*</span>
              </label>
              <input
                id="new-address"
                className={inputClass}
                required
                value={form.addressLine}
                onChange={(e) => update('addressLine', e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="space-y-3 rounded-[6px] border border-[#D8D8D8] bg-white p-4">
          <div className="text-sm font-semibold text-[#191919]">
            2. Bill of Entry &amp; Cargo Details
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="new-boe">
                Into-bond BOE number <span className="text-[#852929]">*</span>
              </label>
              <input
                id="new-boe"
                className={`${inputClass} font-mono`}
                required
                value={form.boeNumber}
                onChange={(e) => update('boeNumber', e.target.value)}
                placeholder="BOE-9081234"
              />
            </div>
            <DatePicker
              id="new-boe-date"
              label="BOE filing date"
              required
              size="sm"
              value={form.boeDate}
              onChange={(val) => update('boeDate', val)}
            />
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="new-cargo">
                Cargo description <span className="text-[#852929]">*</span>
              </label>
              <input
                id="new-cargo"
                className={inputClass}
                required
                value={form.cargoDesc}
                onChange={(e) => update('cargoDesc', e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="new-packages">
                Declared package count <span className="text-[#852929]">*</span>
              </label>
              <input
                id="new-packages"
                type="number"
                min={1}
                className={`${inputClass} font-mono tabular-nums`}
                required
                value={form.packages}
                onChange={(e) => update('packages', e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="new-weight">
                Declared gross weight (kg) <span className="text-[#852929]">*</span>
              </label>
              <input
                id="new-weight"
                type="number"
                min={0.01}
                step="0.01"
                className={`${inputClass} font-mono tabular-nums`}
                required
                value={form.declaredWeightKg}
                onChange={(e) => update('declaredWeightKg', e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="space-y-3 rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/40 p-4">
          <div className="text-sm font-semibold text-[#191919]">
            3. Bond, Port &amp; Customs Details (Optional / PDF Pre-Fill)
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="new-bond">
                Bond number
              </label>
              <input
                id="new-bond"
                className={`${inputClass} font-mono`}
                value={form.bondNumber}
                onChange={(e) => update('bondNumber', e.target.value)}
                placeholder="2002625674"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="new-port">
                Port code
              </label>
              <input
                id="new-port"
                className={`${inputClass} font-mono uppercase`}
                value={form.portCode}
                onChange={(e) => update('portCode', e.target.value)}
                placeholder="INTRV4"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="new-wh-code">
                Warehouse code
              </label>
              <input
                id="new-wh-code"
                className={`${inputClass} font-mono uppercase`}
                value={form.warehouseCode}
                onChange={(e) => update('warehouseCode', e.target.value)}
                placeholder="TRV1U001"
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="new-cha">
                Customs broker (CHA)
              </label>
              <input
                id="new-cha"
                className={inputClass}
                value={form.chaName}
                onChange={(e) => update('chaName', e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="new-mawb">
                MAWB / IGM ref
              </label>
              <input
                id="new-mawb"
                className={`${inputClass} font-mono`}
                value={form.mawbNumber || form.igmNumber}
                onChange={(e) => update('mawbNumber', e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="new-invoice">
                Invoice no. &amp; value
              </label>
              <input
                id="new-invoice"
                className={inputClass}
                value={form.invoiceNumber}
                onChange={(e) => update('invoiceNumber', e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="new-assess-val">
                Assessable value (INR)
              </label>
              <input
                id="new-assess-val"
                className={`${inputClass} font-mono`}
                value={form.assessableValueInr}
                onChange={(e) => update('assessableValueInr', e.target.value)}
              />
            </div>
          </div>
        </div>

        <DialogError message={error} />
        <FormActions
          busy={busy}
          busyLabel="Registering…"
          submitLabel="Open job record"
          onCancel={onClose}
        />
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// Weighment
// ---------------------------------------------------------------------------

const CHECKPOINT_LABELS: Array<{
  key: keyof Checkpoints;
  label: string;
}> = [
  { key: 'chk_job_docs_matched', label: 'Job documents matched' },
  { key: 'chk_vehicle_photo_recorded', label: 'Vehicle photo recorded' },
  { key: 'chk_otl_escort_verified', label: 'OTL / Customs escort verified' },
  { key: 'chk_cargo_desc_matched', label: 'Cargo description matched' },
  { key: 'chk_package_count_checked', label: 'Package count checked' },
  { key: 'chk_cargo_condition_checked', label: 'Cargo condition checked' },
  { key: 'chk_weight_identified', label: 'Weight identified on scale' },
  { key: 'chk_customs_attendance_checked', label: 'Customs attendance checked' },
  { key: 'chk_unloading_readiness_confirmed', label: 'Unloading readiness confirmed' },
];

type Checkpoints = {
  chk_job_docs_matched: boolean;
  chk_vehicle_photo_recorded: boolean;
  chk_otl_escort_verified: boolean;
  chk_cargo_desc_matched: boolean;
  chk_package_count_checked: boolean;
  chk_cargo_condition_checked: boolean;
  chk_weight_identified: boolean;
  chk_customs_attendance_checked: boolean;
  chk_unloading_readiness_confirmed: boolean;
};

const EMPTY_CHECKPOINTS: Checkpoints = {
  chk_job_docs_matched: false,
  chk_vehicle_photo_recorded: false,
  chk_otl_escort_verified: false,
  chk_cargo_desc_matched: false,
  chk_package_count_checked: false,
  chk_cargo_condition_checked: false,
  chk_weight_identified: false,
  chk_customs_attendance_checked: false,
  chk_unloading_readiness_confirmed: false,
};

const ARRIVAL_SECURITY_OPTIONS: Array<SelectOption<'otl' | 'customs_escort'>> = [
  {
    value: 'otl',
    label: 'OTL Seal',
    badge: 'SEAL',
    description: 'Customs One-Time-Lock affixed at port/dispatch',
  },
  {
    value: 'customs_escort',
    label: 'Customs Escort',
    badge: 'OFFICER',
    description: 'Accompanied by designated Preventive/Bond Officer',
  },
];

type OtlCondition = 'intact' | 'broken' | 'tampered' | 'missing' | 'inconsistent';

const OTL_CONDITION_OPTIONS: Array<SelectOption<OtlCondition>> = [
  { value: 'intact', label: 'Intact', badge: 'CLEARED', description: 'Seal intact & matches manifest' },
  { value: 'broken', label: 'Broken', badge: 'HOLD', description: 'Requires Customs escalation' },
  { value: 'tampered', label: 'Tampered', badge: 'HOLD', description: 'Requires Customs escalation' },
  { value: 'missing', label: 'Missing', badge: 'HOLD', description: 'Requires Customs escalation' },
  { value: 'inconsistent', label: 'Inconsistent ID', badge: 'HOLD', description: 'Seal mismatch — escalate' },
];

export const WeighmentDialog: React.FC<JobDialogProps & { thresholdKg?: number }> = ({
  open,
  job,
  thresholdKg = CBW_DETAILS.weightThresholdKg,
  onClose,
  onSaved,
}) => {
  interface WeighmentDraft {
    actualWeight: string;
    actualPackages: string;
    vehicleRegistration: string;
    driverName: string;
    driverLicense: string;
    securityType: 'otl' | 'customs_escort';
    otlNumber: string;
    otlCondition: OtlCondition;
    escortName: string;
    escortDesignation: string;
    conditionNotes: string;
    checkpoints: Checkpoints;
    opDocs: StandardOperationDocsState;
    opExpenses: OperationExpenseInputs;
  }

  const {
    value: draft,
    setValue: setDraft,
    clearDraft,
  } = useAutosaveDraft<WeighmentDraft>(`weighment:${job.id}`, {
    actualWeight: '',
    actualPackages: String(job.packages),
    vehicleRegistration: '',
    driverName: '',
    driverLicense: '',
    securityType: 'otl',
    otlNumber: '',
    otlCondition: 'intact',
    escortName: '',
    escortDesignation: '',
    conditionNotes: '',
    checkpoints: { ...EMPTY_CHECKPOINTS },
    opDocs: {
      operation: 'unloading',
      isSealed: true,
      cargoFrontPath: '',
      cargoRearPath: '',
      cargoLeftPath: '',
      cargoRightPath: '',
      cargoExtraPath: '',
      vehiclePhotoPath: '',
      sealPhotoPath: '',
      sealExceptionPath: '',
      receiptPath: '',
      labelPath: '',
      unionBillPath: '',
      unionBillPaths: [],
    },
    opExpenses: {
      operationCharges: '',
      unionLabourAmount: '',
      otherCharges: '',
      otherDescription: '',
      billItems: [],
    },
  });

  const {
    actualWeight,
    actualPackages,
    vehicleRegistration,
    driverName,
    driverLicense,
    securityType,
    otlNumber,
    otlCondition,
    escortName,
    escortDesignation,
    conditionNotes,
    checkpoints,
    opDocs,
    opExpenses,
  } = draft;

  const setField = <K extends keyof WeighmentDraft>(key: K, val: WeighmentDraft[K]) =>
    setDraft((prev) => ({ ...prev, [key]: val }));

  const setActualWeight = (val: string) => setField('actualWeight', val);
  const setActualPackages = (val: string) => setField('actualPackages', val);
  const setVehicleRegistration = (val: string) => setField('vehicleRegistration', val);
  const setDriverName = (val: string) => setField('driverName', val);
  const setDriverLicense = (val: string) => setField('driverLicense', val);
  const setSecurityType = (val: 'otl' | 'customs_escort') => setField('securityType', val);
  const setOtlNumber = (val: string) => setField('otlNumber', val);
  const setOtlCondition = (val: OtlCondition) => setField('otlCondition', val);
  const setEscortName = (val: string) => setField('escortName', val);
  const setEscortDesignation = (val: string) => setField('escortDesignation', val);
  const setConditionNotes = (val: string) => setField('conditionNotes', val);
  const setCheckpoints: React.Dispatch<React.SetStateAction<Checkpoints>> = (updater) =>
    setDraft((prev) => ({
      ...prev,
      checkpoints: typeof updater === 'function' ? updater(prev.checkpoints) : updater,
    }));
  const setOpDocs: React.Dispatch<React.SetStateAction<StandardOperationDocsState>> = (updater) =>
    setDraft((prev) => ({
      ...prev,
      opDocs: typeof updater === 'function' ? updater(prev.opDocs) : updater,
    }));
  const setOpExpenses: React.Dispatch<React.SetStateAction<OperationExpenseInputs>> = (updater) =>
    setDraft((prev) => ({
      ...prev,
      opExpenses: typeof updater === 'function' ? updater(prev.opExpenses) : updater,
    }));

  const [capturedScaleReading, setCapturedScaleReading] =
    useState<CapturedScaleReading | null>(null);
  const [entryMode, setEntryMode] = useState<WeightInputMode>('manual');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleCheckpoint = (key: keyof Checkpoints) =>
    setCheckpoints((previous) => ({ ...previous, [key]: !previous[key] }));

  const completedCount = Object.values(checkpoints).filter(Boolean).length;
  const allCheckpointsComplete = completedCount === CHECKPOINT_LABELS.length;

  const handleScaleCapture = (reading: CapturedScaleReading) => {
    setCapturedScaleReading(reading);
    setActualWeight(reading.weightKg.toFixed(3));
    setEntryMode('scale');
    setCheckpoints((prev) => ({ ...prev, chk_weight_identified: true }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (capturedScaleReading?.isSimulated) {
      setError('Simulated scale readings cannot be saved to production records.');
      return;
    }

    const weight = Number(actualWeight);
    const packages = Number(actualPackages);
    if (!Number.isFinite(weight) || weight <= 0) {
      setError('Capture a stable scale reading or enter verified weight in kilograms.');
      return;
    }
    if (!Number.isFinite(packages) || packages <= 0) {
      setError('Actual package count must be greater than zero.');
      return;
    }
    if (!vehicleRegistration.trim() || !driverName.trim()) {
      setError('Vehicle registration and driver name are required.');
      return;
    }
    if (securityType === 'otl') {
      if (!otlNumber.trim()) {
        setError('OTL number is required for an OTL arrival.');
        return;
      }
      if (otlCondition !== 'intact') {
        setError('A non-intact OTL must be escalated to Customs before weighment.');
        return;
      }
    } else if (!escortName.trim() || !escortDesignation.trim()) {
      setError('Customs escort name and designation are required.');
      return;
    }
    if (!allCheckpointsComplete) {
      setError('Complete all nine pre-unloading checks before recording the weighment.');
      return;
    }
    const docError = validateOperationDocumentation(opDocs);
    if (docError) {
      setError(docError);
      return;
    }

    setBusy(true);
    try {
      await recordInwardScaleWeighment({
        jobId: job.id,
        actualWeightKg: weight,
        actualPackageCount: packages,
        vehicleRegistration,
        driverName,
        driverLicense,
        arrivalSecurityType: securityType,
        otlNumber: securityType === 'otl' ? otlNumber : undefined,
        otlCondition: securityType === 'otl' ? otlCondition : undefined,
        customsEscortName: securityType === 'customs_escort' ? escortName : undefined,
        customsEscortDesignation:
          securityType === 'customs_escort' ? escortDesignation : undefined,
        cargoConditionNotes: conditionNotes,
        checkpoints,
        scaleReading: entryMode === 'manual' ? null : capturedScaleReading,
      });
      await persistOperationDocsAndExpenses(job.id, 'unloading', opDocs, opExpenses);
      clearDraft();
      const variance = Number((weight - job.declaredWeightKg).toFixed(3));
      const hasWeightBreach = Math.abs(variance) > thresholdKg;
      const hasSealIssue = !opDocs.isSealed || Boolean(opDocs.sealExceptionPath);
      const customerRes = await notifyCustomerStep(
        job,
        hasWeightBreach || hasSealIssue
          ? 'Inward Weighment — Discrepancy Hold'
          : 'Inward Weighment Completed',
        hasWeightBreach || hasSealIssue
          ? `Weighed ${formatKg(weight)} vs declared ${formatKg(job.declaredWeightKg)} (${packages} pkgs). Placed on hold pending Customs review.`
          : `Cargo weighed ${formatKg(weight)} (${packages} pkgs) within tolerance and cleared for bin allocation.`
      );
      if (hasWeightBreach || hasSealIssue) {
        const customsRes = await notifyCustomsDiscrepancy({
          jobId: job.id,
          jobNumber: job.jobNumber,
          boeNumber: job.boeNumber,
          customerName: job.customerName,
          title: hasWeightBreach ? 'Inward Weight Discrepancy' : 'Inward Seal Discrepancy',
          details: [
            `Declared Weight: ${formatKg(job.declaredWeightKg)} | Actual Weight: ${formatKg(weight)} (Variance: ${variance >= 0 ? '+' : ''}${variance} kg, limit ±${thresholdKg} kg)`,
            `Packages: ${packages} (Declared ${job.packages})`,
            `Vehicle: ${vehicleRegistration}`,
            ...(hasSealIssue ? ['Seal Status: Unsealed / Seal exception report attached.'] : []),
            ...(conditionNotes.trim() ? [`Condition Notes: ${conditionNotes.trim()}`] : []),
          ],
        });
        onSaved(
          'Weighment, mandatory photos, labels & expenses recorded.' +
            emailNoticeSuffix(customsRes, 'Discrepancy alert') +
            emailNoticeSuffix(customerRes, 'Customer')
        );
      } else {
        onSaved(
          'Weighment, mandatory photos, labels & expenses recorded.' +
            emailNoticeSuffix(customerRes, 'Customer')
        );
      }
    } catch (submitError) {
      setError(errorText(submitError, 'Could not record the weighment.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record inward weighbridge weighment"
      sopTag="SOP 4.1.7–4.1.8"
      description={`Declared weight ${formatKg(
        job.declaredWeightKg
      )}; internal tolerance ±${thresholdKg} kg.`}
      width="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <WeighingStationPanel
          direction="inward"
          jobNumber={job.jobNumber}
          boeNumber={job.boeNumber}
          referenceWeightKg={job.declaredWeightKg}
          thresholdKg={thresholdKg}
          isAuthorized
          isTransactionValid={Boolean(job.id)}
          capturedReading={capturedScaleReading}
          entryMode={entryMode}
          onEntryModeChange={(mode) => {
            setEntryMode(mode);
            if (mode === 'manual') setCapturedScaleReading(null);
          }}
          onCapture={handleScaleCapture}
          onClearCapture={() => {
            setCapturedScaleReading(null);
            if (entryMode === 'scale') setActualWeight('');
          }}
        />

        <div className="space-y-3 rounded-[6px] border border-[#D8D8D8] bg-white p-4">
          <div className="text-sm font-semibold text-[#191919]">
            Weight, Vehicle &amp; Security Details
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="weigh-actual">
                Actual weight (kg) <span className="text-[#852929]">*</span>
              </label>
              <input
                id="weigh-actual"
                type="number"
                min={0.001}
                step="0.001"
                className={`${inputClass} tabular-nums`}
                required
                readOnly={entryMode === 'scale'}
                value={actualWeight}
                onChange={(e) => {
                  setCapturedScaleReading(null);
                  setActualWeight(e.target.value);
                }}
                placeholder={
                  entryMode === 'manual'
                    ? 'Enter weight in kg'
                    : 'Waiting for steady scale reading…'
                }
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="weigh-packages">
                Actual package count <span className="text-[#852929]">*</span>
              </label>
              <input
                id="weigh-packages"
                type="number"
                min={1}
                className={`${inputClass} font-mono tabular-nums`}
                required
                value={actualPackages}
                onChange={(e) => setActualPackages(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="weigh-vehicle">
                Vehicle registration <span className="text-[#852929]">*</span>
              </label>
              <input
                id="weigh-vehicle"
                className={`${inputClass} font-mono uppercase`}
                required
                value={vehicleRegistration}
                onChange={(e) => setVehicleRegistration(e.target.value)}
                placeholder="KL-01-AB-1234"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="weigh-driver">
                Driver name <span className="text-[#852929]">*</span>
              </label>
              <input
                id="weigh-driver"
                className={inputClass}
                required
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="weigh-license">
                Driver licence *
              </label>
              <input
                id="weigh-license"
                className={inputClass}
                value={driverLicense}
                onChange={(e) => setDriverLicense(e.target.value)}
                required
              />
            </div>
            <div>
              <SelectDropdown<'otl' | 'customs_escort'>
                id="weigh-security"
                label="Arrival security"
                required
                value={securityType}
                options={ARRIVAL_SECURITY_OPTIONS}
                onChange={setSecurityType}
              />
            </div>

            {securityType === 'otl' ? (
              <>
                <div>
                  <label className={labelClass} htmlFor="weigh-otl">
                    OTL seal number <span className="text-[#852929]">*</span>
                  </label>
                  <input
                    id="weigh-otl"
                    className={`${inputClass} font-mono`}
                    required
                    value={otlNumber}
                    onChange={(e) => setOtlNumber(e.target.value)}
                  />
                </div>
                <div>
                  <SelectDropdown<OtlCondition>
                    id="weigh-otl-condition"
                    label="OTL seal condition"
                    required
                    value={otlCondition}
                    options={OTL_CONDITION_OPTIONS}
                    onChange={setOtlCondition}
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className={labelClass} htmlFor="weigh-escort-name">
                    Escort officer name <span className="text-[#852929]">*</span>
                  </label>
                  <input
                    id="weigh-escort-name"
                    className={inputClass}
                    required
                    value={escortName}
                    onChange={(e) => setEscortName(e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="weigh-escort-designation">
                    Escort designation <span className="text-[#852929]">*</span>
                  </label>
                  <input
                    id="weigh-escort-designation"
                    className={inputClass}
                    required
                    value={escortDesignation}
                    onChange={(e) => setEscortDesignation(e.target.value)}
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="weigh-notes">
                Cargo condition notes (optional)
              </label>
              <textarea
                id="weigh-notes"
                className={textareaClass}
                rows={2}
                value={conditionNotes}
                onChange={(e) => setConditionNotes(e.target.value)}
              />
            </div>
          </div>
        </div>

        <StandardOperationDocsSection
          jobId={job.id}
          operation="unloading"
          docs={opDocs}
          onDocsChange={setOpDocs}
          expenses={opExpenses}
          onExpensesChange={setOpExpenses}
          onError={setError}
        />

        <fieldset className="rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/40 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <legend className="text-sm font-semibold text-[#191919]">
              Pre-Unloading Checklist <span className="text-[#852929]">*</span>
            </legend>
            <span className="rounded-[4px] border border-[#D8D8D8] bg-white px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#191919]">
              {completedCount} of 9 checked
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CHECKPOINT_LABELS.map((checkpoint) => (
              <label
                key={checkpoint.key}
                className="flex cursor-pointer items-center gap-2.5 rounded-[4px] border border-[#D8D8D8] bg-white px-3.5 py-2.5 text-sm font-medium text-[#191919] transition-colors hover:bg-[#F2F2F2]"
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded-[2px] border-[#C1C1C1] accent-[#852929]"
                  checked={checkpoints[checkpoint.key]}
                  onChange={() => toggleCheckpoint(checkpoint.key)}
                />
                <span>{checkpoint.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <DialogError message={error} />
        <FormActions
          busy={busy}
          busyLabel="Recording…"
          submitLabel="Record weighment"
          onCancel={onClose}
        />
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// Removal request
// ---------------------------------------------------------------------------

const REMOVAL_TYPE_OPTIONS: Array<SelectOption<RemovalType>> = [
  {
    value: 'home_consumption',
    label: 'Home Consumption (Ex-Bond)',
    badge: 'SEC 68',
    description: 'Requires Ex-Bond BOE, Out of Charge (OOC) & duty challan',
  },
  {
    value: 're_export',
    label: 'Re-Export of Warehoused Goods',
    badge: 'SEC 69',
    description: 'Requires Shipping Bill, LEO, Sec 69 order & mandatory OTL seal',
  },
  {
    value: 'warehouse_transfer',
    label: 'Transfer to Another Bonded Warehouse',
    badge: 'SEC 67',
    description: 'Requires Form A, destination CBW code, Customs permission & OTL',
  },
];

export const RemovalDialog: React.FC<JobDialogProps> = ({
  open,
  job,
  onClose,
  onSaved,
}) => {
  const [type, setType] = useState<RemovalType>('home_consumption');
  const [packages, setPackages] = useState(
    String(job.actualPackageCount ?? job.packages)
  );
  const [weight, setWeight] = useState(
    String(job.actualWeightKg ?? job.declaredWeightKg)
  );
  const [etd, setEtd] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    date.setHours(10, 0, 0, 0);
    return toDateTimeLocalValue(date);
  });

  const [exBondBoeNumber, setExBondBoeNumber] = useState('');
  const [exBondBoeDate, setExBondBoeDate] = useState(todayIso());
  const [oocNumber, setOocNumber] = useState('');
  const [oocDate, setOocDate] = useState(todayIso());
  const [dutyChallan, setDutyChallan] = useState('');

  const [shippingBillNumber, setShippingBillNumber] = useState('');
  const [shippingBillDate, setShippingBillDate] = useState(todayIso());
  const [leoNumber, setLeoNumber] = useState('');
  const [leoDate, setLeoDate] = useState(todayIso());
  const [section69Ref, setSection69Ref] = useState('');

  const [formANumber, setFormANumber] = useState('');
  const [destinationCode, setDestinationCode] = useState('');
  const [destinationName, setDestinationName] = useState('');
  const [transferPermission, setTransferPermission] = useState('');

  const [outwardOtl, setOutwardOtl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedSopMeta = useMemo(
    () => REMOVAL_TYPES.find((r) => r.id === type) || REMOVAL_TYPES[0],
    [type]
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const packageCount = Number(packages);
    const weightKg = Number(weight);
    const etdDate = new Date(etd);
    if (!Number.isFinite(packageCount) || packageCount <= 0) {
      setError('Requested package count must be greater than zero.');
      return;
    }
    if (!Number.isFinite(weightKg) || weightKg <= 0) {
      setError('Requested weight must be greater than zero.');
      return;
    }
    if (Number.isNaN(etdDate.getTime()) || etdDate.getTime() <= Date.now()) {
      setError('Requested ETD must be in the future.');
      return;
    }

    if (type === 'home_consumption') {
      if (!exBondBoeNumber.trim() || !oocNumber.trim() || !dutyChallan.trim()) {
        setError('Ex-bond BOE, OOC number and duty payment challan are required.');
        return;
      }
    }
    if (type === 're_export') {
      if (
        !shippingBillNumber.trim() ||
        !leoNumber.trim() ||
        !section69Ref.trim() ||
        !outwardOtl.trim()
      ) {
        setError('Shipping bill, LEO, Section 69 order and outward OTL are required.');
        return;
      }
    }
    if (type === 'warehouse_transfer') {
      if (
        !formANumber.trim() ||
        !destinationCode.trim() ||
        !destinationName.trim() ||
        !transferPermission.trim() ||
        !outwardOtl.trim()
      ) {
        setError(
          'Form A, destination warehouse details, transfer permission and outward OTL are required.'
        );
        return;
      }
    }

    setBusy(true);
    try {
      await requestRemoval({
        jobId: job.id,
        type,
        requestedPackageCount: packageCount,
        requestedWeightKg: weightKg,
        requestedEtd: etdDate.toISOString(),
        exBondBoeNumber: type === 'home_consumption' ? exBondBoeNumber : undefined,
        exBondBoeDate: type === 'home_consumption' ? exBondBoeDate : undefined,
        oocNumber: type === 'home_consumption' ? oocNumber : undefined,
        oocDate: type === 'home_consumption' ? oocDate : undefined,
        dutyPaymentChallanRef: type === 'home_consumption' ? dutyChallan : undefined,
        shippingBillNumber: type === 're_export' ? shippingBillNumber : undefined,
        shippingBillDate: type === 're_export' ? shippingBillDate : undefined,
        leoNumber: type === 're_export' ? leoNumber : undefined,
        leoDate: type === 're_export' ? leoDate : undefined,
        section69OrderRef: type === 're_export' ? section69Ref : undefined,
        formANumber: type === 'warehouse_transfer' ? formANumber : undefined,
        destinationWarehouseCode:
          type === 'warehouse_transfer' ? destinationCode : undefined,
        destinationWarehouseName:
          type === 'warehouse_transfer' ? destinationName : undefined,
        customsTransferPermissionRef:
          type === 'warehouse_transfer' ? transferPermission : undefined,
        outwardOtlNumber:
          type === 're_export' || type === 'warehouse_transfer'
            ? outwardOtl
            : undefined,
      });
      const emailRes = await notifyCustomerStep(
        job,
        'Outward Removal Request Submitted',
        `Removal Type: ${selectedSopMeta.title} | Packages: ${packageCount} | Weight: ${formatKg(weightKg)}. Proceeding to delivery-zone verification and NDC.`
      );
      onSaved(
        'Removal request recorded with the statutory documents.' +
          emailNoticeSuffix(emailRes, 'Customer')
      );
    } catch (submitError) {
      setError(errorText(submitError, 'Could not request the removal.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Request cargo removal"
      sopTag="SOP 4.2.1"
      description="Enter the removal type, dispatch time, and required Customs papers."
      width="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <SelectDropdown<RemovalType>
              id="removal-type"
              label="Removal classification"
              required
              value={type}
              options={REMOVAL_TYPE_OPTIONS}
              onChange={setType}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="removal-etd">
              Requested ETD <span className="text-[#852929]">*</span>
            </label>
            <input
              id="removal-etd"
              type="datetime-local"
              className={`${inputClass} font-mono`}
              required
              value={etd}
              onChange={(e) => setEtd(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="removal-packages">
              Requested packages <span className="text-[#852929]">*</span>
            </label>
            <input
              id="removal-packages"
              type="number"
              min={1}
              className={`${inputClass} font-mono tabular-nums`}
              required
              value={packages}
              onChange={(e) => setPackages(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="removal-weight">
              Requested weight (kg) <span className="text-[#852929]">*</span>
            </label>
            <input
              id="removal-weight"
              type="number"
              min={0.01}
              step="0.01"
              className={`${inputClass} font-mono tabular-nums`}
              required
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />
          </div>
        </div>

        <div className="rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-3.5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#191919]">{selectedSopMeta.title}</span>
            <span className="rounded-[4px] border border-[#852929]/30 bg-[#F4E9E9] px-2 py-0.5 text-xs font-semibold text-[#852929]">
              {selectedSopMeta.legalBasis}
            </span>
          </div>
          <div className="mt-2 flex items-start gap-2 text-[#5A5A5A]">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#852929]" />
            <span>
              <strong className="text-[#191919]">Seal rule:</strong>{' '}
              {selectedSopMeta.sealOrOTLRequirement}
            </span>
          </div>
        </div>

        {type === 'home_consumption' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="removal-exbond">
                Ex-bond BOE number <span className="text-[#852929]">*</span>
              </label>
              <input
                id="removal-exbond"
                className={`${inputClass} font-mono`}
                required
                value={exBondBoeNumber}
                onChange={(e) => setExBondBoeNumber(e.target.value)}
              />
            </div>
            <DatePicker
              id="removal-exbond-date"
              label="Ex-bond BOE date"
              required
              size="sm"
              value={exBondBoeDate}
              onChange={setExBondBoeDate}
            />
            <div>
              <label className={labelClass} htmlFor="removal-ooc">
                OOC number <span className="text-[#852929]">*</span>
              </label>
              <input
                id="removal-ooc"
                className={`${inputClass} font-mono`}
                required
                value={oocNumber}
                onChange={(e) => setOocNumber(e.target.value)}
              />
            </div>
            <DatePicker
              id="removal-ooc-date"
              label="OOC date"
              required
              size="sm"
              value={oocDate}
              onChange={setOocDate}
            />
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="removal-challan">
                Duty payment challan reference <span className="text-[#852929]">*</span>
              </label>
              <input
                id="removal-challan"
                className={`${inputClass} font-mono`}
                required
                value={dutyChallan}
                onChange={(e) => setDutyChallan(e.target.value)}
              />
            </div>
          </div>
        )}

        {type === 're_export' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="removal-sb">
                Shipping bill number <span className="text-[#852929]">*</span>
              </label>
              <input
                id="removal-sb"
                className={`${inputClass} font-mono`}
                required
                value={shippingBillNumber}
                onChange={(e) => setShippingBillNumber(e.target.value)}
              />
            </div>
            <DatePicker
              id="removal-sb-date"
              label="Shipping bill date"
              required
              size="sm"
              value={shippingBillDate}
              onChange={setShippingBillDate}
            />
            <div>
              <label className={labelClass} htmlFor="removal-leo">
                LEO number <span className="text-[#852929]">*</span>
              </label>
              <input
                id="removal-leo"
                className={`${inputClass} font-mono`}
                required
                value={leoNumber}
                onChange={(e) => setLeoNumber(e.target.value)}
              />
            </div>
            <DatePicker
              id="removal-leo-date"
              label="LEO date"
              required
              size="sm"
              value={leoDate}
              onChange={setLeoDate}
            />
            <div>
              <label className={labelClass} htmlFor="removal-s69">
                Section 69 order reference <span className="text-[#852929]">*</span>
              </label>
              <input
                id="removal-s69"
                className={`${inputClass} font-mono`}
                required
                value={section69Ref}
                onChange={(e) => setSection69Ref(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="removal-otl-export">
                Outward OTL number <span className="text-[#852929]">*</span>
              </label>
              <input
                id="removal-otl-export"
                className={`${inputClass} font-mono`}
                required
                value={outwardOtl}
                onChange={(e) => setOutwardOtl(e.target.value)}
              />
            </div>
          </div>
        )}

        {type === 'warehouse_transfer' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="removal-forma">
                Form A number <span className="text-[#852929]">*</span>
              </label>
              <input
                id="removal-forma"
                className={`${inputClass} font-mono`}
                required
                value={formANumber}
                onChange={(e) => setFormANumber(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="removal-dest-code">
                Destination warehouse code <span className="text-[#852929]">*</span>
              </label>
              <input
                id="removal-dest-code"
                className={`${inputClass} font-mono uppercase`}
                required
                value={destinationCode}
                onChange={(e) => setDestinationCode(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="removal-dest-name">
                Destination warehouse name <span className="text-[#852929]">*</span>
              </label>
              <input
                id="removal-dest-name"
                className={inputClass}
                required
                value={destinationName}
                onChange={(e) => setDestinationName(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="removal-transfer-permission">
                Customs transfer permission <span className="text-[#852929]">*</span>
              </label>
              <input
                id="removal-transfer-permission"
                className={`${inputClass} font-mono`}
                required
                value={transferPermission}
                onChange={(e) => setTransferPermission(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="removal-otl-transfer">
                Outward OTL number <span className="text-[#852929]">*</span>
              </label>
              <input
                id="removal-otl-transfer"
                className={`${inputClass} font-mono`}
                required
                value={outwardOtl}
                onChange={(e) => setOutwardOtl(e.target.value)}
              />
            </div>
          </div>
        )}

        <DialogError message={error} />
        <FormActions
          busy={busy}
          busyLabel="Submitting…"
          submitLabel="Submit removal request"
          onCancel={onClose}
        />
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// NDC
// ---------------------------------------------------------------------------

export const NdcDialog: React.FC<JobDialogProps> = ({
  open,
  job,
  onClose,
  onSaved,
}) => {
  const [remV2, setRemV2] = useState<RemovalV2Details | null>(null);
  const tariffBreakdown = useMemo(
    () =>
      buildJobTariffNdcBreakdown({
        ...job,
        opsPaymentCompleted: remV2?.opsPaymentCompleted ?? job.opsPaymentCompleted,
        opsPaymentRef: remV2?.opsPaymentRef ?? job.opsPaymentRef,
        opsPaymentAmount: remV2?.opsPaymentAmount ?? job.opsPaymentAmount,
      }),
    [job, remV2]
  );
  const [invoiceNumber, setInvoiceNumber] = useState(
    job.invoiceNumber || job.jobNumber
  );
  const [invoiceAmount, setInvoiceAmount] = useState(
    String(
      job.invoiceAmount && job.invoiceAmount >= tariffBreakdown.totalPayable
        ? job.invoiceAmount
        : tariffBreakdown.totalPayable
    )
  );
  const [paymentVerified, setPaymentVerified] = useState(
    Boolean(
      job.opsPaymentCompleted &&
        (job.opsPaymentAmount ?? 0) >= tariffBreakdown.totalPayable
    )
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !job.removalId) return;
    let active = true;
    fetchRemovalV2Details(job.removalId)
      .then((details) => {
        if (!active || !details) return;
        setRemV2(details);
        if (
          details.opsPaymentAmount != null &&
          details.opsPaymentAmount >= tariffBreakdown.totalPayable
        ) {
          setInvoiceAmount(String(details.opsPaymentAmount));
          if (details.opsPaymentCompleted) {
            setPaymentVerified(true);
          }
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [open, job.removalId, tariffBreakdown.totalPayable]);

  const opsRecordedUnderpayment =
    Boolean(remV2?.opsPaymentCompleted || job.opsPaymentCompleted) &&
    (remV2?.opsPaymentAmount ?? job.opsPaymentAmount ?? 0) < tariffBreakdown.totalPayable;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!job.removalId) {
      setError('No removal request is linked to this job.');
      return;
    }
    const amount = Number(invoiceAmount);
    if (!invoiceNumber.trim()) {
      setError('Invoice number is required.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Invoice amount must be greater than zero.');
      return;
    }
    if (amount < tariffBreakdown.totalPayable) {
      setError(
        `Invoice amount (${formatCurrency(amount)}) is below the calculated tariff total (${formatCurrency(tariffBreakdown.totalPayable)}). Collect full settlement before issuing NDC.`
      );
      return;
    }
    if (!paymentVerified) {
      setError('Confirm that the payment has been received and verified.');
      return;
    }

    setBusy(true);
    try {
      await issueNdc({
        removalId: job.removalId,
        invoiceNumber,
        invoiceAmount: amount,
      });
      const emailRes = await notifyCustomerStep(
        job,
        'No-Due Certificate (NDC) Issued',
        `Invoice ${invoiceNumber.trim()} (${formatCurrency(amount)}) cleared. Ready for Gate Outpass release.`
      );
      onSaved(
        (job.deliveryZoneVerifiedAt
          ? 'No-Due Certificate issued. The outpass can now be released.'
          : 'No-Due Certificate issued. Outpass unlocks once Operations completes delivery-zone weighing.') +
          emailNoticeSuffix(emailRes, 'Customer')
      );
    } catch (submitError) {
      setError(errorText(submitError, 'Could not issue the NDC.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Issue No-Due Certificate (NDC)"
      sopTag="SOP 4.2.6"
      description={`Tariff-driven clearance for ${job.jobNumber} (${formatKg(
        job.requestedWeightKg
      )}).`}
      width="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div className="rounded-[6px] border border-[#D8D8D8] bg-[#FAF9F6] p-3 text-xs">
          <div className="mb-2 flex items-center justify-between font-bold text-[#191919]">
            <span>
              Applicable {tariffBreakdown.mode === 'sea' ? 'Sea' : 'Air'} Tariff Breakdown ({tariffBreakdown.durationWeeks} wk)
            </span>
            <span className="font-mono text-[#852929]">
              {formatCurrency(tariffBreakdown.totalPayable)}
            </span>
          </div>
          <div className="space-y-1 text-[#5A5A5A]">
            {tariffBreakdown.lineItems.map((item) => (
              <div key={item.name} className="flex justify-between gap-2">
                <span>{item.name}</span>
                <span className="font-mono">{formatCurrency(item.calculatedAmount)}</span>
              </div>
            ))}
            <div className="flex justify-between gap-2 border-t border-[#E5E3DD] pt-1">
              <span>Consolidated Union Labour &amp; VAS</span>
              <span className="font-mono">{formatCurrency(tariffBreakdown.unionAndVasCharge)}</span>
            </div>
          </div>
          {(remV2?.opsPaymentCompleted || job.opsPaymentCompleted) && (
            <div
              className={`mt-2 rounded border px-2.5 py-1.5 font-semibold ${
                opsRecordedUnderpayment
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              {opsRecordedUnderpayment
                ? `⚠ Operations recorded ${formatCurrency(remV2?.opsPaymentAmount ?? job.opsPaymentAmount)} (${remV2?.opsPaymentRef || job.opsPaymentRef || 'No Ref'}), which is below the calculated tariff total (${formatCurrency(tariffBreakdown.totalPayable)}). Reconcile full balance before issuing NDC.`
                : `✓ Operations marked full payment completed${(remV2?.opsPaymentRef || job.opsPaymentRef) ? ` (Ref: ${remV2?.opsPaymentRef || job.opsPaymentRef})` : ''}.`}
            </div>
          )}
        </div>

        <DialogNotice message="Verify applicable tariff charges and payment receipt before issuing the No-Due Certificate." />
        <div>
          <label className={labelClass} htmlFor="ndc-invoice">
            Invoice number <span className="text-[#852929]">*</span>
          </label>
          <input
            id="ndc-invoice"
            className={inputClass}
            required
            value={invoiceNumber}
            onChange={(e) => setInvoiceNumber(e.target.value)}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="ndc-amount">
            Invoice amount (INR) <span className="text-[#852929]">*</span>
          </label>
          <input
            id="ndc-amount"
            type="number"
            min={0.01}
            step="0.01"
            className={`${inputClass} tabular-nums`}
            required
            value={invoiceAmount}
            onChange={(e) => setInvoiceAmount(e.target.value)}
          />
        </div>
        <label className="flex cursor-pointer items-start gap-2.5 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 px-3.5 py-3 text-sm text-[#191919]">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded-[2px] border-[#C1C1C1] accent-[#852929]"
            checked={paymentVerified}
            onChange={(e) => setPaymentVerified(e.target.checked)}
          />
          <span>I confirm payment has been received and the invoice amount is right.</span>
        </label>

        <DialogError message={error} />
        <FormActions
          busy={busy}
          busyLabel="Issuing NDC…"
          submitLabel="Issue NDC"
          onCancel={onClose}
        />
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// Outpass
// ---------------------------------------------------------------------------

export const OutpassDialog: React.FC<JobDialogProps> = ({
  open,
  job,
  onClose,
  onSaved,
}) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!job.removalId) {
      setError('No removal request is linked to this job.');
      return;
    }
    setBusy(true);
    try {
      await issueOutpass(job.removalId);
      const emailRes = await notifySmtpBestEffort({
        recipientRole: 'customer',
        jobId: job.id,
        subject: `Gate Outpass Issued: ${job.jobNumber} (BOE ${job.boeNumber})`,
        body: [
          `Outpass has been issued for ${job.jobNumber} (BOE ${job.boeNumber}).`,
          `Removal Ref: ${job.removalNumber || '—'} | Weight: ${formatKg(job.requestedWeightKg)}`,
          '',
          'Your consignment is cleared for Security Gate-Out.',
        ].join('\n'),
      });
      onSaved(
        'Outpass issued. Security can now record the gate-out.' +
          emailNoticeSuffix(emailRes, 'Customer')
      );
    } catch (submitError) {
      setError(errorText(submitError, 'Could not issue the outpass.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Issue Gate Pass"
      sopTag="SOP 4.2.8"
      description="Allows Security to let this shipment leave the warehouse."
      width="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div className="grid grid-cols-2 gap-3 rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4">
          <div>
            <span className="text-xs font-semibold text-[#5A5A5A]">Removal Ref</span>
            <div className="mt-0.5 font-semibold text-[#191919]">
              {job.removalNumber || '—'}
            </div>
          </div>
          <div>
            <span className="text-xs font-semibold text-[#5A5A5A]">Payment Clearance</span>
            <div className="mt-0.5 font-semibold text-[#191919]">
              {job.ndcNumber || '—'}
            </div>
          </div>
          <div>
            <span className="text-xs font-semibold text-[#5A5A5A]">Invoice</span>
            <div className="mt-0.5 text-[#191919]">
              {job.invoiceNumber || '—'} &middot; {formatCurrency(job.invoiceAmount)}
            </div>
          </div>
          <div>
            <span className="text-xs font-semibold text-[#5A5A5A]">Weight</span>
            <div className="mt-0.5 tabular-nums text-[#191919]">
              {formatKg(job.requestedWeightKg)}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center rounded-[6px] border border-[#D8D8D8] bg-white p-3">
          <span className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
            Outpass Barcode (Security Scan-to-Exit)
          </span>
          <BarcodeSvg value={job.outpassBarcode || `${job.jobNumber}-OP`} height={38} />
        </div>

        <div className="flex items-start gap-2 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3.5 py-2.5 text-sm leading-relaxed text-[#852929]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Make sure Customs papers and cargo checks are complete before issuing.</span>
        </div>

        <DialogError message={error} />
        <FormActions
          busy={busy}
          busyLabel="Issuing outpass…"
          submitLabel="Issue outpass"
          onCancel={onClose}
        />
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// Gate out
// ---------------------------------------------------------------------------

export const GateOutDialog: React.FC<JobDialogProps> = ({
  open,
  job,
  onClose,
  onSaved,
}) => {
  const {
    value: draft,
    setValue: setDraft,
    clearDraft,
  } = useAutosaveDraft(`gate_out:${job.id}`, {
    vehicleNumber: '',
    driverName: '',
    otlSeal: '',
    customsAuthReference: '',
    gorodSignature: '',
    driverSignature: '',
    customsSignature: '',
  });
  const {
    vehicleNumber,
    driverName,
    otlSeal,
    customsAuthReference,
    gorodSignature,
    driverSignature,
    customsSignature,
  } = draft;
  const setVehicleNumber = (val: string) =>
    setDraft((prev) => ({ ...prev, vehicleNumber: val }));
  const setDriverName = (val: string) =>
    setDraft((prev) => ({ ...prev, driverName: val }));
  const setOtlSeal = (val: string) =>
    setDraft((prev) => ({ ...prev, otlSeal: val }));
  const setCustomsAuthReference = (val: string) =>
    setDraft((prev) => ({ ...prev, customsAuthReference: val }));
  const setGorodSignature = (val: string) =>
    setDraft((prev) => ({ ...prev, gorodSignature: val }));
  const setDriverSignature = (val: string) =>
    setDraft((prev) => ({ ...prev, driverSignature: val }));
  const setCustomsSignature = (val: string) =>
    setDraft((prev) => ({ ...prev, customsSignature: val }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const otlMandatory =
    job.removalType === 're_export' || job.removalType === 'warehouse_transfer';

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!job.removalId) {
      setError('No removal request is linked to this job.');
      return;
    }
    if (!vehicleNumber.trim() || !driverName.trim()) {
      setError('Vehicle registration and driver name are required.');
      return;
    }
    if (!customsAuthReference.trim()) {
      setError('Customs authorisation reference is required.');
      return;
    }
    if (!gorodSignature.trim() || !driverSignature.trim()) {
      setError('Both Gorod and driver signatures must be recorded.');
      return;
    }
    if (otlMandatory && !otlSeal.trim()) {
      setError('An outward OTL seal number is mandatory for this removal type.');
      return;
    }

    setBusy(true);
    try {
      await gateOut({
        removalId: job.removalId,
        vehicleNumber,
        driverName,
        otlSealNumber: otlSeal,
        customsAuthReference,
        gorodRepresentativeSignature: gorodSignature,
        driverSignature,
        customsInspectorSignature: customsSignature,
      });
      clearDraft();
      const emailRes = await notifyCustomerStep(
        job,
        'Gate-Out Completed — Consignment Closed',
        `Vehicle ${vehicleNumber.trim().toUpperCase()} exited warehouse gate under Customs Ref ${customsAuthReference.trim()}. Workflow closed.`
      );
      onSaved(
        'Gate-out recorded. The removal is now closed.' +
          emailNoticeSuffix(emailRes, 'Customer')
      );
    } catch (submitError) {
      setError(errorText(submitError, 'Could not record the gate-out.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record gate exit"
      sopTag="SOP 4.2.9"
      description="Check the Gate Pass, vehicle, and signatures before the truck leaves."
      width="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <DialogNotice
          message={`Gate Pass ${job.outpassNumber || '—'} verified. Fill in truck, driver, and signature details.`}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="gate-vehicle">
              Vehicle registration <span className="text-[#852929]">*</span>
            </label>
            <input
              id="gate-vehicle"
              className={`${inputClass} font-mono uppercase`}
              required
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="gate-driver">
              Driver name <span className="text-[#852929]">*</span>
            </label>
            <input
              id="gate-driver"
              className={inputClass}
              required
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="gate-otl">
              Outward OTL seal number
              {otlMandatory && <span className="text-[#852929]"> *</span>}
            </label>
            <input
              id="gate-otl"
              className={`${inputClass} font-mono`}
              value={otlSeal}
              onChange={(e) => setOtlSeal(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="gate-customs-auth">
              Customs authorisation reference <span className="text-[#852929]">*</span>
            </label>
            <input
              id="gate-customs-auth"
              className={`${inputClass} font-mono`}
              required
              value={customsAuthReference}
              onChange={(e) => setCustomsAuthReference(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="gate-gorod-sign">
              Gorod representative signature <span className="text-[#852929]">*</span>
            </label>
            <input
              id="gate-gorod-sign"
              className={inputClass}
              required
              value={gorodSignature}
              onChange={(e) => setGorodSignature(e.target.value)}
              placeholder="Name of authorised signatory"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="gate-driver-sign">
              Driver signature <span className="text-[#852929]">*</span>
            </label>
            <input
              id="gate-driver-sign"
              className={inputClass}
              required
              value={driverSignature}
              onChange={(e) => setDriverSignature(e.target.value)}
              placeholder="Driver name"
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="gate-customs-sign">
              Customs inspector signature (if present)
            </label>
            <input
              id="gate-customs-sign"
              className={inputClass}
              value={customsSignature}
              onChange={(e) => setCustomsSignature(e.target.value)}
            />
          </div>
        </div>

        <DialogError message={error} />
        <FormActions
          busy={busy}
          busyLabel="Recording gate-out…"
          submitLabel="Record gate-out"
          onCancel={onClose}
        />
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// Customs notification
// ---------------------------------------------------------------------------

export const CustomsNoticeDialog: React.FC<JobDialogProps> = ({
  open,
  job,
  onClose,
  onSaved,
}) => {
  const [notifiedTo, setNotifiedTo] = useState('bond.officer@customs.gov.in');
  const [reference, setReference] = useState(
    `Weight Escalation Notice: ${job.jobNumber} (BOE ${job.boeNumber})`
  );
  const [messageBody, setMessageBody] = useState(
    [
      `Weight discrepancy hold triggered for ${job.jobNumber} (BOE ${job.boeNumber}).`,
      `Customer: ${job.customerName}`,
      `Declared Weight: ${formatKg(job.declaredWeightKg)} | Actual Weight: ${formatKg(job.actualWeightKg)}`,
      `Variance: ${formatKg(job.weightVarianceKg)}`,
      '',
      'Please inspect and provide Customs instructions to resolve this hold.',
    ].join('\n')
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    void fetchCustomsOfficerEmail().then(setNotifiedTo).catch(() => undefined);
  }, [open]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!job.receiptId) {
      setError('No inward receipt is linked to this job.');
      return;
    }
    if (!notifiedTo.trim() || !reference.trim()) {
      setError('Recipient and email subject are required.');
      return;
    }

    setBusy(true);
    try {
      await sendSmtpEmail({
        recipientRole: 'customs',
        to: notifiedTo,
        jobId: job.id,
        subject: reference,
        body: messageBody.trim() || reference,
      });
      await logCustomsNotification({
        receiptId: job.receiptId,
        reference,
        notifiedTo,
      });
      onSaved(`Customs discrepancy email sent to ${notifiedTo.trim()} and logged.`);
    } catch (submitError) {
      setError(errorText(submitError, 'Could not send or record the notification.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Email & log Customs notice"
      sopTag="SOP 4.1.8"
      description={`${job.jobNumber} is on hold (${formatKg(job.weightVarianceKg)} weight difference).`}
      width="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div className="flex flex-col items-center rounded-[6px] border border-[#D8D8D8] bg-white p-3">
          <span className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
            Outpass Barcode (Security Scan-to-Exit)
          </span>
          <BarcodeSvg value={job.outpassBarcode || `${job.jobNumber}-OP`} height={38} />
        </div>

        <div className="flex items-start gap-2 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3.5 py-2.5 text-sm leading-relaxed text-[#852929]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Sends the discrepancy email via SMTP directly to the Customs Bond Officer and records it in the audit trail.
          </span>
        </div>
        <div>
          <label className={labelClass} htmlFor="notice-to">
            Customs officer email <span className="text-[#852929]">*</span>
          </label>
          <input
            id="notice-to"
            type="email"
            className={inputClass}
            required
            value={notifiedTo}
            onChange={(e) => setNotifiedTo(e.target.value)}
            placeholder="bond.officer@customs.gov.in"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="notice-ref">
            Email subject <span className="text-[#852929]">*</span>
          </label>
          <input
            id="notice-ref"
            className={inputClass}
            required
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="notice-body">
            Message to Customs officer
          </label>
          <textarea
            id="notice-body"
            className={textareaClass}
            rows={4}
            value={messageBody}
            onChange={(e) => setMessageBody(e.target.value)}
          />
        </div>

        <DialogError message={error} />
        <FormActions
          busy={busy}
          busyLabel="Sending email…"
          submitLabel="Send & record notice"
          onCancel={onClose}
        />
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// Resolve hold
// ---------------------------------------------------------------------------

export const ResolveHoldDialog: React.FC<JobDialogProps> = ({
  open,
  job,
  onClose,
  onSaved,
}) => {
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!job.receiptId) {
      setError('No inward receipt is linked to this job.');
      return;
    }
    if (!reference.trim()) {
      setError('Resolution reference is required.');
      return;
    }

    setBusy(true);
    try {
      await resolveWeightEscalation({
        receiptId: job.receiptId,
        resolutionReference: reference,
        notes,
      });
      const emailRes = await notifyCustomerStep(
        job,
        'Weight Hold Cleared by Customs',
        `Approval Ref: ${reference.trim()}.${notes.trim() ? ` Notes: ${notes.trim()}` : ''} Cargo cleared to proceed to bin allocation.`
      );
      onSaved(
        'Weight hold resolved and the job returned to normal custody.' +
          emailNoticeSuffix(emailRes, 'Customer')
      );
    } catch (submitError) {
      setError(errorText(submitError, 'Could not resolve the hold.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Clear weight hold"
      sopTag="SOP 4.1.8"
      description={`Enter Customs approval for ${job.jobNumber} to release the hold.`}
      width="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        {job.escalationNotifiedAt && (
          <DialogNotice
            message={`Customs notified on ${formatDateTime(job.escalationNotifiedAt)}.`}
          />
        )}
        <div>
          <label className={labelClass} htmlFor="resolve-ref">
            Customs approval reference <span className="text-[#852929]">*</span>
          </label>
          <input
            id="resolve-ref"
            className={inputClass}
            required
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="resolve-notes">
            Notes (optional)
          </label>
          <textarea
            id="resolve-notes"
            className={textareaClass}
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <DialogError message={error} />
        <FormActions
          busy={busy}
          busyLabel="Resolving…"
          submitLabel="Resolve hold"
          onCancel={onClose}
        />
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// Inward Reweigh / Verification / Correction
// ---------------------------------------------------------------------------

const REWEIGH_PURPOSE_OPTIONS: Array<SelectOption<MeasurementPurpose>> = [
  {
    value: 'reweigh',
    label: 'Reweighing',
    badge: 'AUDIT',
    description: 'Standard repeat scale verification',
  },
  {
    value: 'verification',
    label: 'Customs / Supervisor Verification',
    badge: 'CUSTOMS',
    description: 'Witnessed check requested by Bond Officer or Keeper',
  },
  {
    value: 'correction',
    label: 'Authorized Correction',
    badge: 'REASON REQ',
    description: 'Supersedes prior reading — requires written reason',
  },
];

export const ReweighDialog: React.FC<JobDialogProps & { thresholdKg?: number }> = ({
  open,
  job,
  thresholdKg = CBW_DETAILS.weightThresholdKg,
  onClose,
  onSaved,
}) => {
  const [purpose, setPurpose] = useState<MeasurementPurpose>('reweigh');
  const [actualWeight, setActualWeight] = useState('');
  const [capturedReading, setCapturedReading] = useState<CapturedScaleReading | null>(null);
  const [entryMode, setEntryMode] = useState<WeightInputMode>('manual');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCapture = (reading: CapturedScaleReading) => {
    setCapturedReading(reading);
    setActualWeight(reading.weightKg.toFixed(3));
    setEntryMode('scale');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!job.receiptId) {
      setError('No inward receipt is linked to this job.');
      return;
    }
    if (capturedReading?.isSimulated) {
      setError('Simulated scale readings cannot be saved to production records.');
      return;
    }

    const weight = Number(actualWeight);
    if (!Number.isFinite(weight) || weight <= 0) {
      setError('Capture a stable scale reading or enter verified weight in kilograms.');
      return;
    }
    if (purpose === 'correction' && !reason.trim()) {
      setError('A correction reason is mandatory.');
      return;
    }

    setBusy(true);
    try {
      await recordInwardReweighment({
        jobId: job.id,
        receiptId: job.receiptId,
        actualWeightKg: weight,
        purpose,
        reason,
        scaleReading: entryMode === 'manual' ? null : capturedReading,
      });
      const variance = Number((weight - job.declaredWeightKg).toFixed(3));
      const customerRes = await notifyCustomerStep(
        job,
        'Reweighment Recorded',
        `Reweighed ${formatKg(weight)} (Purpose: ${purpose}).`
      );
      if (Math.abs(variance) > thresholdKg) {
        const customsRes = await notifyCustomsDiscrepancy({
          jobId: job.id,
          jobNumber: job.jobNumber,
          boeNumber: job.boeNumber,
          customerName: job.customerName,
          title: 'Reweigh Weight Discrepancy',
          details: [
            `Declared Weight: ${formatKg(job.declaredWeightKg)} | Reweighed: ${formatKg(weight)} (Variance: ${variance >= 0 ? '+' : ''}${variance} kg, limit ±${thresholdKg} kg)`,
            `Purpose: ${purpose}${reason.trim() ? ` | Reason: ${reason.trim()}` : ''}`,
          ],
        });
        onSaved(
          'Additional measurement recorded in immutable audit history.' +
            emailNoticeSuffix(customsRes, 'Discrepancy alert') +
            emailNoticeSuffix(customerRes, 'Customer')
        );
      } else {
        onSaved(
          'Additional measurement recorded in immutable audit history.' +
            emailNoticeSuffix(customerRes, 'Customer')
        );
      }
    } catch (submitError) {
      setError(errorText(submitError, 'Could not record the reweighment.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Reweigh cargo"
      sopTag="SOP 4.1.8"
      description={`${job.jobNumber} · Prior weight: ${formatKg(job.actualWeightKg)}`}
      width="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <WeighingStationPanel
          direction="inward"
          jobNumber={job.jobNumber}
          boeNumber={job.boeNumber}
          referenceWeightKg={job.declaredWeightKg}
          thresholdKg={thresholdKg}
          isAuthorized
          isTransactionValid={Boolean(job.receiptId)}
          capturedReading={capturedReading}
          entryMode={entryMode}
          onEntryModeChange={(mode) => {
            setEntryMode(mode);
            if (mode === 'manual') setCapturedReading(null);
          }}
          onCapture={handleCapture}
          onClearCapture={() => {
            setCapturedReading(null);
            if (entryMode === 'scale') setActualWeight('');
          }}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <SelectDropdown<MeasurementPurpose>
              id="reweigh-purpose"
              label="Reason type"
              required
              value={purpose}
              options={REWEIGH_PURPOSE_OPTIONS}
              onChange={setPurpose}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="reweigh-weight">
              Weight (kg) <span className="text-[#852929]">*</span>
            </label>
            <input
              id="reweigh-weight"
              type="number"
              min={0.001}
              step="0.001"
              className={`${inputClass} tabular-nums`}
              required
              readOnly={entryMode === 'scale'}
              value={actualWeight}
              onChange={(e) => {
                setCapturedReading(null);
                setActualWeight(e.target.value);
              }}
              placeholder={
                entryMode === 'manual'
                  ? 'Enter weight in kg'
                  : 'Waiting for steady scale reading…'
              }
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="reweigh-reason">
              Notes (optional) {purpose === 'correction' && <span className="text-[#852929]">*</span>}
            </label>
            <textarea
              id="reweigh-reason"
              className={textareaClass}
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Customs requested 2nd check"
            />
          </div>
        </div>

        <DialogError message={error} />
        <FormActions
          busy={busy}
          busyLabel="Saving…"
          submitLabel="Save Weight"
          onCancel={onClose}
        />
      </form>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// Outward Delivery-Zone Verification & Weighing (SOP 4.2.5)
// ---------------------------------------------------------------------------

export const OutwardWeighmentDialog: React.FC<JobDialogProps & { thresholdKg?: number }> = ({
  open,
  job,
  thresholdKg = CBW_DETAILS.weightThresholdKg,
  onClose,
  onSaved,
}) => {
  interface OutwardWeighmentDraft {
    pickedPackages: string;
    pickedWeight: string;
    conditionNotes: string;
    opDocs: StandardOperationDocsState;
    opExpenses: OperationExpenseInputs;
  }

  const {
    value: draft,
    setValue: setDraft,
    clearDraft,
  } = useAutosaveDraft<OutwardWeighmentDraft>(`outward_weigh:${job.id}`, {
    pickedPackages: String(
      job.pickedPackageCount ?? job.requestedPackageCount ?? job.packages
    ),
    pickedWeight: job.pickedActualWeightKg != null ? String(job.pickedActualWeightKg) : '',
    conditionNotes: '',
    opDocs: {
      operation: 'loading',
      isSealed: true,
      cargoFrontPath: '',
      cargoRearPath: '',
      cargoLeftPath: '',
      cargoRightPath: '',
      cargoExtraPath: '',
      vehiclePhotoPath: '',
      sealPhotoPath: '',
      sealExceptionPath: '',
      receiptPath: '',
      labelPath: '',
      unionBillPath: '',
      unionBillPaths: [],
    },
    opExpenses: {
      operationCharges: '',
      unionLabourAmount: '',
      otherCharges: '',
      otherDescription: '',
      billItems: [],
    },
  });

  const { pickedPackages, pickedWeight, conditionNotes, opDocs, opExpenses } = draft;
  const setPickedPackages = (val: string) =>
    setDraft((prev) => ({ ...prev, pickedPackages: val }));
  const setPickedWeight = (val: string) =>
    setDraft((prev) => ({ ...prev, pickedWeight: val }));
  const setConditionNotes = (val: string) =>
    setDraft((prev) => ({ ...prev, conditionNotes: val }));
  const setOpDocs: React.Dispatch<React.SetStateAction<StandardOperationDocsState>> = (updater) =>
    setDraft((prev) => ({
      ...prev,
      opDocs: typeof updater === 'function' ? updater(prev.opDocs) : updater,
    }));
  const setOpExpenses: React.Dispatch<React.SetStateAction<OperationExpenseInputs>> = (updater) =>
    setDraft((prev) => ({
      ...prev,
      opExpenses: typeof updater === 'function' ? updater(prev.opExpenses) : updater,
    }));

  const [capturedReading, setCapturedReading] = useState<CapturedScaleReading | null>(null);
  const [entryMode, setEntryMode] = useState<WeightInputMode>('manual');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const referenceWeight = job.requestedWeightKg ?? job.declaredWeightKg;

  const handleCapture = (reading: CapturedScaleReading) => {
    setCapturedReading(reading);
    setPickedWeight(reading.weightKg.toFixed(3));
    setEntryMode('scale');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!job.removalId) {
      setError('No removal transaction is linked to this job.');
      return;
    }
    if (capturedReading?.isSimulated) {
      setError('Simulated scale readings cannot be saved to production records.');
      return;
    }

    const pkgCount = Number(pickedPackages);
    const weight = Number(pickedWeight);
    if (!Number.isFinite(pkgCount) || pkgCount <= 0) {
      setError('Picked package count must be greater than zero.');
      return;
    }
    if (!Number.isFinite(weight) || weight <= 0) {
      setError('Capture a stable scale weight or enter verified delivery weight.');
      return;
    }
    const docError = validateOperationDocumentation(opDocs);
    if (docError) {
      setError(docError);
      return;
    }

    setBusy(true);
    try {
      await recordOutwardWeighment({
        removalId: job.removalId,
        pickedPackageCount: pkgCount,
        pickedActualWeightKg: weight,
        conditionNotes,
        purpose: job.deliveryZoneVerifiedAt ? 'reweigh' : 'initial',
        scaleReading: entryMode === 'manual' ? null : capturedReading,
      });
      await persistOperationDocsAndExpenses(job.id, 'loading', opDocs, opExpenses);
      clearDraft();
      const variance = Number((weight - referenceWeight).toFixed(3));
      const hasWeightBreach = Math.abs(variance) > thresholdKg;
      const hasSealIssue = !opDocs.isSealed || Boolean(opDocs.sealExceptionPath);
      const customerRes = await notifyCustomerStep(
        job,
        'Delivery-Zone Verification Completed',
        `Picked ${pkgCount} packages (${formatKg(weight)}) verified for dispatch.`
      );
      if (hasWeightBreach || hasSealIssue) {
        const customsRes = await notifyCustomsDiscrepancy({
          jobId: job.id,
          jobNumber: job.jobNumber,
          boeNumber: job.boeNumber,
          customerName: job.customerName,
          title: hasWeightBreach ? 'Outward Delivery Weight Discrepancy' : 'Outward Seal Discrepancy',
          details: [
            `Reference Weight: ${formatKg(referenceWeight)} | Picked Weight: ${formatKg(weight)} (Variance: ${variance >= 0 ? '+' : ''}${variance} kg, limit ±${thresholdKg} kg)`,
            `Picked Packages: ${pkgCount}`,
            ...(hasSealIssue ? ['Seal Status: Unsealed / Seal exception report attached.'] : []),
            ...(conditionNotes.trim() ? [`Notes: ${conditionNotes.trim()}`] : []),
          ],
        });
        onSaved(
          'Delivery-zone verification, photos & expenses recorded. Continue NDC, Outpass, and Gate-Out checks.' +
            emailNoticeSuffix(customsRes, 'Discrepancy alert') +
            emailNoticeSuffix(customerRes, 'Customer')
        );
      } else {
        onSaved(
          'Delivery-zone verification, photos & expenses recorded. Continue NDC, Outpass, and Gate-Out checks.' +
            emailNoticeSuffix(customerRes, 'Customer')
        );
      }
    } catch (submitError) {
      setError(errorText(submitError, 'Could not record outward delivery weighing.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Delivery-zone verification & weighing"
      sopTag="SOP 4.2.5"
      description={`${job.removalNumber || 'Removal'} linked to ${job.jobNumber} (${job.boeNumber}).`}
      width="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <WeighingStationPanel
          direction="outward"
          jobNumber={job.jobNumber}
          boeNumber={job.boeNumber}
          referenceWeightKg={referenceWeight}
          thresholdKg={thresholdKg}
          isAuthorized
          isTransactionValid={Boolean(job.removalId)}
          capturedReading={capturedReading}
          entryMode={entryMode}
          onEntryModeChange={(mode) => {
            setEntryMode(mode);
            if (mode === 'manual') setCapturedReading(null);
          }}
          onCapture={handleCapture}
          onClearCapture={() => {
            setCapturedReading(null);
            if (entryMode === 'scale') setPickedWeight('');
          }}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="outward-packages">
              Package count <span className="text-[#852929]">*</span>
            </label>
            <input
              id="outward-packages"
              type="number"
              min={1}
              className={`${inputClass} tabular-nums`}
              required
              value={pickedPackages}
              onChange={(e) => setPickedPackages(e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="outward-weight">
              Delivery weight (kg) <span className="text-[#852929]">*</span>
            </label>
            <input
              id="outward-weight"
              type="number"
              min={0.001}
              step="0.001"
              className={`${inputClass} tabular-nums`}
              required
              readOnly={entryMode === 'scale'}
              value={pickedWeight}
              onChange={(e) => {
                setCapturedReading(null);
                setPickedWeight(e.target.value);
              }}
              placeholder={
                entryMode === 'manual'
                  ? 'Enter weight in kg'
                  : 'Waiting for steady scale reading…'
              }
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="outward-notes">
              Delivery condition &amp; photo/seal notes (optional)
            </label>
            <textarea
              id="outward-notes"
              className={textareaClass}
              rows={2}
              value={conditionNotes}
              onChange={(e) => setConditionNotes(e.target.value)}
              placeholder="Packaging intact, barcode verified, delivery zone photos uploaded"
            />
          </div>
        </div>

        <StandardOperationDocsSection
          jobId={job.id}
          operation="loading"
          docs={opDocs}
          onDocsChange={setOpDocs}
          expenses={opExpenses}
          onExpensesChange={setOpExpenses}
          onError={setError}
        />

        <DialogError message={error} />
        <FormActions
          busy={busy}
          busyLabel="Recording…"
          submitLabel="Save delivery verification"
          onCancel={onClose}
        />
      </form>
    </Modal>
  );
};
