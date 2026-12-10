import React, { useState } from 'react';
import { FileUp } from 'lucide-react';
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
  const [form, setForm] = useState({
    customerName: defaultCompany,
    iecCode: defaultIec,
    contactPerson: defaultName,
    contactEmail: defaultEmail,
    contactPhone: defaultPhone,
    addressLine: '',
    city: 'Thiruvananthapuram',
    boeNumber: '',
    boeDate: todayIso(),
    bondNumber: '',
    portCode: 'INTRV4',
    cargoDesc: '',
    packages: '1',
    declaredWeightKg: '',
    inwardEta: '',
  });
  const [extracting, setExtracting] = useState(false);
  const [boeFile, setBoeFile] = useState<File | null>(null);
  const [extractedNote, setExtractedNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: keyof typeof form, val: string) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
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
      const jobId = await submitCustomerBooking({
        customerName: form.customerName,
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
        portCode: form.portCode,
        boeFile: boeFile || undefined,
      });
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
        'Storage booking submitted. Admin will review and issue your Space Certificate.' +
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
            <strong className="text-[#191919]">PDF Pre-Fill:</strong> Upload Into-Bond BOE / Invoice PDF
          </span>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#191919] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#333333]">
            <FileUp className="h-3.5 w-3.5" />
            <span>{extracting ? 'Extracting…' : 'Upload BOE PDF'}</span>
            <input type="file" accept=".pdf" className="hidden" disabled={extracting} onChange={handlePdfUpload} />
          </label>
        </div>

        {extractedNote && (
          <div className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2] px-3 py-2 text-xs text-[#191919]">
            {extractedNote}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Company / Importer Name *</label>
            <input className={inputClass} required value={form.customerName} onChange={(e) => update('customerName', e.target.value)} />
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
            <input className={inputClass} required placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Contact Email *</label>
            <input type="email" className={inputClass} required value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Company / Importer Name</label>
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

