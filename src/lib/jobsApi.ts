import { supabase } from './supabase';
import type { PackageDimensionInput } from './referenceSystem';
import { uploadCbwDocument } from './documentsApi';
import { CBW_DETAILS } from '../features/sop/sopData';
import type { UserRole } from '../features/auth/AuthContext';
import type {
  CapturedScaleReading,
  MeasurementPurpose,
  WeighingExceptionRecord,
  WeighingExceptionStatus,
  WeighingMeasurementRecord,
} from '../features/weighing/types';

export type JobStatus =
  | 'Enquiry'
  | 'Space Cert Issued'
  | 'Vehicle Arrived'
  | 'Inspection Passed'
  | 'Weight Escalated'
  | 'Binned & GRA Issued'
  | 'Removal Requested'
  | 'NDC Cleared'
  | 'Outpass Issued'
  | 'Gate Out Closed';

export type RemovalType = 'home_consumption' | 're_export' | 'warehouse_transfer';

export interface DashboardJob {
  id: string;
  customerId: string;
  jobNumber: string;
  customerName: string;
  boeNumber: string;
  boeDate: string;
  bondNumber: string;
  cargoDesc: string;
  packages: number;
  declaredWeightKg: number;

  receiptId?: string;
  actualWeightKg?: number;
  actualPackageCount?: number;
  weightVarianceKg?: number;
  escalationTriggered: boolean;
  escalationNotifiedAt?: string;
  escalationResolved: boolean;
  vehicleRegistration?: string;
  driverName?: string;
  otlNumber?: string;
  cargoConditionNotes?: string;

  assignedBin?: string;
  status: JobStatus;
  ndcCleared: boolean;

  removalId?: string;
  removalNumber?: string;
  removalStatus?: string;
  removalType?: RemovalType;
  ndcNumber?: string;
  paymentCleared?: boolean;
  invoiceNumber?: string;
  invoiceAmount?: number;
  requestedPackageCount?: number;
  requestedWeightKg?: number;
  requestedEtd?: string;
  outpassNumber?: string;
  pickedPackageCount?: number;
  pickedActualWeightKg?: number;
  deliveryZoneVerifiedAt?: string;
  deliveryZoneWeightVarianceKg?: number;
  measurementCount?: number;
  activeExceptionStatus?: WeighingExceptionStatus;
  spaceCertificateId?: string;
  spaceCertificateNumber?: string;
  spaceCertificateStatus?: string;
  spaceAllocatedSqm?: number;
  inwardEta?: string;
  inwardGateId?: string;
  graId?: string;
  graNumber?: string;
  availablePackageCount?: number;
  availableWeightKg?: number;
  handlingCount?: number;
  openRemovalCount?: number;
  assignedTo?: string;
  assignedToName?: string;
  accountsVerificationStatus?: 'pending' | 'verified' | 'discrepancy';
  accountsVerifiedAt?: string;
  totalOrderExpense?: number;
  documentCount?: number;
  expiryDate?: string;
  outpassBarcode?: string;
  importPortCode?: string;
  vasApplicable?: boolean;
  vasAccounted?: boolean;
  opsPaymentCompleted?: boolean;
  opsPaymentRef?: string;
  opsPaymentAmount?: number;
}

interface DashboardJobRow {
  id: string;
  customer_id: string;
  job_number: string;
  customer_name: string;
  boe_number: string;
  boe_date: string;
  bond_number: string;
  cargo_description: string;
  packages: number;
  declared_weight_kg: number;
  job_status: string;

  receipt_id: string | null;
  actual_weight_kg: number | null;
  actual_package_count: number | null;
  weight_variance_kg: number | null;
  escalation_triggered: boolean;
  weight_escalation_customs_email_sent: string | null;
  weight_escalation_resolved: boolean | null;
  vehicle_registration: string | null;
  driver_name: string | null;
  otl_number: string | null;
  cargo_condition_notes: string | null;

  ndc_cleared: boolean;
  outpass_number: string | null;
  removal_status: string | null;

  removal_id: string | null;
  removal_number: string | null;
  removal_type: RemovalType | null;
  ndc_number: string | null;
  payment_cleared: boolean | null;
  invoice_number: string | null;
  invoice_amount: number | null;
  requested_package_count: number | null;
  requested_weight_kg: number | null;
  requested_etd: string | null;

  picked_package_count?: number | null;
  picked_actual_weight_kg?: number | null;
  delivery_zone_verified_at?: string | null;
  delivery_zone_weight_variance_kg?: number | null;
  measurement_count?: number | null;
  active_exception_status?: WeighingExceptionStatus | null;

  space_certificate_id?: string | null;
  space_certificate_number?: string | null;
  space_certificate_status?: string | null;
  space_allocated_sqm?: number | null;
  inward_eta?: string | null;
  inward_gate_id?: string | null;
  gra_id?: string | null;
  gra_number?: string | null;
  available_package_count?: number | null;
  available_weight_kg?: number | null;
  handling_count?: number | null;
  open_removal_count?: number | null;
  assigned_to?: string | null;
  assigned_to_name?: string | null;
  accounts_verification_status?: 'pending' | 'verified' | 'discrepancy' | null;
  accounts_verified_at?: string | null;
  total_order_expense?: number | null;
  document_count?: number | null;
  expiry_date?: string | null;
  outpass_barcode?: string | null;
  import_port_code?: string | null;
  vas_applicable?: boolean | null;
  vas_accounted?: boolean | null;
  ops_payment_completed?: boolean | null;
  ops_payment_ref?: string | null;
  ops_payment_amount?: number | null;

  assigned_bin: string | null;
  created_at: string;
}

export interface JobStatusFields {
  jobStatus: string;
  escalationTriggered: boolean;
  escalationResolved: boolean;
  removalStatus?: string | null;
  outpassNumber?: string | null;
  ndcNumber?: string | null;
  removalId?: string | null;
}

export function deriveJobStatus(fields: JobStatusFields): JobStatus {
  const removalClosed =
    fields.removalStatus === 'gate_exited' ||
    fields.removalStatus === 'removal_closed';

  if (fields.escalationTriggered && !fields.escalationResolved) {
    return 'Weight Escalated';
  }
  if (removalClosed) {
    return 'Gate Out Closed';
  }
  if (fields.outpassNumber) {
    return 'Outpass Issued';
  }
  if (fields.ndcNumber) {
    return 'NDC Cleared';
  }
  if (fields.removalId) {
    return 'Removal Requested';
  }

  switch (fields.jobStatus) {
    case 'space_cert_issued':
    case 'eta_notified':
      return 'Space Cert Issued';
    case 'vehicle_arrived':
      return 'Vehicle Arrived';
    case 'otl_verified':
    case 'checklist_completed':
    case 'unloaded_and_weighed':
      return 'Inspection Passed';
    case 'weight_escalation_hold':
      return 'Weight Escalated';
    case 'binned_and_barcoded':
    case 'gra_issued':
    case 'receipt_closed':
      return 'Binned & GRA Issued';
    default:
      return 'Enquiry';
  }
}

export interface WorkflowStepInfo {
  stepNumber: number;
  totalSteps: number;
  label: string;
  ownerRole: string;
  isHold: boolean;
  isComplete: boolean;
}

export function getNextWorkflowStep(job: DashboardJob): WorkflowStepInfo {
  const totalSteps = 7;
  if (job.status === 'Gate Out Closed') {
    return {
      stepNumber: 7,
      totalSteps,
      label: 'Closed & Dispatched',
      ownerRole: 'Completed',
      isHold: false,
      isComplete: true,
    };
  }
  if (job.escalationTriggered && !job.escalationResolved) {
    return {
      stepNumber: 2,
      totalSteps,
      label: job.escalationNotifiedAt
        ? 'Awaiting Customs / Keeper Resolution'
        : 'Log Customs Notice & Resolve Hold',
      ownerRole: job.escalationNotifiedAt
        ? 'Customs Officer / Keeper'
        : 'Admin Compliance / Keeper',
      isHold: true,
      isComplete: false,
    };
  }
  if (job.actualWeightKg == null) {
    return {
      stepNumber: 2,
      totalSteps,
      label: 'Inward Weighment & 9-Point Check',
      ownerRole: 'Operations / Admin / Keeper',
      isHold: false,
      isComplete: false,
    };
  }
  if (!job.removalId) {
    return {
      stepNumber: 3,
      totalSteps,
      label: 'Request Outward Removal',
      ownerRole: 'Admin Compliance / Keeper',
      isHold: false,
      isComplete: false,
    };
  }
  if (!job.deliveryZoneVerifiedAt) {
    return {
      stepNumber: 4,
      totalSteps,
      label: 'Delivery-Zone Scale Weighing',
      ownerRole: 'Operations / Admin / Keeper',
      isHold: false,
      isComplete: false,
    };
  }
  if (!job.ndcNumber) {
    return {
      stepNumber: 5,
      totalSteps,
      label: 'Issue No-Due Certificate (NDC)',
      ownerRole: 'Accounts Team / Keeper',
      isHold: false,
      isComplete: false,
    };
  }
  if (!job.outpassNumber) {
    return {
      stepNumber: 6,
      totalSteps,
      label: 'Issue Outpass Gate Pass',
      ownerRole: 'Admin Compliance / Keeper',
      isHold: false,
      isComplete: false,
    };
  }
  return {
    stepNumber: 7,
    totalSteps,
    label: 'Security Gate-Out & Register',
    ownerRole: 'Security Team / Keeper',
    isHold: false,
    isComplete: false,
  };
}

function mapStatus(row: DashboardJobRow): JobStatus {
  return deriveJobStatus({
    jobStatus: row.job_status,
    escalationTriggered: Boolean(row.escalation_triggered),
    escalationResolved: Boolean(row.weight_escalation_resolved),
    removalStatus: row.removal_status,
    outpassNumber: row.outpass_number,
    ndcNumber: row.ndc_number,
    removalId: row.removal_id,
  });
}

function mapRow(row: DashboardJobRow): DashboardJob {
  return {
    id: row.id,
    customerId: row.customer_id,
    jobNumber: row.job_number,
    customerName: row.customer_name,
    boeNumber: row.boe_number,
    boeDate: row.boe_date,
    bondNumber: row.bond_number,
    cargoDesc: row.cargo_description,
    packages: row.packages,
    declaredWeightKg: Number(row.declared_weight_kg),

    receiptId: row.receipt_id || undefined,
    actualWeightKg:
      row.actual_weight_kg === null ? undefined : Number(row.actual_weight_kg),
    actualPackageCount:
      row.actual_package_count === null ? undefined : Number(row.actual_package_count),
    weightVarianceKg:
      row.weight_variance_kg === null ? undefined : Number(row.weight_variance_kg),
    escalationTriggered: Boolean(row.escalation_triggered),
    escalationNotifiedAt: row.weight_escalation_customs_email_sent || undefined,
    escalationResolved: Boolean(row.weight_escalation_resolved),
    vehicleRegistration: row.vehicle_registration || undefined,
    driverName: row.driver_name || undefined,
    otlNumber: row.otl_number || undefined,
    cargoConditionNotes: row.cargo_condition_notes || undefined,

    assignedBin: row.assigned_bin || undefined,
    status: mapStatus(row),
    ndcCleared: Boolean(row.ndc_cleared),
    expiryDate: row.expiry_date || undefined,
    outpassBarcode: row.outpass_barcode || undefined,
    importPortCode: row.import_port_code || undefined,
    vasApplicable: row.vas_applicable ?? undefined,
    vasAccounted: row.vas_accounted ?? undefined,
    opsPaymentCompleted: row.ops_payment_completed ?? undefined,
    opsPaymentRef: row.ops_payment_ref || undefined,
    opsPaymentAmount:
      row.ops_payment_amount == null ? undefined : Number(row.ops_payment_amount),

    removalId: row.removal_id || undefined,
    removalNumber: row.removal_number || undefined,
    removalStatus: row.removal_status || undefined,
    removalType: row.removal_type || undefined,
    ndcNumber: row.ndc_number || undefined,
    paymentCleared: row.payment_cleared ?? undefined,
    invoiceNumber: row.invoice_number || undefined,
    invoiceAmount:
      row.invoice_amount === null ? undefined : Number(row.invoice_amount),
    requestedPackageCount:
      row.requested_package_count === null
        ? undefined
        : Number(row.requested_package_count),
    requestedWeightKg:
      row.requested_weight_kg === null ? undefined : Number(row.requested_weight_kg),
    requestedEtd: row.requested_etd || undefined,
    outpassNumber: row.outpass_number || undefined,
    pickedPackageCount:
      row.picked_package_count == null ? undefined : Number(row.picked_package_count),
    pickedActualWeightKg:
      row.picked_actual_weight_kg == null ? undefined : Number(row.picked_actual_weight_kg),
    deliveryZoneVerifiedAt: row.delivery_zone_verified_at || undefined,
    deliveryZoneWeightVarianceKg:
      row.delivery_zone_weight_variance_kg == null
        ? undefined
        : Number(row.delivery_zone_weight_variance_kg),
    measurementCount:
      row.measurement_count == null ? undefined : Number(row.measurement_count),
    activeExceptionStatus: row.active_exception_status || undefined,
    spaceCertificateId: row.space_certificate_id || undefined,
    spaceCertificateNumber: row.space_certificate_number || undefined,
    spaceCertificateStatus: row.space_certificate_status || undefined,
    spaceAllocatedSqm:
      row.space_allocated_sqm == null ? undefined : Number(row.space_allocated_sqm),
    inwardEta: row.inward_eta || undefined,
    inwardGateId: row.inward_gate_id || undefined,
    graId: row.gra_id || undefined,
    graNumber: row.gra_number || undefined,
    availablePackageCount:
      row.available_package_count == null
        ? undefined
        : Number(row.available_package_count),
    availableWeightKg:
      row.available_weight_kg == null ? undefined : Number(row.available_weight_kg),
    handlingCount:
      row.handling_count == null ? undefined : Number(row.handling_count),
    openRemovalCount:
      row.open_removal_count == null ? undefined : Number(row.open_removal_count),
    assignedTo: row.assigned_to || undefined,
    assignedToName: row.assigned_to_name || undefined,
    accountsVerificationStatus: row.accounts_verification_status || undefined,
    accountsVerifiedAt: row.accounts_verified_at || undefined,
    totalOrderExpense:
      row.total_order_expense == null ? undefined : Number(row.total_order_expense),
    documentCount:
      row.document_count == null ? undefined : Number(row.document_count),
  };
}

function friendlyError(
  message: string,
  fallback: string,
  code?: string
): Error {
  if (
    message.includes('does not exist') ||
    message.includes('schema cache') ||
    message.includes('Could not find the table')
  ) {
    return new Error(`Database setup is incomplete: ${message}`);
  }
  if (message.includes('row-level security')) {
    return new Error(
      'Your staff role is not authorised for this action. Contact the warehouse keeper.'
    );
  }
  if (
    code === 'PGRST202' ||
    message.includes('Could not find the function') ||
    message.includes('function public.')
  ) {
    return new Error(
      'Database functions are not installed. Run supabase_production_hardening.sql in the Supabase SQL Editor, then refresh.'
    );
  }
  if (code === '23505') {
    if (message.includes('boe_number')) {
      return new Error(
        'This Bill of Entry already has a job. Exactly one job per BOE is allowed.'
      );
    }
    return new Error('A record with this reference already exists.');
  }
  return new Error(message || fallback);
}

function errorFrom(
  error: { message: string; code?: string } | null,
  fallback: string
): Error | null {
  if (!error) return null;
  return friendlyError(error.message, fallback, error.code);
}

export async function fetchDashboardJobs(): Promise<DashboardJob[]> {
  const { data, error } = await supabase
    .from('dashboard_jobs')
    .select('*')
    .order('created_at', { ascending: false });

  const mappedError = errorFrom(error, 'Could not load jobs.');
  if (mappedError) throw mappedError;

  return ((data ?? []) as DashboardJobRow[]).map(mapRow);
}

export interface CreateJobInput {
  customerName: string;
  iecCode: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  addressLine: string;
  city: string;
  boeNumber: string;
  boeDate: string;
  bondNumber?: string;
  portCode?: string;
  cargoDesc: string;
  packages: number;
  declaredWeightKg: number;
  boeFile?: File;
}

export async function createInwardJob(input: CreateJobInput): Promise<string> {
  const { data, error } = await supabase.rpc('create_inward_job', {
    p_customer_name: input.customerName.trim(),
    p_iec_code: input.iecCode.trim().toUpperCase(),
    p_contact_person: input.contactPerson.trim(),
    p_contact_email: input.contactEmail.trim(),
    p_contact_phone: input.contactPhone.trim(),
    p_address_line: input.addressLine.trim(),
    p_city: input.city.trim(),
    p_boe_number: input.boeNumber.trim(),
    p_boe_date: input.boeDate,
    p_cargo_description: input.cargoDesc.trim(),
    p_package_count: Number(input.packages),
    p_declared_weight: Number(input.declaredWeightKg),
  });

  const mappedError = errorFrom(error, 'Could not create the job.');
  if (mappedError) throw mappedError;

  const jobId = data as string;
  const patch: Record<string, string> = {};
  if (input.bondNumber?.trim()) patch.bond_number = input.bondNumber.trim();
  if (input.portCode?.trim()) patch.port_code = input.portCode.trim().toUpperCase();
  if (Object.keys(patch).length > 0) {
    await supabase.from('jobs').update(patch).eq('id', jobId);
  }

  if (input.boeFile) {
    const uploaded = await uploadCbwDocument(input.boeFile, `jobs/${jobId}`, 'boe');
    await recordJobDocument({
      jobId,
      operationType: 'intake',
      docCategory: 'boe_pdf',
      filePath: uploaded.path,
      fileName: uploaded.fileName,
      notes: 'Into-Bond BOE uploaded during admin inward registration.',
    });
  }

  return jobId;
}

export interface WeighmentInput {
  jobId: string;
  actualWeightKg: number;
  actualPackageCount: number;
  vehicleRegistration: string;
  driverName: string;
  driverLicense?: string;
  arrivalSecurityType: 'otl' | 'customs_escort';
  otlNumber?: string;
  otlCondition?: 'intact' | 'broken' | 'tampered' | 'missing' | 'inconsistent';
  customsEscortName?: string;
  customsEscortDesignation?: string;
  cargoConditionNotes?: string;
  checkpoints: {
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
}

export async function recordWeighment(input: WeighmentInput): Promise<void> {
  const { error } = await supabase.rpc('record_weighment', {
    p_job_id: input.jobId,
    p_actual_weight: input.actualWeightKg,
    p_actual_package_count: input.actualPackageCount,
    p_vehicle_registration: input.vehicleRegistration.trim(),
    p_driver_name: input.driverName.trim(),
    p_driver_license: input.driverLicense?.trim() || null,
    p_arrival_security_type: input.arrivalSecurityType,
    p_otl_number: input.otlNumber?.trim() || null,
    p_otl_condition: input.otlCondition || null,
    p_customs_escort_name: input.customsEscortName?.trim() || null,
    p_customs_escort_designation: input.customsEscortDesignation?.trim() || null,
    p_cargo_condition_notes: input.cargoConditionNotes?.trim() || null,
    p_checkpoints: input.checkpoints,
  });

  const mappedError = errorFrom(error, 'Could not record the weighment.');
  if (mappedError) throw mappedError;
}

export interface RemovalRequestInput {
  jobId: string;
  type: RemovalType;
  requestedPackageCount: number;
  requestedWeightKg: number;
  requestedEtd: string;

  exBondBoeNumber?: string;
  exBondBoeDate?: string;
  oocNumber?: string;
  oocDate?: string;
  dutyPaymentChallanRef?: string;

  shippingBillNumber?: string;
  shippingBillDate?: string;
  leoNumber?: string;
  leoDate?: string;
  section69OrderRef?: string;

  formANumber?: string;
  destinationWarehouseCode?: string;
  destinationWarehouseName?: string;
  customsTransferPermissionRef?: string;

  outwardOtlNumber?: string;
}

export async function requestRemoval(input: RemovalRequestInput): Promise<void> {
  const { error } = await supabase.rpc('request_removal', {
    p_job_id: input.jobId,
    p_type: input.type,
    p_requested_package_count: input.requestedPackageCount,
    p_requested_weight: input.requestedWeightKg,
    p_requested_etd: input.requestedEtd,
    p_ex_bond_boe_number: input.exBondBoeNumber?.trim() || null,
    p_ex_bond_boe_date: input.exBondBoeDate || null,
    p_ooc_number: input.oocNumber?.trim() || null,
    p_ooc_date: input.oocDate || null,
    p_duty_payment_challan_ref: input.dutyPaymentChallanRef?.trim() || null,
    p_shipping_bill_number: input.shippingBillNumber?.trim() || null,
    p_shipping_bill_date: input.shippingBillDate || null,
    p_leo_number: input.leoNumber?.trim() || null,
    p_leo_date: input.leoDate || null,
    p_section_69_order_ref: input.section69OrderRef?.trim() || null,
    p_form_a_number: input.formANumber?.trim() || null,
    p_destination_warehouse_code: input.destinationWarehouseCode?.trim() || null,
    p_destination_warehouse_name: input.destinationWarehouseName?.trim() || null,
    p_customs_transfer_permission_ref: input.customsTransferPermissionRef?.trim() || null,
    p_outward_otl_number: input.outwardOtlNumber?.trim() || null,
  });

  const mappedError = errorFrom(error, 'Could not request the removal.');
  if (mappedError) throw mappedError;
}

export interface IssueNdcInput {
  removalId: string;
  invoiceNumber: string;
  invoiceAmount: number;
}

export async function issueNdc(input: IssueNdcInput): Promise<void> {
  const { error } = await supabase.rpc('issue_ndc', {
    p_removal_id: input.removalId,
    p_invoice_number: input.invoiceNumber.trim(),
    p_invoice_amount: input.invoiceAmount,
  });

  const mappedError = errorFrom(error, 'Could not issue the NDC.');
  if (mappedError) throw mappedError;
}

export async function issueOutpass(removalId: string): Promise<void> {
  const { error } = await supabase.rpc('issue_outpass', {
    p_removal_id: removalId,
  });

  const mappedError = errorFrom(error, 'Could not issue the outpass.');
  if (mappedError) throw mappedError;
}

export interface GateOutInput {
  removalId: string;
  vehicleNumber: string;
  driverName: string;
  otlSealNumber?: string;
  customsAuthReference: string;
  gorodRepresentativeSignature: string;
  driverSignature: string;
  customsInspectorSignature?: string;
}

export async function gateOut(input: GateOutInput): Promise<void> {
  const { error } = await supabase.rpc('gate_out', {
    p_removal_id: input.removalId,
    p_vehicle_number: input.vehicleNumber.trim(),
    p_driver_name: input.driverName.trim(),
    p_otl_seal_number: input.otlSealNumber?.trim() || null,
    p_customs_auth_reference: input.customsAuthReference.trim(),
    p_gorod_representative_signature: input.gorodRepresentativeSignature.trim(),
    p_driver_signature: input.driverSignature.trim(),
    p_customs_inspector_signature:
      input.customsInspectorSignature?.trim() || null,
  });

  const mappedError = errorFrom(error, 'Could not record the gate-out.');
  if (mappedError) throw mappedError;
}

export interface CustomsNotificationInput {
  receiptId: string;
  reference: string;
  notifiedTo: string;
}

export async function logCustomsNotification(
  input: CustomsNotificationInput
): Promise<void> {
  const { error } = await supabase.rpc('log_customs_notification', {
    p_receipt_id: input.receiptId,
    p_reference: input.reference.trim(),
    p_notified_to: input.notifiedTo.trim(),
  });

  const mappedError = errorFrom(error, 'Could not record the Customs notification.');
  if (mappedError) throw mappedError;
}

export interface ResolveEscalationInput {
  receiptId: string;
  resolutionReference: string;
  notes?: string;
}

export async function resolveWeightEscalation(
  input: ResolveEscalationInput
): Promise<void> {
  const { error } = await supabase.rpc('resolve_weight_escalation', {
    p_receipt_id: input.receiptId,
    p_resolution_reference: input.resolutionReference.trim(),
    p_notes: input.notes?.trim() || null,
  });

  const mappedError = errorFrom(error, 'Could not resolve the weight hold.');
  if (mappedError) throw mappedError;
}

export interface ScaleWeighmentInput extends WeighmentInput {
  scaleReading?: CapturedScaleReading | null;
}

export async function recordInwardScaleWeighment(
  input: ScaleWeighmentInput
): Promise<void> {
  if (input.scaleReading?.isSimulated) {
    throw new Error(
      'Simulated scale readings cannot be saved to production warehouse records.'
    );
  }

  const telemetry = input.scaleReading;
  const { error } = await supabase.rpc('record_inward_scale_weighment', {
    p_job_id: input.jobId,
    p_actual_weight_kg: input.actualWeightKg,
    p_actual_package_count: input.actualPackageCount,
    p_vehicle_registration: input.vehicleRegistration.trim(),
    p_driver_name: input.driverName.trim(),
    p_driver_license: input.driverLicense?.trim() || null,
    p_arrival_security_type: input.arrivalSecurityType,
    p_otl_number: input.otlNumber?.trim() || null,
    p_otl_condition: input.otlCondition || null,
    p_customs_escort_name: input.customsEscortName?.trim() || null,
    p_customs_escort_designation: input.customsEscortDesignation?.trim() || null,
    p_cargo_condition_notes: input.cargoConditionNotes?.trim() || null,
    p_checkpoints: input.checkpoints,
    p_device_code: telemetry?.deviceCode || 'GL-SCALE-01',
    p_com_port: telemetry?.comPort || null,
    p_raw_packet: telemetry?.rawPacket || null,
    p_measured_weight: telemetry?.measuredWeight ?? input.actualWeightKg,
    p_measured_unit: telemetry?.measuredUnit || 'kg',
    p_stability_source: telemetry?.stabilitySource || 'MANUAL',
    p_is_stable: telemetry ? telemetry.isStable : true,
    p_is_simulated: false,
    p_bridge_session_id: telemetry ? `ws-${telemetry.capturedAt}` : null,
  });

  if (
    error &&
    (error.code === 'PGRST202' || error.message.includes('Could not find the function')) &&
    !telemetry
  ) {
    await recordWeighment(input);
    return;
  }

  const mappedError = errorFrom(error, 'Could not record the weighment.');
  if (mappedError) throw mappedError;
}

export interface InwardReweighInput {
  jobId: string;
  receiptId: string;
  actualWeightKg: number;
  purpose: MeasurementPurpose;
  reason?: string;
  scaleReading?: CapturedScaleReading | null;
}

export async function recordInwardReweighment(
  input: InwardReweighInput
): Promise<string> {
  if (input.scaleReading?.isSimulated) {
    throw new Error(
      'Simulated scale readings cannot be saved to production warehouse records.'
    );
  }

  const telemetry = input.scaleReading;
  const { data, error } = await supabase.rpc('record_inward_reweighment', {
    p_job_id: input.jobId,
    p_receipt_id: input.receiptId,
    p_actual_weight_kg: input.actualWeightKg,
    p_purpose: input.purpose,
    p_reason: input.reason?.trim() || null,
    p_device_code: telemetry?.deviceCode || 'GL-SCALE-01',
    p_com_port: telemetry?.comPort || null,
    p_raw_packet: telemetry?.rawPacket || null,
    p_measured_weight: telemetry?.measuredWeight ?? input.actualWeightKg,
    p_measured_unit: telemetry?.measuredUnit || 'kg',
    p_stability_source: telemetry?.stabilitySource || 'MANUAL',
    p_is_stable: telemetry ? telemetry.isStable : true,
    p_is_simulated: false,
    p_bridge_session_id: telemetry ? `ws-${telemetry.capturedAt}` : null,
  });

  const mappedError = errorFrom(error, 'Could not record the reweighment.');
  if (mappedError) throw mappedError;
  return data as string;
}

export interface OutwardWeighmentInput {
  removalId: string;
  pickedPackageCount: number;
  pickedActualWeightKg: number;
  conditionNotes?: string;
  purpose?: MeasurementPurpose;
  reason?: string;
  scaleReading?: CapturedScaleReading | null;
}

export async function recordOutwardWeighment(
  input: OutwardWeighmentInput
): Promise<string> {
  if (input.scaleReading?.isSimulated) {
    throw new Error(
      'Simulated scale readings cannot be saved to production warehouse records.'
    );
  }

  const telemetry = input.scaleReading;
  const { data, error } = await supabase.rpc('record_outward_weighment', {
    p_removal_id: input.removalId,
    p_picked_package_count: input.pickedPackageCount,
    p_picked_actual_weight_kg: input.pickedActualWeightKg,
    p_condition_notes: input.conditionNotes?.trim() || null,
    p_purpose: input.purpose || 'initial',
    p_reason: input.reason?.trim() || null,
    p_device_code: telemetry?.deviceCode || 'GL-SCALE-01',
    p_com_port: telemetry?.comPort || null,
    p_raw_packet: telemetry?.rawPacket || null,
    p_measured_weight: telemetry?.measuredWeight ?? input.pickedActualWeightKg,
    p_measured_unit: telemetry?.measuredUnit || 'kg',
    p_stability_source: telemetry?.stabilitySource || 'MANUAL',
    p_is_stable: telemetry ? telemetry.isStable : true,
    p_is_simulated: false,
    p_bridge_session_id: telemetry ? `ws-${telemetry.capturedAt}` : null,
  });

  const mappedError = errorFrom(error, 'Could not record outward delivery weighing.');
  if (mappedError) throw mappedError;
  return data as string;
}

export async function fetchWeighingThresholdKg(): Promise<number> {
  const { data, error } = await supabase
    .from('weighing_settings')
    .select('weight_threshold_kg')
    .eq('id', 1)
    .maybeSingle<{ weight_threshold_kg: number }>();

  if (error || !data) return CBW_DETAILS.weightThresholdKg;
  return Number(data.weight_threshold_kg) || CBW_DETAILS.weightThresholdKg;
}

export async function updateWeighingThreshold(
  thresholdKg: number,
  reason: string
): Promise<void> {
  const { error } = await supabase.rpc('update_weighing_threshold', {
    p_threshold_kg: thresholdKg,
    p_reason: reason.trim(),
  });
  const mappedError = errorFrom(error, 'Could not update weighing threshold.');
  if (mappedError) throw mappedError;
}

interface MeasurementRow {
  id: string;
  job_id: string;
  inward_receipt_id: string | null;
  removal_id: string | null;
  direction: 'inward' | 'outward';
  purpose: MeasurementPurpose;
  measured_weight: number;
  measured_unit: string;
  weight_kg: number;
  reference_weight_kg: number;
  variance_kg: number;
  threshold_kg: number;
  discrepancy_status: 'WITHIN_THRESHOLD' | 'DISCREPANCY';
  raw_packet: string | null;
  com_port: string | null;
  stability_source: 'DEVICE' | 'SOFTWARE' | 'MANUAL' | 'UNSTABLE';
  is_stable: boolean;
  supersedes_measurement_id: string | null;
  correction_reason: string | null;
  notes: string | null;
  captured_by: string;
  captured_at: string;
}

function mapMeasurementRow(row: MeasurementRow): WeighingMeasurementRecord {
  return {
    id: row.id,
    jobId: row.job_id,
    inwardReceiptId: row.inward_receipt_id || undefined,
    removalId: row.removal_id || undefined,
    direction: row.direction,
    purpose: row.purpose,
    measuredWeight: Number(row.measured_weight),
    measuredUnit: row.measured_unit,
    weightKg: Number(row.weight_kg),
    referenceWeightKg: Number(row.reference_weight_kg),
    varianceKg: Number(row.variance_kg),
    thresholdKg: Number(row.threshold_kg),
    discrepancyStatus: row.discrepancy_status,
    rawPacket: row.raw_packet || undefined,
    comPort: row.com_port || undefined,
    stabilitySource: row.stability_source,
    isStable: row.is_stable,
    supersedesMeasurementId: row.supersedes_measurement_id || undefined,
    correctionReason: row.correction_reason || undefined,
    notes: row.notes || undefined,
    capturedBy: row.captured_by,
    capturedAt: row.captured_at,
  };
}

export async function fetchJobMeasurements(
  jobId: string
): Promise<WeighingMeasurementRecord[]> {
  const { data, error } = await supabase
    .from('weighing_measurements')
    .select('*')
    .eq('job_id', jobId)
    .order('captured_at', { ascending: false });

  if (error) {
    if (error.code === 'PGRST205' || error.message.includes('does not exist')) return [];
    throw errorFrom(error, 'Could not load weighing history.')!;
  }
  return ((data ?? []) as MeasurementRow[]).map(mapMeasurementRow);
}

export async function fetchAllMeasurements(
  limit: number = 100
): Promise<WeighingMeasurementRecord[]> {
  const { data, error } = await supabase
    .from('weighing_measurements')
    .select('*')
    .order('captured_at', { ascending: false })
    .limit(limit);

  if (error) {
    if (error.code === 'PGRST205' || error.message.includes('does not exist')) return [];
    throw errorFrom(error, 'Could not load weighing report.')!;
  }
  return ((data ?? []) as MeasurementRow[]).map(mapMeasurementRow);
}

interface ExceptionRow {
  id: string;
  job_id: string;
  boe_number: string;
  direction: 'inward' | 'outward';
  inward_receipt_id: string | null;
  removal_id: string | null;
  measurement_id: string;
  reference_weight_kg: number;
  actual_weight_kg: number;
  difference_kg: number;
  threshold_kg: number;
  unit: string;
  status: WeighingExceptionStatus;
  customs_notified_to: string | null;
  customs_email_ref: string | null;
  customs_notified_at: string | null;
  resolution_ref: string | null;
  resolution_notes: string | null;
  created_at: string;
  updated_at: string;
}

function mapExceptionRow(row: ExceptionRow): WeighingExceptionRecord {
  return {
    id: row.id,
    jobId: row.job_id,
    boeNumber: row.boe_number,
    direction: row.direction,
    inwardReceiptId: row.inward_receipt_id || undefined,
    removalId: row.removal_id || undefined,
    measurementId: row.measurement_id,
    referenceWeightKg: Number(row.reference_weight_kg),
    actualWeightKg: Number(row.actual_weight_kg),
    differenceKg: Number(row.difference_kg),
    thresholdKg: Number(row.threshold_kg),
    unit: row.unit,
    status: row.status,
    customsNotifiedTo: row.customs_notified_to || undefined,
    customsEmailRef: row.customs_email_ref || undefined,
    customsNotifiedAt: row.customs_notified_at || undefined,
    resolutionRef: row.resolution_ref || undefined,
    resolutionNotes: row.resolution_notes || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchJobExceptions(
  jobId: string
): Promise<WeighingExceptionRecord[]> {
  const { data, error } = await supabase
    .from('weighing_exceptions')
    .select('*')
    .eq('job_id', jobId)
    .order('created_at', { ascending: false });

  if (error) {
    if (error.code === 'PGRST205' || error.message.includes('does not exist')) return [];
    throw errorFrom(error, 'Could not load weighing exceptions.')!;
  }
  return ((data ?? []) as ExceptionRow[]).map(mapExceptionRow);
}

export async function updateWeighingExceptionStatus(input: {
  exceptionId: string;
  status: WeighingExceptionStatus;
  customsTo?: string;
  customsRef?: string;
  resolutionRef?: string;
  resolutionNotes?: string;
}): Promise<void> {
  const { error } = await supabase.rpc('update_weighing_exception_status', {
    p_exception_id: input.exceptionId,
    p_status: input.status,
    p_customs_to: input.customsTo?.trim() || null,
    p_customs_ref: input.customsRef?.trim() || null,
    p_resolution_ref: input.resolutionRef?.trim() || null,
    p_resolution_notes: input.resolutionNotes?.trim() || null,
  });

  const mappedError = errorFrom(error, 'Could not update exception status.');
  if (mappedError) throw mappedError;
}

export interface AuditLogEntry {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  performedById: string | null;
  performedByName: string;
  performedByEmail?: string;
  performedByRole: string;
  performedByBadge: string;
  details: Record<string, unknown>;
  timestamp: string;
}

interface AuditLogRow {
  id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  performed_by: string | null;
  performed_by_name?: string | null;
  performed_by_email?: string | null;
  performed_by_role?: string | null;
  performed_by_badge?: string | null;
  details: Record<string, unknown> | null;
  timestamp: string;
}

interface StaffProfileSummary {
  id: string;
  full_name: string;
  email: string;
  role: string;
  badge_number: string | null;
}

export async function fetchAuditLogs(
  limit: number = 120,
  filterEntityIds?: string[]
): Promise<AuditLogEntry[]> {
  let query = supabase
    .from('audit_logs')
    .select(
      'id, entity_type, entity_id, action, performed_by, performed_by_name, performed_by_email, performed_by_role, performed_by_badge, details, timestamp'
    )
    .order('timestamp', { ascending: false })
    .limit(limit);

  if (filterEntityIds && filterEntityIds.length > 0) {
    query = query.in('entity_id', filterEntityIds);
  }

  const [logsResInitial, { data: profiles }] = await Promise.all([
    query,
    supabase.from('profiles').select('id, full_name, email, role, badge_number'),
  ]);

  let { data: logs, error: logsError } = logsResInitial;
  if (logsError && logsError.message.includes('performed_by_email')) {
    let fallbackQuery = supabase
      .from('audit_logs')
      .select(
        'id, entity_type, entity_id, action, performed_by, performed_by_name, performed_by_role, performed_by_badge, details, timestamp'
      )
      .order('timestamp', { ascending: false })
      .limit(limit);
    if (filterEntityIds && filterEntityIds.length > 0) {
      fallbackQuery = fallbackQuery.in('entity_id', filterEntityIds);
    }
    const fallbackRes = await fallbackQuery;
    logs = fallbackRes.data as typeof logs;
    logsError = fallbackRes.error;
  }

  if (logsError) {
    if (logsError.code === 'PGRST205' || logsError.message.includes('does not exist')) {
      return [];
    }
    throw errorFrom(logsError, 'Could not load activity logs.')!;
  }

  const profileMap = new Map<string, StaffProfileSummary>();
  for (const p of (profiles ?? []) as StaffProfileSummary[]) {
    profileMap.set(p.id, p);
  }

  return ((logs ?? []) as AuditLogRow[]).map((row) => {
    const staff = row.performed_by ? profileMap.get(row.performed_by) : undefined;
    return {
      id: row.id,
      entityType: row.entity_type,
      entityId: row.entity_id,
      action: row.action,
      performedById: row.performed_by,
      performedByName: staff?.full_name || row.performed_by_name || 'System / Unknown',
      performedByEmail: staff?.email || row.performed_by_email || undefined,
      performedByRole: staff?.role || row.performed_by_role || 'system',
      performedByBadge: staff?.badge_number || row.performed_by_badge || '—',
      details: row.details ?? {},
      timestamp: row.timestamp,
    };
  });
}

export interface StaffAccountRecord {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  badgeNumber: string;
  department: string;
  isActive: boolean;
  createdAt: string;
}

interface StaffProfileRow {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  badge_number: string | null;
  department: string | null;
  is_active: boolean;
  created_at: string;
}

export async function fetchStaffProfiles(): Promise<StaffAccountRecord[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, badge_number, department, is_active, created_at')
    .order('is_active', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    if (error.code === 'PGRST205' || error.message.includes('does not exist')) return [];
    throw errorFrom(error, 'Could not load staff profiles.')!;
  }

  return ((data ?? []) as StaffProfileRow[]).map((row) => ({
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    badgeNumber: row.badge_number || '—',
    department: row.department || 'Unassigned',
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  }));
}

export async function updateStaffAccount(input: {
  userId: string;
  role: UserRole;
  isActive: boolean;
  badgeNumber?: string;
  department?: string;
}): Promise<void> {
  const { error } = await supabase.rpc('admin_update_staff_account', {
    p_user_id: input.userId,
    p_role: input.role,
    p_is_active: input.isActive,
    p_badge_number: input.badgeNumber?.trim() || null,
    p_department: input.department?.trim() || null,
  });

  const mappedError = errorFrom(error, 'Could not update staff account.');
  if (mappedError) throw mappedError;
}

// ---------------------------------------------------------------------------
// SOP 4.1.3 — Space Certificate
// ---------------------------------------------------------------------------

export async function prepareSpaceCertificate(input: {
  jobId: string;
  spaceAllocatedSqm: number;
  validUntil: string;
  documentUrl?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('prepare_space_certificate', {
    p_job_id: input.jobId,
    p_space_allocated_sqm: input.spaceAllocatedSqm,
    p_valid_until: input.validUntil,
    p_document_url: input.documentUrl?.trim() || null,
  });
  const mappedError = errorFrom(error, 'Could not prepare Space Certificate.');
  if (mappedError) throw mappedError;
  return data as string;
}

export async function approveSpaceCertificate(
  certificateId: string,
  approved: boolean = true
): Promise<void> {
  const { error } = await supabase.rpc('approve_space_certificate', {
    p_certificate_id: certificateId,
    p_approved: approved,
  });
  const mappedError = errorFrom(error, 'Could not approve Space Certificate.');
  if (mappedError) throw mappedError;
}

// ---------------------------------------------------------------------------
// SOP 4.1.4 — ETA & Pre-Arrival
// ---------------------------------------------------------------------------

export async function recordInwardEta(input: {
  jobId: string;
  etaIso: string;
  customsEmailRef?: string;
  notes?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('record_inward_eta', {
    p_job_id: input.jobId,
    p_eta: input.etaIso,
    p_customs_email_ref: input.customsEmailRef?.trim() || null,
    p_notes: input.notes?.trim() || null,
  });
  const mappedError = errorFrom(error, 'Could not record inward ETA.');
  if (mappedError) throw mappedError;
  return data as string;
}

// ---------------------------------------------------------------------------
// SOP 4.1.5 / 4.1.11 — Security Inward Gate Register
// ---------------------------------------------------------------------------

export async function recordInwardGateEntry(input: {
  jobId: string;
  vehicleNumber: string;
  driverName: string;
  otlOrEscortRef: string;
  packageCountReceived: number;
  gorodSig: string;
  driverSig: string;
  customsSig?: string;
  notes?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('record_inward_gate_entry', {
    p_job_id: input.jobId,
    p_vehicle_number: input.vehicleNumber.trim(),
    p_driver_name: input.driverName.trim(),
    p_otl_or_escort_ref: input.otlOrEscortRef.trim(),
    p_package_count_received: input.packageCountReceived,
    p_gorod_sig: input.gorodSig.trim(),
    p_driver_sig: input.driverSig.trim(),
    p_customs_sig: input.customsSig?.trim() || null,
    p_notes: input.notes?.trim() || null,
  });
  const mappedError = errorFrom(error, 'Could not record inward gate register.');
  if (mappedError) throw mappedError;
  return data as string;
}

// ---------------------------------------------------------------------------
// SOP 4.1.9 — Bin Allocation & Barcode
// ---------------------------------------------------------------------------

export interface WarehouseBinRecord {
  id: string;
  binCode: string;
  zoneName: string;
  capacitySqm: number;
  maxWeightCapacityKg?: number;
  isOccupied: boolean;
}

export async function fetchWarehouseBins(): Promise<WarehouseBinRecord[]> {
  const { data, error } = await supabase
    .from('warehouse_bins')
    .select('id, bin_code, zone_name, capacity_sqm, max_weight_capacity_kg, is_occupied')
    .order('bin_code', { ascending: true });

  if (error) {
    if (error.code === 'PGRST205' || error.message.includes('does not exist')) return [];
    throw errorFrom(error, 'Could not load warehouse bins.')!;
  }

  return ((data ?? []) as Array<{
    id: string;
    bin_code: string;
    zone_name: string;
    capacity_sqm: number;
    max_weight_capacity_kg: number | null;
    is_occupied: boolean;
  }>).map((row) => ({
    id: row.id,
    binCode: row.bin_code,
    zoneName: row.zone_name,
    capacitySqm: Number(row.capacity_sqm),
    maxWeightCapacityKg:
      row.max_weight_capacity_kg == null ? undefined : Number(row.max_weight_capacity_kg),
    isOccupied: Boolean(row.is_occupied),
  }));
}

export async function assignInventoryBin(input: {
  jobId: string;
  binCode: string;
  barcodeLabel: string;
  notes?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('assign_inventory_bin', {
    p_job_id: input.jobId,
    p_bin_code: input.binCode.trim(),
    p_barcode_label: input.barcodeLabel.trim(),
    p_notes: input.notes?.trim() || null,
  });
  const mappedError = errorFrom(error, 'Could not assign bin and barcode.');
  if (mappedError) throw mappedError;
  return data as string;
}

// ---------------------------------------------------------------------------
// SOP 4.1.10 / 4.1.12 — Goods Received Acknowledgement (GRA)
// ---------------------------------------------------------------------------

export async function issueGra(input: {
  jobId: string;
  discrepanciesNoted?: string;
  officialSeal?: boolean;
  emailedToCustomer?: boolean;
  emailedToCustoms?: boolean;
  documentUrl?: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('issue_gra', {
    p_job_id: input.jobId,
    p_discrepancies_noted: input.discrepanciesNoted?.trim() || null,
    p_official_seal: input.officialSeal ?? true,
    p_emailed_to_customer: input.emailedToCustomer ?? true,
    p_emailed_to_customs: input.emailedToCustoms ?? true,
    p_document_url: input.documentUrl?.trim() || null,
  });
  const mappedError = errorFrom(error, 'Could not issue Goods Received Acknowledgement.');
  if (mappedError) throw mappedError;
  return data as string;
}

// ---------------------------------------------------------------------------
// SOP 4.3 — Handling & Storage Activities
// ---------------------------------------------------------------------------

export type HandlingActivityType =
  | 'section_64_operations'
  | 'government_sampling'
  | 'warehousing_extension'
  | 'bank_guarantee_record'
  | 'relinquishment_of_goods';

export interface HandlingActivityRecord {
  id: string;
  jobId: string;
  activityType: HandlingActivityType;
  activityDate: string;
  description?: string;
  purpose?: string;
  samplingAgency?: string;
  samplingRef?: string;
  sampleQuantity?: number;
  sampleUnit?: string;
  originalExpiryDate?: string;
  extendedExpiryDate?: string;
  extensionOrderRef?: string;
  bankGuaranteeAmount?: number;
  bankGuaranteeExpiry?: string;
  bankGuaranteeRef?: string;
  relinquishedPackages?: number;
  relinquishedWeightKg?: number;
  relinquishmentOrderRef?: string;
  warehouseKeeperApproved: boolean;
  customsNotifiedAt?: string;
  mediaUrls: string[];
  createdAt: string;
}

export async function fetchJobHandlingActivities(
  jobId?: string
): Promise<HandlingActivityRecord[]> {
  let query = supabase
    .from('handling_activities')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (jobId) query = query.eq('job_id', jobId);

  const { data, error } = await query;
  if (error) {
    if (error.code === 'PGRST205' || error.message.includes('does not exist')) return [];
    throw errorFrom(error, 'Could not load handling activities.')!;
  }

  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    jobId: String(r.job_id),
    activityType: r.activity_type as HandlingActivityType,
    activityDate: String(r.activity_date),
    description: (r.section_64_description as string) || undefined,
    purpose: (r.section_64_purpose as string) || (r.sample_purpose as string) || (r.extension_reason as string) || undefined,
    samplingAgency: (r.sampling_agency_name as string) || undefined,
    samplingRef: (r.sampling_order_ref as string) || undefined,
    sampleQuantity: r.sample_quantity == null ? undefined : Number(r.sample_quantity),
    sampleUnit: (r.sample_unit as string) || undefined,
    originalExpiryDate: (r.original_expiry_date as string) || undefined,
    extendedExpiryDate: (r.extended_expiry_date as string) || undefined,
    extensionOrderRef: (r.extension_order_ref as string) || undefined,
    bankGuaranteeAmount:
      r.bank_guarantee_amount == null ? undefined : Number(r.bank_guarantee_amount),
    bankGuaranteeExpiry: (r.bank_guarantee_expiry as string) || undefined,
    bankGuaranteeRef: (r.bank_guarantee_ref as string) || undefined,
    relinquishedPackages:
      r.relinquished_package_count == null ? undefined : Number(r.relinquished_package_count),
    relinquishedWeightKg:
      r.relinquished_weight_kg == null ? undefined : Number(r.relinquished_weight_kg),
    relinquishmentOrderRef: (r.relinquishment_customs_order_ref as string) || undefined,
    warehouseKeeperApproved: Boolean(r.warehouse_keeper_approved),
    customsNotifiedAt: (r.customs_notified_at as string) || undefined,
    mediaUrls: Array.isArray(r.media_urls) ? (r.media_urls as string[]) : [],
    createdAt: String(r.created_at),
  }));
}

export async function createHandlingActivity(input: {
  jobId: string;
  activityType: HandlingActivityType;
  activityDate: string;
  description?: string;
  purpose?: string;
  samplingAgency?: string;
  samplingRef?: string;
  sampleQty?: number;
  sampleUnit?: string;
  originalExpiry?: string;
  extendedExpiry?: string;
  extensionOrder?: string;
  bgAmount?: number;
  bgExpiry?: string;
  bgRef?: string;
  relinquishPkgs?: number;
  relinquishWeight?: number;
  relinquishOrder?: string;
  mediaUrls?: string[];
}): Promise<string> {
  const { data, error } = await supabase.rpc('create_handling_activity', {
    p_job_id: input.jobId,
    p_activity_type: input.activityType,
    p_activity_date: input.activityDate,
    p_description: input.description?.trim() || null,
    p_purpose: input.purpose?.trim() || null,
    p_sampling_agency: input.samplingAgency?.trim() || null,
    p_sampling_ref: input.samplingRef?.trim() || null,
    p_sample_qty: input.sampleQty ?? null,
    p_sample_unit: input.sampleUnit?.trim() || null,
    p_original_expiry: input.originalExpiry || null,
    p_extended_expiry: input.extendedExpiry || null,
    p_extension_order: input.extensionOrder?.trim() || null,
    p_bg_amount: input.bgAmount ?? null,
    p_bg_expiry: input.bgExpiry || null,
    p_bg_ref: input.bgRef?.trim() || null,
    p_relinquish_pkgs: input.relinquishPkgs ?? null,
    p_relinquish_weight: input.relinquishWeight ?? null,
    p_relinquish_order: input.relinquishOrder?.trim() || null,
    p_media_urls: input.mediaUrls ?? [],
  });
  const mappedError = errorFrom(error, 'Could not record handling activity.');
  if (mappedError) throw mappedError;
  return data as string;
}

export async function approveHandlingActivity(
  activityId: string,
  customsNotified: boolean = true
): Promise<void> {
  const { error } = await supabase.rpc('approve_handling_activity', {
    p_activity_id: activityId,
    p_customs_notified: customsNotified,
  });
  const mappedError = errorFrom(error, 'Could not approve handling activity.');
  if (mappedError) throw mappedError;
}

// ---------------------------------------------------------------------------
// SOP 4.4 — ICEGATE Monthly Returns (Form A & Form B)
// ---------------------------------------------------------------------------

export interface MonthlyReturnRecord {
  id: string;
  returnMonth: number;
  returnYear: number;
  formType: 'form_a' | 'form_b';
  summaryData: Record<string, unknown>;
  warehouseKeeperApproved: boolean;
  icegateAckNumber?: string;
  filedAt?: string;
  customsEmailConfirmationSent?: string;
  status: 'draft' | 'approved' | 'filed_on_icegate' | 'acknowledged';
  createdAt: string;
}

export async function fetchMonthlyReturns(): Promise<MonthlyReturnRecord[]> {
  const { data, error } = await supabase
    .from('monthly_returns')
    .select('*')
    .order('return_year', { ascending: false })
    .order('return_month', { ascending: false });

  if (error) {
    if (error.code === 'PGRST205' || error.message.includes('does not exist')) return [];
    throw errorFrom(error, 'Could not load monthly returns.')!;
  }

  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    returnMonth: Number(r.return_month),
    returnYear: Number(r.return_year),
    formType: r.form_type as 'form_a' | 'form_b',
    summaryData: (r.summary_data as Record<string, unknown>) ?? {},
    warehouseKeeperApproved: Boolean(r.warehouse_keeper_approved),
    icegateAckNumber: (r.icegate_ack_number as string) || undefined,
    filedAt: (r.filed_at as string) || undefined,
    customsEmailConfirmationSent:
      (r.customs_email_confirmation_sent as string) || undefined,
    status: r.status as MonthlyReturnRecord['status'],
    createdAt: String(r.created_at),
  }));
}

export async function compileMonthlyReturn(
  month: number,
  year: number,
  formType: 'form_a' | 'form_b'
): Promise<string> {
  const { data, error } = await supabase.rpc('compile_monthly_return', {
    p_month: month,
    p_year: year,
    p_form_type: formType,
  });
  const mappedError = errorFrom(error, 'Could not compile monthly return.');
  if (mappedError) throw mappedError;
  return data as string;
}

export async function approveMonthlyReturn(returnId: string): Promise<void> {
  const { error } = await supabase.rpc('approve_monthly_return', {
    p_return_id: returnId,
  });
  const mappedError = errorFrom(error, 'Could not approve monthly return.');
  if (mappedError) throw mappedError;
}

export async function fileMonthlyReturn(
  returnId: string,
  icegateAckNumber: string,
  customsEmailSent: boolean = true
): Promise<void> {
  const { error } = await supabase.rpc('file_monthly_return', {
    p_return_id: returnId,
    p_icegate_ack_number: icegateAckNumber.trim(),
    p_customs_email_sent: customsEmailSent,
  });
  const mappedError = errorFrom(error, 'Could not record ICEGATE filing.');
  if (mappedError) throw mappedError;
}

export const WEIGHT_THRESHOLD_KG = CBW_DETAILS.weightThresholdKg;

// ---------------------------------------------------------------------------
// Customer Portal APIs (/portal)
// ---------------------------------------------------------------------------

export async function fetchCustomerJobs(): Promise<DashboardJob[]> {
  const { data, error } = await supabase.rpc('customer_get_my_jobs');
  const mappedError = errorFrom(error, 'Could not load your consignments.');
  if (mappedError) throw mappedError;
  return ((data ?? []) as DashboardJobRow[]).map(mapRow);
}

export interface CustomerBookingInput {
  customerName: string;
  importerName?: string;
  iecCode: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  addressLine: string;
  city: string;
  boeNumber: string;
  boeDate: string;
  cargoDesc: string;
  packages: number;
  declaredWeightKg: number;
  inwardEta?: string;
  bondNumber?: string;
  bondDate?: string;
  portCode?: string;
  originType?: 'customs_station' | 'another_warehouse';
  originLocation?: string;
  customsBroker?: string;
  customsAuthRef?: string;
  vehicleNumber?: string;
  driverName?: string;
  driverPhone?: string;
  otlNumber?: string;
  specialInstructions?: string;
  boeFile?: File;
  supportingPdfFile?: File;
  packageBreakdown?: {
    boxesCount: number;
    piecesCount: number;
    sacksCount: number;
    dimensions: PackageDimensionInput[];
  };
}

export async function submitCustomerBooking(
  input: CustomerBookingInput
): Promise<string> {
  const baseParams = {
    p_customer_name: input.customerName.trim(),
    p_iec_code: input.iecCode.trim().toUpperCase(),
    p_contact_person: input.contactPerson.trim(),
    p_contact_email: input.contactEmail.trim(),
    p_contact_phone: input.contactPhone.trim(),
    p_address_line: input.addressLine.trim(),
    p_city: input.city.trim(),
    p_boe_number: input.boeNumber.trim(),
    p_boe_date: input.boeDate,
    p_cargo_description: input.cargoDesc.trim(),
    p_package_count: Number(input.packages),
    p_declared_weight: Number(input.declaredWeightKg),
    p_inward_eta: input.inwardEta || null,
    p_bond_number: input.bondNumber?.trim() || null,
    p_port_code: input.portCode?.trim().toUpperCase() || null,
  };
  let { data, error } = await supabase.rpc('customer_create_booking', {
    ...baseParams,
    p_importer_name: input.importerName?.trim() || null,
  });
  if (error?.code === 'PGRST202') {
    ({ data, error } = await supabase.rpc('customer_create_booking', baseParams));
  }
  const mappedError = errorFrom(error, 'Could not submit storage booking.');
  if (mappedError) throw mappedError;
  const jobId = data as string;
  const hasSopExtras = Boolean(
    input.bondDate ||
      input.originType ||
      input.originLocation?.trim() ||
      input.customsBroker?.trim() ||
      input.customsAuthRef?.trim() ||
      input.vehicleNumber?.trim() ||
      input.driverName?.trim() ||
      input.otlNumber?.trim() ||
      input.specialInstructions?.trim()
  );
  if (hasSopExtras) {
    await supabase
      .rpc('customer_save_boe_sop_details', {
        p_job_id: jobId,
        p_bond_date: input.bondDate || null,
        p_origin_type: input.originType || 'customs_station',
        p_origin_location: input.originLocation?.trim() || null,
        p_customs_broker: input.customsBroker?.trim() || null,
        p_customs_auth_ref: input.customsAuthRef?.trim() || null,
        p_vehicle_number: input.vehicleNumber?.trim().toUpperCase() || null,
        p_driver_name: input.driverName?.trim() || null,
        p_otl_number: input.otlNumber?.trim().toUpperCase() || null,
        p_special_instructions: input.specialInstructions?.trim() || null,
      })
      .then(() => undefined, () => undefined);
  }
  if (input.packageBreakdown) {
    await supabase
      .rpc('customer_save_package_breakdown', {
        p_job_id: jobId,
        p_breakdown: input.packageBreakdown,
      })
      .then(() => undefined, () => undefined);
  }
  if (input.boeFile) {
    const uploaded = await uploadCbwDocument(input.boeFile, `jobs/${jobId}`, 'boe');
    await recordJobDocument({
      jobId,
      operationType: 'intake',
      docCategory: 'boe_pdf',
      filePath: uploaded.path,
      fileName: uploaded.fileName,
      notes: 'Into-Bond BOE uploaded during customer storage booking.',
    });
  }
  if (input.supportingPdfFile) {
    const uploadedSupport = await uploadCbwDocument(
      input.supportingPdfFile,
      `jobs/${jobId}`,
      'supporting-pdf'
    );
    await recordJobDocument({
      jobId,
      operationType: 'intake',
      docCategory: 'other',
      filePath: uploadedSupport.path,
      fileName: uploadedSupport.fileName,
      notes: 'Supporting PDF uploaded during customer storage booking.',
    });
  }
  if (input.vehicleNumber?.trim() || input.driverName?.trim() || input.driverPhone?.trim()) {
    await supabase
      .from('jobs')
      .update({
        customer_vehicle_number: input.vehicleNumber?.trim().toUpperCase() || null,
        customer_driver_name: input.driverName?.trim() || null,
        customer_driver_phone: input.driverPhone?.trim() || null,
      })
      .eq('id', jobId)
      .then(() => undefined, () => undefined);
  }
  return jobId;
}

export async function submitCustomerEta(
  jobId: string,
  etaIso: string,
  notes?: string
): Promise<void> {
  const { error } = await supabase.rpc('customer_set_eta', {
    p_job_id: jobId,
    p_eta: etaIso,
    p_notes: notes?.trim() || null,
  });
  const mappedError = errorFrom(error, 'Could not update ETA.');
  if (mappedError) throw mappedError;
}

export interface CustomerRemovalInput {
  jobId: string;
  removalType: RemovalType;
  requestedPackageCount: number;
  requestedWeightKg: number;
  requestedEtd?: string;
  destinationDetails?: string;
  notes?: string;
}

export async function submitCustomerRemoval(
  input: CustomerRemovalInput
): Promise<string> {
  const { data, error } = await supabase.rpc('customer_request_removal', {
    p_job_id: input.jobId,
    p_removal_type: input.removalType,
    p_requested_package_count: Number(input.requestedPackageCount),
    p_requested_weight: Number(input.requestedWeightKg),
    p_requested_etd: input.requestedEtd || null,
    p_destination_details: input.destinationDetails?.trim() || null,
    p_notes: input.notes?.trim() || null,
  });
  const mappedError = errorFrom(error, 'Could not submit removal request.');
  if (mappedError) throw mappedError;
  return data as string;
}

export interface CustomerHandlingInput {
  jobId: string;
  activityType:
    | 'sec_64'
    | 'govt_sampling'
    | 'sec_61_extension'
    | 'bank_guarantee'
    | 'sec_68_relinquishment';
  activityDate: string;
  description: string;
  purpose?: string;
  requestedExtensionDate?: string;
  relinquishQty?: number;
  bgAmount?: number;
  bgExpiry?: string;
}

export async function submitCustomerHandling(
  input: CustomerHandlingInput
): Promise<string> {
  const { data, error } = await supabase.rpc('customer_request_handling', {
    p_job_id: input.jobId,
    p_activity_type: input.activityType,
    p_activity_date: input.activityDate,
    p_description: input.description.trim(),
    p_purpose: input.purpose?.trim() || null,
    p_requested_extension_date: input.requestedExtensionDate || null,
    p_relinquish_qty: input.relinquishQty ?? null,
    p_bg_amount: input.bgAmount ?? null,
    p_bg_expiry: input.bgExpiry || null,
  });
  const mappedError = errorFrom(error, 'Could not submit handling request.');
  if (mappedError) throw mappedError;
  return data as string;
}

// ---------------------------------------------------------------------------
// CRD Workflow: Job Documents, Expenses, Assignment & Accounts Verification
// ---------------------------------------------------------------------------

export type JobDocCategory =
  | 'boe_pdf'
  | 'space_survey'
  | 'receipt'
  | 'label'
  | 'union_bill'
  | 'cargo_photo_front'
  | 'cargo_photo_rear'
  | 'cargo_photo_left'
  | 'cargo_photo_right'
  | 'cargo_photo_extra'
  | 'seal_photo'
  | 'vehicle_photo'
  | 'seal_exception'
  | 'other';

export interface JobDocumentRecord {
  id: string;
  jobId: string;
  operationType: 'intake' | 'unloading' | 'loading' | 'handling' | 'accounts';
  docCategory: JobDocCategory;
  filePath: string;
  fileName: string;
  notes?: string;
  createdAt: string;
}

export async function fetchJobDocuments(jobId: string): Promise<JobDocumentRecord[]> {
  const { data, error } = await supabase
    .from('job_documents')
    .select('*')
    .eq('job_id', jobId)
    .order('created_at', { ascending: false });

  if (error) {
    if (error.code === 'PGRST205' || error.message.includes('does not exist')) return [];
    throw errorFrom(error, 'Could not load job documents.')!;
  }

  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    jobId: String(r.job_id),
    operationType: r.operation_type as JobDocumentRecord['operationType'],
    docCategory: r.doc_category as JobDocCategory,
    filePath: String(r.file_path),
    fileName: String(r.file_name),
    notes: (r.notes as string) || undefined,
    createdAt: String(r.created_at),
  }));
}

export async function recordJobDocument(input: {
  jobId: string;
  operationType: JobDocumentRecord['operationType'];
  docCategory: JobDocCategory;
  filePath: string;
  fileName: string;
  notes?: string;
}): Promise<string> {
  const { data, error } = await supabase
    .from('job_documents')
    .insert({
      job_id: input.jobId,
      operation_type: input.operationType,
      doc_category: input.docCategory,
      file_path: input.filePath,
      file_name: input.fileName,
      notes: input.notes?.trim() || null,
    })
    .select('id')
    .single();

  const mappedError = errorFrom(error, 'Could not save document record.');
  if (mappedError) throw mappedError;
  return String((data as Record<string, unknown>).id);
}

export interface OrderExpenseRecord {
  id: string;
  jobId: string;
  operationType: 'unloading' | 'loading' | 'storage' | 'other';
  category: 'unloading_charges' | 'loading_charges' | 'union_labour' | 'other_charges';
  description: string;
  amount: number;
  documentId?: string;
  createdAt: string;
}

export async function fetchOrderExpenses(jobId: string): Promise<OrderExpenseRecord[]> {
  const { data, error } = await supabase
    .from('order_expenses')
    .select('*')
    .eq('job_id', jobId)
    .order('created_at', { ascending: true });

  if (error) {
    if (error.code === 'PGRST205' || error.message.includes('does not exist')) return [];
    throw errorFrom(error, 'Could not load order expenses.')!;
  }

  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    jobId: String(r.job_id),
    operationType: r.operation_type as OrderExpenseRecord['operationType'],
    category: r.category as OrderExpenseRecord['category'],
    description: String(r.description),
    amount: Number(r.amount),
    documentId: (r.document_id as string) || undefined,
    createdAt: String(r.created_at),
  }));
}

export async function addOrderExpense(input: {
  jobId: string;
  operationType: OrderExpenseRecord['operationType'];
  category: OrderExpenseRecord['category'];
  description: string;
  amount: number;
  documentId?: string;
}): Promise<string> {
  const { data, error } = await supabase
    .from('order_expenses')
    .insert({
      job_id: input.jobId,
      operation_type: input.operationType,
      category: input.category,
      description: input.description.trim(),
      amount: Number(input.amount),
      document_id: input.documentId || null,
    })
    .select('id')
    .single();

  const mappedError = errorFrom(error, 'Could not record order expense.');
  if (mappedError) throw mappedError;
  return String((data as Record<string, unknown>).id);
}

export async function deleteOrderExpense(expenseId: string): Promise<void> {
  const { error } = await supabase.from('order_expenses').delete().eq('id', expenseId);
  const mappedError = errorFrom(error, 'Could not remove expense.');
  if (mappedError) throw mappedError;
}

export async function assignJobOperator(
  jobId: string,
  operatorId?: string | null
): Promise<string> {
  const { data, error } = await supabase.rpc('assign_job_operator', {
    p_job_id: jobId,
    p_operator_id: operatorId || null,
  });
  const mappedError = errorFrom(error, 'Could not assign order.');
  if (mappedError) throw mappedError;
  return String(data);
}

export async function verifyOrderExpenses(
  jobId: string,
  status: 'pending' | 'verified' | 'discrepancy',
  notes?: string
): Promise<void> {
  const { error } = await supabase.rpc('verify_order_expenses', {
    p_job_id: jobId,
    p_status: status,
    p_notes: notes?.trim() || null,
  });
  const mappedError = errorFrom(error, 'Could not update Accounts verification.');
  if (mappedError) throw mappedError;
}

export interface CustomerProfileData {
  fullName: string;
  email: string;
  contactEmail: string;
  phone: string;
  companyName: string;
  iecCode: string;
}

export async function fetchCustomerProfile(): Promise<CustomerProfileData | null> {
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  if (!userId) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('full_name, email, contact_email, phone, company_name, iec_code')
    .eq('id', userId)
    .maybeSingle<Record<string, unknown>>();

  if (error || !data) return null;
  return {
    fullName: String(data.full_name || ''),
    email: String(data.email || ''),
    contactEmail: String(data.contact_email || data.email || ''),
    phone: String(data.phone || ''),
    companyName: String(data.company_name || ''),
    iecCode: String(data.iec_code || ''),
  };
}

export async function updateCustomerProfile(input: {
  fullName: string;
  phone: string;
  contactEmail: string;
  companyName?: string;
  iecCode?: string;
}): Promise<void> {
  const { error } = await supabase.rpc('update_my_customer_profile', {
    p_full_name: input.fullName.trim(),
    p_phone: input.phone.trim(),
    p_contact_email: input.contactEmail.trim(),
    p_company_name: input.companyName?.trim() || null,
    p_iec_code: input.iecCode?.trim().toUpperCase() || null,
  });
  const mappedError = errorFrom(error, 'Could not save profile.');
  if (mappedError) throw mappedError;
}

export async function deleteStaffAccount(userId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_delete_user_account', {
    p_user_id: userId,
  });
  const mappedError = errorFrom(error, 'Could not delete user account.');
  if (mappedError) throw mappedError;
}

export interface CustomerDirectoryItem {
  id: string;
  companyName: string;
  iecCode: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  addressLine: string;
  city: string;
  isVerified: boolean;
  createdAt: string;
}

export async function fetchCustomersDirectory(): Promise<CustomerDirectoryItem[]> {
  const { data, error } = await supabase
    .from('customers')
    .select(
      'id, company_name, iec_code, contact_person, contact_email, contact_phone, address_line, city, is_verified, created_at'
    )
    .order('company_name', { ascending: true });

  const mappedError = errorFrom(error, 'Could not load customers.');
  if (mappedError) throw mappedError;

  return ((data || []) as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    companyName: String(row.company_name || ''),
    iecCode: String(row.iec_code || ''),
    contactPerson: String(row.contact_person || ''),
    contactEmail: String(row.contact_email || ''),
    contactPhone: String(row.contact_phone || ''),
    addressLine: String(row.address_line || ''),
    city: String(row.city || ''),
    isVerified: Boolean(row.is_verified),
    createdAt: String(row.created_at || ''),
  }));
}

export type RevertableStep =
  | 'outpass'
  | 'ndc'
  | 'delivery_weigh'
  | 'removal'
  | 'gra'
  | 'bin'
  | 'inward_weigh'
  | 'gate_in'
  | 'eta'
  | 'space_cert';

export async function revertJobStep(input: {
  jobId: string;
  targetStep: RevertableStep;
  reason: string;
}): Promise<void> {
  const { error } = await supabase.rpc('revert_job_step', {
    p_job_id: input.jobId,
    p_target_step: input.targetStep,
    p_reason: input.reason.trim(),
  });
  const mappedError = errorFrom(error, 'Could not revert workflow step.');
  if (mappedError) {
    if (mappedError.message.includes('revert_job_step')) {
      throw new Error(
        'Step revert function is not installed yet. Run supabase_admin_on_behalf_and_revert.sql in the Supabase SQL Editor.'
      );
    }
    throw mappedError;
  }
}
