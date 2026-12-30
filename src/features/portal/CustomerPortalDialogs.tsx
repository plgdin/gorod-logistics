import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, FileUp, Plus, X } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { SelectDropdown, type SelectOption } from '../../components/ui/SelectDropdown';
import {
  submitCustomerBooking,
  submitCustomerEta,
  submitCustomerHandling,
  submitCustomerRemoval,
  updateCustomerProfile,
  type CustomerHandlingInput,
  type CustomerProfileData,
  type DashboardJob,
  type RemovalType,
} from '../../lib/jobsApi';
import { extractPdfDocumentDetails, uploadCbwDocument } from '../../lib/documentsApi';
import { useAutosaveDraft } from '../../lib/offlineSync';
import type { PackageDimensionInput } from '../../lib/referenceSystem';
import { emailNoticeSuffix, notifySmtpBestEffort } from '../../lib/emailApi';

const inputClass =
  'w-full rounded-[4px] border border-[#C1C1C1] bg-white px-3 py-2 text-sm text-[#191919] focus:border-[#191919] focus:outline-none';
const labelClass = 'mb-1 block text-xs font-semibold text-[#191919]';
const todayIso = () => new Date().toISOString().slice(0, 10);

const REMOVAL_OPTIONS: Array<SelectOption<RemovalType>> = [
  { value: 'home_consumption', label: 'Home Consumption (Sec 68 — Ex-Bond BOE + OOC)' },
  { value: 're_export', label: 'Re-export (Sec 69 — Shipping Bill + LEO)' },
  { value: 'warehouse_transfer', label: 'Transfer to Another Warehouse (Sec 67 / Form A)' },
];

const HANDLING_OPTIONS: Array<SelectOption<CustomerHandlingInput['activityType']>> = [
  { value: 'sec_64', label: 'Section 64 Handling (Inspection / Sorting / Labelling / Repacking)' },
  { value: 'govt_sampling', label: 'Government Agency Sampling' },
  { value: 'sec_61_extension', label: 'Section 61 Warehousing Period Extension' },
  { value: 'bank_guarantee', label: 'Bank Guarantee Submission' },
  { value: 'sec_68_relinquishment', label: 'Section 68 Relinquishment of Goods' },
];

// 1. Customer Booking (Put Cargo into Bonded Storage)
interface BookingDialogProps {
  open: boolean;
  defaultName: string;
  defaultEmail: string;
  defaultPhone?: string;
  defaultCompany?: string;
  defaultIec?: string;
  onClose: () => void;
  onSaved: (msg: string) => void;
}

export const CustomerBookingDialog: React.FC<BookingDialogProps> = ({
  open,
  defaultName,
  defaultEmail,
  defaultPhone = '',
  defaultCompany = '',
  defaultIec = '',
  onClose,
  onSaved,
}) => {
  const {
    value: form,
    setValue: setForm,
    savedAt: draftSavedAt,
    clearDraft,
  } = useAutosaveDraft('customer-booking-v2', {
    customerName: defaultCompany,
    importerName: '',
    iecCode: defaultIec,
    contactPerson: defaultName,
    contactEmail: defaultEmail,
    contactPhone: defaultPhone,
    addressLine: '',
    city: 'Thiruvananthapuram',
    boeNumber: '',
    boeDate: todayIso(),
    bondNumber: '',
    bondDate: todayIso(),
    portCode: 'INTRV4',
    originType: 'customs_station',
    originLocation: 'Customs Station',
    customsBroker: '',
    customsAuthRef: '',
    vehicleNumber: '',
    driverName: '',
    driverPhone: '',
    otlNumber: '',
    cargoDesc: '',
    packages: '1',
    declaredWeightKg: '',
    inwardEta: '',
    specialInstructions: '',
  });
  const [extracting, setExtracting] = useState(false);
  const [boeFile, setBoeFile] = useState<File | null>(null);
  const [supportingPdf, setSupportingPdf] = useState<File | null>(null);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [boxesCount, setBoxesCount] = useState('');
  const [piecesCount, setPiecesCount] = useState('');
  const [sacksCount, setSacksCount] = useState('');
  const [dimensions, setDimensions] = useState<PackageDimensionInput[]>([]);
  const [extractedNote, setExtractedNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setBoeFile(null);
      setSupportingPdf(null);
      setExtractedNote(null);
      setError(null);
    }
  }, [open]);

  const update = (key: keyof typeof form, val: string) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  const syncBreakdownRows = (b: number, p: number, s: number) => {
    const total = Math.min(b + p + s, 50);
    if (total === 0) {
      setDimensions([]);
      return;
    }
    setDimensions((prev) => {
      const next: PackageDimensionInput[] = [];
      for (let i = 0; i < total; i++) {
        const type: PackageDimensionInput['type'] =
          i < b ? 'box' : i < b + p ? 'piece' : 'sack';
        const existing = prev[i];
        next.push({
          index: i + 1,
          type,
          lengthCm: existing?.lengthCm,
          widthCm: existing?.widthCm,
          heightCm: existing?.heightCm,
          weightKg: existing?.weightKg,
        });
      }
      return next;
    });
  };

  const updateDimension = (
    idx: number,
    field: 'lengthCm' | 'widthCm' | 'heightCm' | 'weightKg',
    val: string
  ) => {
    const num = val === '' ? undefined : Number(val);
    setDimensions((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: num } : row))
    );
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setExtractedNote(null);
    setExtracting(true);
    try {
      const extracted = await extractPdfDocumentDetails(file);
      setBoeFile(file);
      setForm((prev) => ({
        ...prev,
        importerName: extracted.customerName || prev.importerName,
        iecCode: extracted.iecCode || prev.iecCode,
        addressLine: extracted.addressLine || prev.addressLine,
        city: extracted.city || prev.city,
        boeNumber: extracted.boeNumber || prev.boeNumber,
        boeDate: extracted.boeDate || prev.boeDate,
        bondNumber: extracted.bondNumber || prev.bondNumber,
        portCode: extracted.portCode || prev.portCode,
        cargoDesc: extracted.cargoDesc || prev.cargoDesc,
        packages: extracted.packages ? String(extracted.packages) : prev.packages,
        declaredWeightKg: extracted.declaredWeightKg
          ? String(extracted.declaredWeightKg)
          : prev.declaredWeightKg,
      }));
      setExtractedNote(`Extracted fields from ${file.name}. Review and verify before submitting.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read PDF.');
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^[A-Za-z0-9]{10}$/.test(form.iecCode.trim())) {
      setError('IEC code must be exactly 10 alphanumeric characters.');
      return;
    }
    setBusy(true);
    try {
      const b = Number(boxesCount) || 0;
      const p = Number(piecesCount) || 0;
      const s = Number(sacksCount) || 0;
      const hasBreakdown = b > 0 || p > 0 || s > 0 || dimensions.length > 0;

      const jobId = await submitCustomerBooking({
        customerName: form.customerName,
        importerName: form.importerName,
        iecCode: form.iecCode,
        contactPerson: form.contactPerson,
        contactEmail: form.contactEmail,
        contactPhone: form.contactPhone,
        addressLine: form.addressLine,
        city: form.city,
        boeNumber: form.boeNumber,
        boeDate: form.boeDate,
        cargoDesc: form.cargoDesc,
        packages: Number(form.packages),
        declaredWeightKg: Number(form.declaredWeightKg),
        inwardEta: form.inwardEta ? new Date(form.inwardEta).toISOString() : undefined,
        bondNumber: form.bondNumber,
        bondDate: form.bondDate,
        portCode: form.portCode,
        originType: form.originType as 'customs_station' | 'another_warehouse',
        originLocation: form.originLocation,
        customsBroker: form.customsBroker,
        customsAuthRef: form.customsAuthRef,
        vehicleNumber: form.vehicleNumber,
        driverName: form.driverName,
        driverPhone: form.driverPhone,
        otlNumber: form.otlNumber,
        specialInstructions: form.specialInstructions,
        boeFile: boeFile || undefined,
        supportingPdfFile: supportingPdf || undefined,
        packageBreakdown: hasBreakdown
          ? { boxesCount: b, piecesCount: p, sacksCount: s, dimensions }
          : undefined,
      });
      clearDraft();
      const emailRes = await notifySmtpBestEffort({
        recipientRole: 'customer',
        to: form.contactEmail,
        jobId,
        subject: `Storage Booking Received: BOE ${form.boeNumber}`,
        body: [
          `Hello ${form.contactPerson || form.customerName},`,
          '',
          `Your bonded storage booking for Bill of Entry ${form.boeNumber} has been received.`,
          `Cargo: ${form.cargoDesc}`,
          `Packages: ${form.packages} | Declared Weight: ${form.declaredWeightKg} kg`,
          '',
          'Our warehouse team will review your booking and issue the Space Certificate.',
        ].join('\n'),
      });
      onSaved(
        'Storage booking submitted. Admin / Warehouse Keeper will approve and generate your Space Certificate.' +
          emailNoticeSuffix(emailRes, 'Confirmation')
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit booking.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Request Cargo Storage (BOE)"
      description="Upload your Bill of Entry PDF to auto-fill shipment details, then submit to warehouse."
      width="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-dashed border-[#C1C1C1] bg-white px-4 py-2.5">
          <span className="text-xs text-[#5A5A5A]">
            <strong className="text-[#191919]">PDF Uploads (up to 2):</strong> Upload BOE PDF &amp; optional Supporting PDF
            {draftSavedAt && (
              <span className="ml-2 text-[10px] font-semibold text-emerald-700">
                · Autosaved {draftSavedAt}
              </span>
            )}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-[4px] bg-[#191919] text-xs font-bold text-white">
              <label className="inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 hover:bg-[#333333]">
                <FileUp className="h-3.5 w-3.5" />
                <span>{extracting ? 'Extracting…' : boeFile ? boeFile.name.slice(0, 18) : '1. Upload BOE PDF'}</span>
                <input type="file" accept=".pdf" className="hidden" disabled={extracting} onChange={handlePdfUpload} />
              </label>
              {boeFile && !extracting && (
                <button
                  type="button"
                  aria-label="Remove BOE PDF"
                  onClick={() => {
                    setBoeFile(null);
                    setExtractedNote(null);
                  }}
                  className="cursor-pointer border-l border-white/20 px-2 py-1.5 hover:bg-[#333333]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="inline-flex items-center rounded-[4px] border border-[#191919] bg-white text-xs font-bold text-[#191919]">
              <label className="inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 hover:bg-[#FAF9F6]">
                <FileUp className="h-3.5 w-3.5" />
                <span>{supportingPdf ? supportingPdf.name.slice(0, 18) : '2. Supporting PDF'}</span>
                <input
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    e.target.value = '';
                    setSupportingPdf(file);
                  }}
                />
              </label>
              {supportingPdf && (
                <button
                  type="button"
                  aria-label="Remove Supporting PDF"
                  onClick={() => setSupportingPdf(null)}
                  className="cursor-pointer border-l border-[#D8D8D8] px-2 py-1.5 text-[#5A5A5A] hover:bg-[#F2F2F2] hover:text-[#191919]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {extractedNote && (
          <div className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2] px-3 py-2 text-xs text-[#191919]">
            {extractedNote}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Customer Company Name *</label>
            <input className={inputClass} required value={form.customerName} onChange={(e) => update('customerName', e.target.value)} />
            <span className="mt-0.5 block text-[10px] text-[#7A7A7A]">
              Your company (editable in My Profile settings)
            </span>
          </div>
          <div>
            <label className={labelClass}>BOE Importer Name *</label>
            <input
              className={inputClass}
              required
              placeholder="Extracted from BOE PDF"
              value={form.importerName}
              onChange={(e) => update('importerName', e.target.value)}
            />
            <span className="mt-0.5 block text-[10px] text-[#7A7A7A]">
              Importer on the uploaded Bill of Entry
            </span>
          </div>
          <div>
            <label className={labelClass}>IEC Code (10 chars) *</label>
            <input className={`${inputClass} font-mono uppercase`} required maxLength={10} value={form.iecCode} onChange={(e) => update('iecCode', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Contact Person *</label>
            <input className={inputClass} required value={form.contactPerson} onChange={(e) => update('contactPerson', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Contact Phone *</label>
            <input className={inputClass} required value={form.contactPhone} onChange={(e) => update('contactPhone', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Contact Email *</label>
            <input type="email" className={inputClass} required value={form.contactEmail} onChange={(e) => update('contactEmail', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>BOE Number *</label>
            <input className={`${inputClass} font-mono`} required value={form.boeNumber} onChange={(e) => update('boeNumber', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>BOE Date *</label>
            <input type="date" className={`${inputClass} font-mono`} required value={form.boeDate} onChange={(e) => update('boeDate', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Bond Number</label>
            <input className={`${inputClass} font-mono`} value={form.bondNumber} onChange={(e) => update('bondNumber', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Bond Date</label>
            <input type="date" className={`${inputClass} font-mono`} value={form.bondDate} onChange={(e) => update('bondDate', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Port Code / Warehouse Code</label>
            <input className={`${inputClass} font-mono uppercase`} placeholder="e.g. INTRV4 / TRV1U001" value={form.portCode} onChange={(e) => update('portCode', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Origin of Cargo</label>
            <SelectDropdown
              value={form.originType}
              onChange={(val) => {
                update('originType', val);
                if (val === 'customs_station' && (!form.originLocation || form.originLocation === 'Bonded Warehouse')) {
                  update('originLocation', 'Customs Station');
                } else if (val === 'another_warehouse' && (!form.originLocation || form.originLocation === 'Customs Station')) {
                  update('originLocation', '');
                }
              }}
              options={[
                { value: 'customs_station', label: 'Customs Station (Port / Airport)' },
                { value: 'another_warehouse', label: 'Another Bonded Warehouse' },
              ]}
            />
          </div>
          <div>
            <label className={labelClass}>Origin Location / Station</label>
            <input
              className={inputClass}
              placeholder={form.originType === 'another_warehouse' ? 'Source warehouse name / code' : 'e.g. Trivandrum Air Cargo / Port'}
              value={form.originLocation}
              onChange={(e) => update('originLocation', e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Customs Broker / CHA (Optional)</label>
            <input className={inputClass} placeholder="Broker / CHA name & licence" value={form.customsBroker} onChange={(e) => update('customsBroker', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Customs Auth / Permission Ref (Optional)</label>
            <input className={inputClass} placeholder="Warehousing / transfer order ref" value={form.customsAuthRef} onChange={(e) => update('customsAuthRef', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Vehicle Number (Optional)</label>
            <input className={`${inputClass} font-mono uppercase`} placeholder="e.g. KL-07-CX-4821" value={form.vehicleNumber} onChange={(e) => update('vehicleNumber', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Driver Name (Optional)</label>
            <input className={inputClass} value={form.driverName} onChange={(e) => update('driverName', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Driver Phone (Optional)</label>
            <input className={inputClass} placeholder="e.g. +91 98XXXXXXXX" value={form.driverPhone} onChange={(e) => update('driverPhone', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>OTL / Seal Number (Optional)</label>
            <input className={`${inputClass} font-mono uppercase`} placeholder="One-Time Lock / Seal no." value={form.otlNumber} onChange={(e) => update('otlNumber', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Expected Arrival (ETA)</label>
            <input type="datetime-local" className={`${inputClass} font-mono`} value={form.inwardEta} onChange={(e) => update('inwardEta', e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Cargo Description *</label>
            <input className={inputClass} required value={form.cargoDesc} onChange={(e) => update('cargoDesc', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Declared Packages *</label>
            <input type="number" min={1} className={`${inputClass} font-mono`} required value={form.packages} onChange={(e) => update('packages', e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Declared Gross Weight (kg) *</label>
            <input type="number" min={0.01} step="0.01" className={`${inputClass} font-mono`} required value={form.declaredWeightKg} onChange={(e) => update('declaredWeightKg', e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Special Handling Requirements / Instructions (Optional)</label>
            <input
              className={inputClass}
              placeholder="e.g. Temperature sensitive, fragile, forklift required, customs escort notes"
              value={form.specialInstructions}
              onChange={(e) => update('specialInstructions', e.target.value)}
            />
          </div>
        </div>

        <div className="rounded-[6px] border border-[#D8D8D8] bg-[#FAF9F6]">
          <button
            type="button"
            onClick={() => setShowBreakdown((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left"
          >
            <div>
              <div className="text-xs font-bold text-[#191919]">
                Package Breakdown &amp; Dimensions (Optional)
              </div>
              <div className="text-[11px] text-[#5A5A5A]">
                Specify inner boxes, individual pieces, sacks &amp; per-package weights if known (e.g. 10 boxes in 1 pallet)
              </div>
            </div>
            {showBreakdown ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[#5A5A5A]" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#5A5A5A]" />
            )}
          </button>

          {showBreakdown && (
            <div className="space-y-3 border-t border-[#D8D8D8] px-3.5 py-3">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className={labelClass}>Number of Boxes</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    className={`${inputClass} font-mono`}
                    value={boxesCount}
                    onChange={(e) => {
                      setBoxesCount(e.target.value);
                      syncBreakdownRows(Number(e.target.value) || 0, Number(piecesCount) || 0, Number(sacksCount) || 0);
                    }}
                  />
                </div>
                <div>
                  <label className={labelClass}>Individual Pieces</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    className={`${inputClass} font-mono`}
                    value={piecesCount}
                    onChange={(e) => {
                      setPiecesCount(e.target.value);
                      syncBreakdownRows(Number(boxesCount) || 0, Number(e.target.value) || 0, Number(sacksCount) || 0);
                    }}
                  />
                </div>
                <div>
                  <label className={labelClass}>Number of Sacks</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    className={`${inputClass} font-mono`}
                    value={sacksCount}
                    onChange={(e) => {
                      setSacksCount(e.target.value);
                      syncBreakdownRows(Number(boxesCount) || 0, Number(piecesCount) || 0, Number(e.target.value) || 0);
                    }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#5A5A5A]">
                    Per-Box / Package Dimensions &amp; Weight (Optional)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDimensions((prev) => [
                        ...prev,
                        { index: prev.length + 1, type: 'box' },
                      ])
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-[#C1C1C1] bg-white px-2 py-1 text-[11px] font-semibold text-[#191919] hover:bg-[#F2F2F2]"
                  >
                    <Plus className="h-3 w-3" />
                    Add Package
                  </button>
                </div>

                {dimensions.length > 0 && (
                  <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                    {dimensions.map((row, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-12 items-center gap-1.5 rounded-[4px] border border-[#E5E5E5] bg-white px-2 py-1.5 text-xs"
                      >
                        <span className="col-span-3 font-mono text-[11px] font-semibold capitalize text-[#191919]">
                          {row.type} #{row.index}
                        </span>
                        <input
                          type="number"
                          min={0}
                          step="0.1"
                          placeholder="L (cm)"
                          className="col-span-2 rounded border border-[#D8D8D8] px-1.5 py-1 font-mono text-[11px]"
                          value={row.lengthCm ?? ''}
                          onChange={(e) => updateDimension(idx, 'lengthCm', e.target.value)}
                        />
                        <input
                          type="number"
                          min={0}
                          step="0.1"
                          placeholder="W (cm)"
                          className="col-span-2 rounded border border-[#D8D8D8] px-1.5 py-1 font-mono text-[11px]"
                          value={row.widthCm ?? ''}
                          onChange={(e) => updateDimension(idx, 'widthCm', e.target.value)}
                        />
                        <input
                          type="number"
                          min={0}
                          step="0.1"
                          placeholder="H (cm)"
                          className="col-span-2 rounded border border-[#D8D8D8] px-1.5 py-1 font-mono text-[11px]"
                          value={row.heightCm ?? ''}
                          onChange={(e) => updateDimension(idx, 'heightCm', e.target.value)}
                        />
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder="Wt (kg)"
                          className="col-span-2 rounded border border-[#D8D8D8] px-1.5 py-1 font-mono text-[11px]"
                          value={row.weightKg ?? ''}
                          onChange={(e) => updateDimension(idx, 'weightKg', e.target.value)}
                        />
                        <button
                          type="button"
                          aria-label={`Remove ${row.type} ${row.index}`}
                          onClick={() =>
                            setDimensions((prev) =>
                              prev
                                .filter((_, i) => i !== idx)
                                .map((item, i) => ({ ...item, index: i + 1 }))
                            )
                          }
                          className="col-span-1 flex cursor-pointer justify-center text-[#7A7A7A] hover:text-[#852929]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs text-[#852929]">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="h-10 cursor-pointer rounded-[4px] border border-[#D8D8D8] px-4 text-sm font-semibold text-[#191919] hover:bg-[#F2F2F2]">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="h-10 cursor-pointer rounded-[4px] bg-[#852929] px-5 text-sm font-bold text-white hover:bg-[#6E2020] disabled:opacity-60">
            {busy ? 'Submitting…' : 'Submit Booking'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

// 2. Customer ETA Update Dialog
export const CustomerEtaDialog: React.FC<{
  open: boolean;
  job: DashboardJob;
  onClose: () => void;
  onSaved: (msg: string) => void;
}> = ({ open, job, onClose, onSaved }) => {
  const [eta, setEta] = useState(
    job.inwardEta ? job.inwardEta.slice(0, 16) : new Date().toISOString().slice(0, 16)
  );
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await submitCustomerEta(job.id, new Date(eta).toISOString(), notes);
      onSaved(`ETA updated for ${job.jobNumber}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update ETA.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={`Set Expected Arrival — ${job.jobNumber}`}>
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div>
          <label className={labelClass}>Expected Date &amp; Time of Arrival (ETA) *</label>
          <input type="datetime-local" className={`${inputClass} font-mono`} required value={eta} onChange={(e) => setEta(e.target.value)} />
        </div>
        <div>
          <label className={labelClass}>Transport / Special Handling Notes</label>
          <textarea className={inputClass} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Vehicle / forklift / special instructions" />
        </div>
        {error && <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs text-[#852929]">{error}</div>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-9 rounded-[4px] border border-[#D8D8D8] px-4 text-xs font-semibold">Cancel</button>
          <button type="submit" disabled={busy} className="h-9 rounded-[4px] bg-[#191919] px-4 text-xs font-bold text-white">{busy ? 'Saving…' : 'Save ETA'}</button>
        </div>
      </form>
    </Modal>
  );
};

// 3. Customer Removal Request Dialog
export const CustomerRemovalDialog: React.FC<{
  open: boolean;
  job: DashboardJob;
  onClose: () => void;
  onSaved: (msg: string) => void;
}> = ({ open, job, onClose, onSaved }) => {
  const maxPkgs = job.availablePackageCount ?? job.actualPackageCount ?? job.packages;
  const maxWeight = job.availableWeightKg ?? job.actualWeightKg ?? job.declaredWeightKg;

  const [removalType, setRemovalType] = useState<RemovalType>('home_consumption');
  const [pkgs, setPkgs] = useState(String(maxPkgs));
  const [weight, setWeight] = useState(String(maxWeight));
  const [etd, setEtd] = useState(todayIso());
  const [destination, setDestination] = useState('');
  const [notes, setNotes] = useState('');
  const [docNote, setDocNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadCbwDocument(file, `jobs/${job.id}`, 'customer-removal');
      setDocNote(`Uploaded ${file.name}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await submitCustomerRemoval({
        jobId: job.id,
        removalType,
        requestedPackageCount: Number(pkgs),
        requestedWeightKg: Number(weight),
        requestedEtd: etd,
        destinationDetails: destination,
        notes,
      });
      onSaved(`Removal request submitted for ${job.jobNumber}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit removal request.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={`Request Cargo Removal — ${job.jobNumber}`}>
      <form onSubmit={handleSubmit} className="space-y-3 text-sm">
        <SelectDropdown label="Removal Type *" value={removalType} onChange={setRemovalType} options={REMOVAL_OPTIONS} />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Packages (Avail: {maxPkgs}) *</label>
            <input type="number" min={1} max={maxPkgs} className={`${inputClass} font-mono`} required value={pkgs} onChange={(e) => setPkgs(e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Weight kg (Avail: {maxWeight}) *</label>
            <input type="number" min={0.01} step="0.01" className={`${inputClass} font-mono`} required value={weight} onChange={(e) => setWeight(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Requested Delivery Date (ETD)</label>
            <input type="date" className={`${inputClass} font-mono`} value={etd} onChange={(e) => setEtd(e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Upload OOC / LEO / Form A PDF</label>
            <label className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[4px] border border-dashed border-[#C1C1C1] bg-white px-3 text-xs font-semibold hover:bg-[#F2F2F2]">
              <FileUp className="h-3.5 w-3.5" />
              <span>{docNote ?? 'Attach PDF'}</span>
              <input type="file" accept=".pdf" className="hidden" onChange={handleDocUpload} />
            </label>
          </div>
        </div>
        <div>
          <label className={labelClass}>Destination / Vehicle / Notes</label>
          <input className={inputClass} value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Destination warehouse or delivery address" />
        </div>
        <div>
          <input className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Additional instructions (optional)" />
        </div>
        {error && <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs text-[#852929]">{error}</div>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="h-9 rounded-[4px] border border-[#D8D8D8] px-4 text-xs font-semibold">Cancel</button>
          <button type="submit" disabled={busy} className="h-9 rounded-[4px] bg-[#852929] px-4 text-xs font-bold text-white">{busy ? 'Submitting…' : 'Submit Removal Request'}</button>
        </div>
      </form>
    </Modal>
  );
};

// 4. Customer Handling / Extension / BG / Relinquishment Dialog
export const CustomerHandlingDialog: React.FC<{
  open: boolean;
  job: DashboardJob;
  onClose: () => void;
  onSaved: (msg: string) => void;
}> = ({ open, job, onClose, onSaved }) => {
  const [activityType, setActivityType] = useState<CustomerHandlingInput['activityType']>('sec_64');
  const [activityDate, setActivityDate] = useState(todayIso());
  const [description, setDescription] = useState('');
  const [purpose, setPurpose] = useState('');
  const [extDate, setExtDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await submitCustomerHandling({
        jobId: job.id,
        activityType,
        activityDate,
        description,
        purpose,
        requestedExtensionDate: extDate || undefined,
      });
      onSaved(`Handling / service request submitted for ${job.jobNumber}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit request.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={`Request Handling / Extension — ${job.jobNumber}`}>
      <form onSubmit={handleSubmit} className="space-y-3 text-sm">
        <SelectDropdown label="Activity Type *" value={activityType} onChange={setActivityType} options={HANDLING_OPTIONS} />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Requested Date *</label>
            <input type="date" className={`${inputClass} font-mono`} required value={activityDate} onChange={(e) => setActivityDate(e.target.value)} />
          </div>
          {activityType === 'sec_61_extension' && (
            <div>
              <label className={labelClass}>Requested Extended Expiry Date</label>
              <input type="date" className={`${inputClass} font-mono`} value={extDate} onChange={(e) => setExtDate(e.target.value)} />
            </div>
          )}
        </div>
        <div>
          <label className={labelClass}>Description *</label>
          <input className={inputClass} required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Repacking / Labelling / Sec 61 Extension" />
        </div>
        <div>
          <label className={labelClass}>Purpose / Remarks</label>
          <input className={inputClass} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
        </div>
        {error && <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs text-[#852929]">{error}</div>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="h-9 rounded-[4px] border border-[#D8D8D8] px-4 text-xs font-semibold">Cancel</button>
          <button type="submit" disabled={busy} className="h-9 rounded-[4px] bg-[#191919] px-4 text-xs font-bold text-white">{busy ? 'Submitting…' : 'Submit Request'}</button>
        </div>
      </form>
    </Modal>
  );
};

// 5. Customer Profile Dialog (Save Mobile, Contact Email, Company & IEC for BOE Pre-Fill)
export const CustomerProfileDialog: React.FC<{
  open: boolean;
  profile: CustomerProfileData;
  onClose: () => void;
  onSaved: (msg: string) => void;
}> = ({ open, profile, onClose, onSaved }) => {
  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [contactEmail, setContactEmail] = useState(profile.contactEmail || profile.email);
  const [companyName, setCompanyName] = useState(profile.companyName);
  const [iecCode, setIecCode] = useState(profile.iecCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (iecCode.trim() && !/^[A-Za-z0-9]{10}$/.test(iecCode.trim())) {
      setError('IEC code must be 10 alphanumeric characters.');
      return;
    }
    setBusy(true);
    try {
      await updateCustomerProfile({
        fullName,
        phone,
        contactEmail,
        companyName,
        iecCode,
      });
      onSaved('Profile saved. Your mobile number, email & company details will auto-fill new BOE bookings.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="My Customer Profile"
      description="Saved contact & company details automatically pre-fill your BOE storage requests."
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-sm">
        <div>
          <label className={labelClass}>Full Name *</label>
          <input className={inputClass} required value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Mobile Number *</label>
            <input
              className={`${inputClass} ${profile.phone ? 'cursor-not-allowed bg-[#F2F2F2] text-[#5A5A5A]' : ''}`}
              required
              disabled={Boolean(profile.phone)}
              placeholder="+91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            {profile.phone && (
              <span className="mt-0.5 block text-[10px] text-[#7A7A7A]">
                Registered mobile number (locked)
              </span>
            )}
          </div>
          <div>
            <label className={labelClass}>Contact Email *</label>
            <input type="email" className={inputClass} required value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Company Name</label>
            <input className={inputClass} value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>IEC Code (10 chars)</label>
            <input className={`${inputClass} font-mono uppercase`} maxLength={10} value={iecCode} onChange={(e) => setIecCode(e.target.value)} />
          </div>
        </div>
        {error && <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs text-[#852929]">{error}</div>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="h-9 rounded-[4px] border border-[#D8D8D8] px-4 text-xs font-semibold">Cancel</button>
          <button type="submit" disabled={busy} className="h-9 rounded-[4px] bg-[#852929] px-4 text-xs font-bold text-white">{busy ? 'Saving…' : 'Save Profile'}</button>
        </div>
      </form>
    </Modal>
  );
};

