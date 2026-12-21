import { supabase } from './supabase';
import {
  enqueueOfflineMutation,
  registerOfflineSyncHandler,
} from './offlineSync';
import type { DashboardJob } from './jobsApi';
import type { PackageDimensionInput } from './referenceSystem';

export interface PackageBarcodeRecord {
  id: string;
  jobId: string;
  masterRef: string;
  packageIndex: number;
  barcode: string;
  packageType: string;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  weightKg?: number;
  binLocation?: string;
  status: string;
  scannedAt?: string;
}

export interface VisitorLogRecord {
  id: string;
  passNumber: string;
  visitorName: string;
  visitorPhone?: string;
  companyName?: string;
  idProofNumber?: string;
  purpose: string;
  vehicleNumber?: string;
  status: string;
  checkedInAt?: string;
  checkedOutAt?: string;
  createdAt: string;
}

export interface JobMessageRecord {
  id: string;
  jobId: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  message: string;
  createdAt: string;
}

export interface AssignedContactInfo {
  roleLabel: string;
  name: string;
  phone: string;
  email: string;
}

export interface ExpiryAlertItem {
  jobId: string;
  jobNumber: string;
  boeNumber: string;
  customerName: string;
  daysLeft: number;
  expiryDate: string;
}

registerOfflineSyncHandler(async (item) => {
  if (!item.rpcName) return;
  const { error } = await supabase.rpc(item.rpcName, item.payload);
  if (error) throw new Error(error.message);
});

async function callRpcWithOfflineFallback(
  label: string,
  rpcName: string,
  payload: Record<string, unknown>
): Promise<{ queued: boolean; data?: unknown }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    enqueueOfflineMutation(label, payload, rpcName);
    return { queued: true };
  }
  const { data, error } = await supabase.rpc(rpcName, payload);
  if (error) {
    if (error.message.toLowerCase().includes('fetch') || error.message.toLowerCase().includes('network')) {
      enqueueOfflineMutation(label, payload, rpcName);
      return { queued: true };
    }
    throw new Error(error.message);
  }
  return { queued: false, data };
}

export async function fetchMyCustomerCode(): Promise<string> {
  const { data: userRes } = await supabase.auth.getUser();
  const uid = userRes.user?.id;
  if (!uid) return '0000';
  const { data } = await supabase
    .from('profiles')
    .select('customer_code')
    .eq('id', uid)
    .maybeSingle();
  return (data as { customer_code?: string | null } | null)?.customer_code || '0000';
}

export async function fetchAssignedTeamContacts(
  assignedOpsId?: string
): Promise<{ ops: AssignedContactInfo; admin: AssignedContactInfo }> {
  const fallbackOps: AssignedContactInfo = {
    roleLabel: 'Operations Team',
    name: 'Arhaan (Ops Desk)',
    phone: '+91 471 319 1914',
    email: 'arhaan@logistics.com',
  };
  const fallbackAdmin: AssignedContactInfo = {
    roleLabel: 'Admin Team',
    name: 'Pooja (Admin & Customer Desk)',
    phone: '+91 471 319 1914',
    email: 'pooja@logistics.com',
  };

  try {
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, email, phone, phone_number, role')
      .in('role', ['warehouse_manager', 'admin_compliance'])
      .eq('is_active', true);

    const rows = (data ?? []) as Array<{
      id: string;
      full_name: string;
      email: string;
      phone?: string | null;
      phone_number?: string | null;
      role: string;
    }>;

    const opsRow =
      (assignedOpsId ? rows.find((r) => r.id === assignedOpsId) : undefined) ||
      rows.find((r) => r.role === 'warehouse_manager');
    const adminRow = rows.find((r) => r.role === 'admin_compliance');

    return {
      ops: opsRow
        ? {
            roleLabel: 'Operations Team',
            name: opsRow.full_name,
            phone: opsRow.phone || opsRow.phone_number || '+91 471 319 1914',
            email: opsRow.email,
          }
        : fallbackOps,
      admin: adminRow
        ? {
            roleLabel: 'Admin Team',
            name: adminRow.full_name,
            phone: adminRow.phone || adminRow.phone_number || '+91 471 319 1914',
            email: adminRow.email,
          }
        : fallbackAdmin,
    };
  } catch {
    return { ops: fallbackOps, admin: fallbackAdmin };
  }
}

export async function approveAndGenerateSpaceCertificateV2(
  jobId: string,
  allocatedSqm: number = 40
): Promise<{ queued: boolean; ref?: string }> {
  const res = await callRpcWithOfflineFallback(
    'Approve & Generate Space Certificate',
    'approve_and_generate_space_certificate',
    { p_job_id: jobId, p_allocated_sqm: allocatedSqm }
  );
  return { queued: res.queued, ref: res.data ? String(res.data) : undefined };
}

export interface JobV2Details {
  importPortCode?: string;
  boeSummary?: string;
  customerVehicleNumber?: string;
  customerDriverName?: string;
  customerDriverPhone?: string;
  opsVehicleVerified?: boolean;
  vehicleDiscrepancyNotes?: string;
  boxesCount?: number;
  piecesCount?: number;
  sacksCount?: number;
  packageDimensions?: PackageDimensionInput[];
  vasApplicable?: boolean;
  vasAccounted?: boolean;
  unionLabourCharge?: number;
  expiryDate?: string;
}

export interface RemovalV2Details {
  outpassBarcode?: string;
  opsPaymentCompleted?: boolean;
  opsPaymentRef?: string;
  opsPaymentAmount?: number;
}

export async function fetchRemovalV2Details(
  removalId: string
): Promise<RemovalV2Details | null> {
  const { data, error } = await supabase
    .from('removals')
    .select('outpass_barcode, ops_payment_completed, ops_payment_ref, ops_payment_amount')
    .eq('id', removalId)
    .maybeSingle();
  if (error || !data) return null;
  const r = data as Record<string, unknown>;
  return {
    outpassBarcode: r.outpass_barcode ? String(r.outpass_barcode) : undefined,
    opsPaymentCompleted: Boolean(r.ops_payment_completed),
    opsPaymentRef: r.ops_payment_ref ? String(r.ops_payment_ref) : undefined,
    opsPaymentAmount: r.ops_payment_amount != null ? Number(r.ops_payment_amount) : undefined,
  };
}

export async function fetchJobV2Details(jobId: string): Promise<JobV2Details | null> {
  const { data, error } = await supabase
    .from('jobs')
    .select(
      'import_port_code, boe_summary, customer_vehicle_number, customer_driver_name, customer_driver_phone, ops_vehicle_verified, vehicle_discrepancy_notes, boxes_count, pieces_count, sacks_count, package_dimensions, vas_applicable, vas_accounted, union_labour_charge, expiry_date'
    )
    .eq('id', jobId)
    .maybeSingle();
  if (error || !data) return null;
  const r = data as Record<string, unknown>;
  return {
    importPortCode: r.import_port_code ? String(r.import_port_code) : undefined,
    boeSummary: r.boe_summary ? String(r.boe_summary) : undefined,
    customerVehicleNumber: r.customer_vehicle_number ? String(r.customer_vehicle_number) : undefined,
    customerDriverName: r.customer_driver_name ? String(r.customer_driver_name) : undefined,
    customerDriverPhone: r.customer_driver_phone ? String(r.customer_driver_phone) : undefined,
    opsVehicleVerified: Boolean(r.ops_vehicle_verified),
    vehicleDiscrepancyNotes: r.vehicle_discrepancy_notes ? String(r.vehicle_discrepancy_notes) : undefined,
    boxesCount: r.boxes_count != null ? Number(r.boxes_count) : undefined,
    piecesCount: r.pieces_count != null ? Number(r.pieces_count) : undefined,
    sacksCount: r.sacks_count != null ? Number(r.sacks_count) : undefined,
    packageDimensions: Array.isArray(r.package_dimensions)
      ? (r.package_dimensions as PackageDimensionInput[])
      : undefined,
    vasApplicable: Boolean(r.vas_applicable),
    vasAccounted: r.vas_accounted !== false,
    unionLabourCharge: r.union_labour_charge != null ? Number(r.union_labour_charge) : undefined,
    expiryDate: r.expiry_date ? String(r.expiry_date) : undefined,
  };
}

export async function opsRecordPackageDetailsV2(input: {
  jobId: string;
  boxesCount: number;
  piecesCount: number;
  sacksCount: number;
  dimensions: PackageDimensionInput[];
  vehicleNumber?: string;
  vehicleVerified: boolean;
  vehicleDiscrepancy?: string;
  unionLabourCharge: number;
  vasApplicable: boolean;
  vasAccounted: boolean;
  binLocation: string;
  importPortCode?: string;
}): Promise<{ queued: boolean }> {
  const basePayload = {
    p_job_id: input.jobId,
    p_boxes_count: input.boxesCount,
    p_pieces_count: input.piecesCount,
    p_sacks_count: input.sacksCount,
    p_dimensions: input.dimensions,
    p_vehicle_number: input.vehicleNumber || null,
    p_vehicle_verified: input.vehicleVerified,
    p_vehicle_discrepancy: input.vehicleDiscrepancy || null,
    p_union_labour_charge: input.unionLabourCharge,
    p_vas_applicable: input.vasApplicable,
    p_vas_accounted: input.vasAccounted,
    p_bin_location: input.binLocation,
  };
  try {
    const res = await callRpcWithOfflineFallback(
      'Record Package Dimensions & Barcodes',
      'ops_record_package_details',
      {
        ...basePayload,
        p_import_port_code: input.importPortCode?.trim().toUpperCase() || null,
      }
    );
    return { queued: res.queued };
  } catch (err) {
    // Graceful fallback if DB hasn't been re-run with p_import_port_code yet
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('p_import_port_code') || msg.includes('PGRST202')) {
      const res = await callRpcWithOfflineFallback(
        'Record Package Dimensions & Barcodes',
        'ops_record_package_details',
        basePayload
      );
      return { queued: res.queued };
    }
    throw err;
  }
}

export async function fetchPackageBarcodes(jobId: string): Promise<PackageBarcodeRecord[]> {
  const { data, error } = await supabase
    .from('package_barcodes')
    .select('*')
    .eq('job_id', jobId)
    .order('package_index', { ascending: true });
  if (error) return [];
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    jobId: String(r.job_id),
    masterRef: String(r.master_ref),
    packageIndex: Number(r.package_index),
    barcode: String(r.barcode),
    packageType: String(r.package_type || 'box'),
    lengthCm: r.length_cm != null ? Number(r.length_cm) : undefined,
    widthCm: r.width_cm != null ? Number(r.width_cm) : undefined,
    heightCm: r.height_cm != null ? Number(r.height_cm) : undefined,
    weightKg: r.weight_kg != null ? Number(r.weight_kg) : undefined,
    binLocation: r.bin_location ? String(r.bin_location) : undefined,
    status: String(r.status || 'in_stock'),
    scannedAt: r.scanned_at ? String(r.scanned_at) : undefined,
  }));
}

export interface OutpassLookupRecord {
  removalId: string;
  removalNumber: string;
  outpassNumber: string;
  outpassBarcode?: string;
  status: string;
}

export async function lookupOutpassDetails(
  barcode: string
): Promise<OutpassLookupRecord | null> {
  const clean = barcode.trim().toUpperCase();
  if (!clean) return null;
  const { data, error } = await supabase
    .from('removals')
    .select('id, removal_number, outpass_number, outpass_barcode, status')
    .or(
      `outpass_barcode.ilike.${clean},outpass_number.ilike.${clean},removal_number.ilike.${clean}`
    )
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  const r = data as Record<string, unknown>;
  if (!r.outpass_number) return null;
  return {
    removalId: String(r.id),
    removalNumber: String(r.removal_number),
    outpassNumber: String(r.outpass_number),
    outpassBarcode: r.outpass_barcode ? String(r.outpass_barcode) : undefined,
    status: String(r.status),
  };
}

export async function lookupBarcodeDetails(barcode: string): Promise<PackageBarcodeRecord | null> {
  const { data, error } = await supabase
    .from('package_barcodes')
    .select('*')
    .eq('barcode', barcode.trim())
    .maybeSingle();
  if (error || !data) return null;
  const r = data as Record<string, unknown>;
  return {
    id: String(r.id),
    jobId: String(r.job_id),
    masterRef: String(r.master_ref),
    packageIndex: Number(r.package_index),
    barcode: String(r.barcode),
    packageType: String(r.package_type || 'box'),
    lengthCm: r.length_cm != null ? Number(r.length_cm) : undefined,
    widthCm: r.width_cm != null ? Number(r.width_cm) : undefined,
    heightCm: r.height_cm != null ? Number(r.height_cm) : undefined,
    weightKg: r.weight_kg != null ? Number(r.weight_kg) : undefined,
    binLocation: r.bin_location ? String(r.bin_location) : undefined,
    status: String(r.status || 'in_stock'),
    scannedAt: r.scanned_at ? String(r.scanned_at) : undefined,
  };
}

export async function updateJobVasV2(
  jobId: string,
  vasApplicable: boolean,
  vasAccounted: boolean
): Promise<{ queued: boolean }> {
  const res = await callRpcWithOfflineFallback(
    'Update Value Added Services',
    'update_job_vas',
    {
      p_job_id: jobId,
      p_vas_applicable: vasApplicable,
      p_vas_accounted: vasAccounted,
    }
  );
  return { queued: res.queued };
}

export async function opsMarkPaymentCompletedV2(
  removalId: string,
  paymentRef: string,
  amount: number,
  tariffBreakdown: Record<string, unknown>
): Promise<{ queued: boolean }> {
  const res = await callRpcWithOfflineFallback(
    'Mark Payment Completed',
    'ops_mark_payment_completed',
    {
      p_removal_id: removalId,
      p_payment_ref: paymentRef,
      p_amount: amount,
      p_tariff_breakdown: tariffBreakdown,
    }
  );
  return { queued: res.queued };
}

export async function scanOutpassBarcodeExitV2(
  barcode: string,
  vehicleNumber?: string
): Promise<Record<string, unknown>> {
  const { data, error } = await supabase.rpc('scan_outpass_barcode_exit', {
    p_barcode: barcode.trim(),
    p_vehicle_number: vehicleNumber?.trim() || null,
  });
  if (error) throw new Error(error.message);
  return (data ?? {}) as Record<string, unknown>;
}

export async function fetchVisitorLogs(): Promise<VisitorLogRecord[]> {
  const { data, error } = await supabase
    .from('visitor_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) return [];
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    passNumber: String(r.pass_number),
    visitorName: String(r.visitor_name),
    visitorPhone: r.visitor_phone ? String(r.visitor_phone) : undefined,
    companyName: r.company_name ? String(r.company_name) : undefined,
    idProofNumber: r.id_proof_number ? String(r.id_proof_number) : undefined,
    purpose: String(r.purpose),
    vehicleNumber: r.vehicle_number ? String(r.vehicle_number) : undefined,
    status: String(r.status),
    checkedInAt: r.checked_in_at ? String(r.checked_in_at) : undefined,
    checkedOutAt: r.checked_out_at ? String(r.checked_out_at) : undefined,
    createdAt: String(r.created_at),
  }));
}

export async function runVisitorActionV2(input: {
  action: 'issue_pass' | 'check_in' | 'check_out';
  visitorId?: string;
  visitorName?: string;
  visitorPhone?: string;
  companyName?: string;
  idProof?: string;
  purpose?: string;
  vehicleNumber?: string;
}): Promise<{ queued: boolean }> {
  const res = await callRpcWithOfflineFallback(
    `Visitor ${input.action}`,
    'security_visitor_action',
    {
      p_action: input.action,
      p_visitor_id: input.visitorId || null,
      p_visitor_name: input.visitorName || null,
      p_visitor_phone: input.visitorPhone || null,
      p_company_name: input.companyName || null,
      p_id_proof: input.idProof || null,
      p_purpose: input.purpose || null,
      p_vehicle_number: input.vehicleNumber || null,
    }
  );
  return { queued: res.queued };
}

export async function fetchJobMessages(jobId: string): Promise<JobMessageRecord[]> {
  const { data, error } = await supabase
    .from('job_messages')
    .select('*')
    .eq('job_id', jobId)
    .order('created_at', { ascending: true });
  if (error) return [];
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: String(r.id),
    jobId: String(r.job_id),
    senderId: String(r.sender_id),
    senderName: String(r.sender_name),
    senderRole: String(r.sender_role),
    message: String(r.message),
    createdAt: String(r.created_at),
  }));
}

export async function sendJobMessage(input: {
  jobId: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  message: string;
}): Promise<void> {
  const { error } = await supabase.from('job_messages').insert({
    job_id: input.jobId,
    sender_id: input.senderId,
    sender_name: input.senderName,
    sender_role: input.senderRole,
    message: input.message.trim(),
  });
  if (error) throw new Error(error.message);
}

export function computeExpiringAlerts(jobs: DashboardJob[]): ExpiryAlertItem[] {
  const now = Date.now();
  const alerts: ExpiryAlertItem[] = [];
  for (const job of jobs) {
    if (job.status === 'Gate Out Closed') continue;
    let expiryMs = NaN;
    if (job.expiryDate) {
      expiryMs = new Date(job.expiryDate).getTime();
    } else if (job.boeDate) {
      const boeMs = new Date(job.boeDate).getTime();
      if (!Number.isNaN(boeMs)) {
        // Standard 1-year initial warehousing period from BOE date (365 days)
        expiryMs = boeMs + 365 * 24 * 60 * 60 * 1000;
      }
    }
    if (Number.isNaN(expiryMs)) continue;
    const daysLeft = Math.ceil((expiryMs - now) / (24 * 60 * 60 * 1000));
    if (daysLeft <= 45) {
      alerts.push({
        jobId: job.id,
        jobNumber: job.jobNumber,
        boeNumber: job.boeNumber,
        customerName: job.customerName,
        daysLeft,
        expiryDate: new Date(expiryMs).toISOString().slice(0, 10),
      });
    }
  }
  return alerts.sort((a, b) => a.daysLeft - b.daysLeft);
}

