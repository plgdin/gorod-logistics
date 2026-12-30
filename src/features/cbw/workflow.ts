import type { UserRole } from '../../features/auth/AuthContext';
import type { DashboardJob, RevertableStep } from '../../lib/jobsApi';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatKg,
  formatSignedKg,
} from '../../lib/format';

export type JobActionKind =
  | 'space_cert'
  | 'eta'
  | 'gate_in'
  | 'weighment'
  | 'reweigh'
  | 'assign_bin'
  | 'issue_gra'
  | 'handling'
  | 'outward_weigh'
  | 'customs_notice'
  | 'resolve_hold'
  | 'removal'
  | 'ndc'
  | 'outpass'
  | 'gate_out';

export interface RoleAction {
  kind: JobActionKind;
  label: string;
  primary: boolean;
  sopRef: string;
}

export interface JobWorkflowSummary {
  stage: number; // 1..6 (7 = Gate Out Closed / Completed)
  stageLabel: string;
  sopRef: string;
  nextStepSummary: string;
  waitingOnRole: string;
  isHold: boolean;
  isCompleted: boolean;
  needsMyAction: boolean;
  availableActions: RoleAction[];
}

export interface RolePermissions {
  canRegister: boolean;
  canApproveSpaceCert: boolean;
  canLogGateIn: boolean;
  canWeigh: boolean;
  canAssignBin: boolean;
  canIssueGra: boolean;
  canLogHandling: boolean;
  canNotify: boolean;
  canResolve: boolean;
  canRequestRemoval: boolean;
  canIssueNdc: boolean;
  canIssueOutpass: boolean;
  canGateOut: boolean;
  canConfigureThreshold: boolean;
  canActOnBehalf: boolean;
  canRevertSteps: boolean;
}

/**
 * TBD 1 (Confirmed): Admin team is allowed to add/record Value Added Services (VAS) directly.
 */
export const ALLOW_ADMIN_VAS = true;

export function getRolePermissions(role: UserRole | null): RolePermissions {
  return {
    canRegister: role === 'warehouse_keeper' || role === 'admin_compliance',
    canApproveSpaceCert: role === 'warehouse_keeper' || role === 'admin_compliance',
    canLogGateIn: role === 'security_team' || role === 'warehouse_keeper',
    canWeigh:
      role === 'warehouse_manager' ||
      role === 'admin_compliance' ||
      role === 'warehouse_keeper',
    canAssignBin:
      role === 'warehouse_manager' ||
      role === 'admin_compliance' ||
      role === 'warehouse_keeper',
    canIssueGra:
      role === 'warehouse_manager' ||
      role === 'admin_compliance' ||
      role === 'warehouse_keeper',
    canLogHandling:
      role === 'warehouse_manager' ||
      role === 'admin_compliance' ||
      role === 'warehouse_keeper',
    canNotify: false, // Customs Bond Officer email workflow removed
    canResolve: role === 'warehouse_keeper' || role === 'customs_bond_officer',
    canRequestRemoval: role === 'warehouse_keeper',
    canIssueNdc: role === 'accounts_team' || role === 'warehouse_keeper',
    canIssueOutpass: role === 'warehouse_keeper',
    canGateOut: role === 'security_team' || role === 'warehouse_keeper',
    canConfigureThreshold: role === 'warehouse_keeper',
    canActOnBehalf: role === 'admin_compliance' || role === 'warehouse_keeper',
    canRevertSteps: role === 'admin_compliance' || role === 'warehouse_keeper',
  };
}

export interface RevertStepOption {
  step: RevertableStep;
  label: string;
  description: string;
  blockedBy?: string;
}

/**
 * Returns currently-completed workflow steps on a consignment that Admin or
 * Warehouse Keeper can roll back (in reverse dependency order).
 */
export function getRevertableSteps(job: DashboardJob): RevertStepOption[] {
  const isClosed =
    job.removalStatus === 'gate_exited' || job.removalStatus === 'removal_closed';
  if (isClosed) return [];

  const options: RevertStepOption[] = [];

  if (job.outpassNumber) {
    options.push({
      step: 'outpass',
      label: `Outpass Gate Pass (${job.outpassNumber})`,
      description: 'Clears the issued Outpass and returns the removal to NDC Cleared.',
    });
  }
  if (job.ndcNumber) {
    options.push({
      step: 'ndc',
      label: `Accounts NDC (${job.ndcNumber})`,
      description: 'Clears invoice/payment clearance and NDC number.',
      blockedBy: job.outpassNumber ? 'Revert Outpass first.' : undefined,
    });
  }
  if (job.deliveryZoneVerifiedAt) {
    options.push({
      step: 'delivery_weigh',
      label: 'Delivery-Zone Weighment',
      description: 'Clears picked count and delivery-zone verification so Ops can re-weigh.',
      blockedBy: job.outpassNumber ? 'Revert Outpass first.' : undefined,
    });
  }
  if (job.removalId) {
    const blockedBy = job.outpassNumber
      ? 'Revert Outpass first.'
      : job.ndcNumber
        ? 'Revert NDC first.'
        : undefined;
    options.push({
      step: 'removal',
      label: `Removal Request (${job.removalNumber || 'Active'})`,
      description: 'Removes the active un-exited removal request and returns cargo to storage.',
      blockedBy,
    });
  }
  if (job.graId) {
    options.push({
      step: 'gra',
      label: `GRA (${job.graNumber || 'Issued'})`,
      description: 'Clears the Goods Received Acknowledgement so it can be re-issued.',
      blockedBy: job.removalId ? 'Revert active Removal Request first.' : undefined,
    });
  }
  if (job.assignedBin) {
    const blockedBy = job.removalId
      ? 'Revert active Removal Request first.'
      : job.graId
        ? 'Revert GRA first.'
        : undefined;
    options.push({
      step: 'bin',
      label: `Storage Bin (${job.assignedBin})`,
      description: 'Clears bin/barcode assignment so Ops can assign a different bay.',
      blockedBy,
    });
  }
  if (job.actualWeightKg != null) {
    const blockedBy = job.removalId
      ? 'Revert active Removal Request first.'
      : job.graId
        ? 'Revert GRA first.'
        : job.assignedBin
          ? 'Revert Storage Bin first.'
          : undefined;
    options.push({
      step: 'inward_weigh',
      label: 'Inward Weighment',
      description:
        'Clears arrival scale weight & hold status on the receipt so Ops can weigh again. Immutable scale telemetry stays in the audit log.',
      blockedBy,
    });
  }
  if (job.inwardGateId) {
    const blockedBy =
      job.removalId || job.graId || job.assignedBin || job.actualWeightKg != null
        ? 'Revert Inward Weighment / downstream steps first.'
        : undefined;
    options.push({
      step: 'gate_in',
      label: 'Inward Gate-In Entry',
      description: 'Removes the inward gate arrival entry so Security can log it again.',
      blockedBy,
    });
  }
  if (job.inwardEta) {
    const blockedBy =
      job.inwardGateId || job.actualWeightKg != null || job.assignedBin || job.graId || job.removalId
        ? 'Revert Gate-In / Inward Weighment first.'
        : undefined;
    options.push({
      step: 'eta',
      label: 'Inward ETA',
      description: 'Clears the scheduled arrival ETA so a new ETA can be set.',
      blockedBy,
    });
  }
  if (
    job.spaceCertificateStatus === 'issued' ||
    job.spaceCertificateStatus === 'approved'
  ) {
    const blockedBy =
      job.inwardEta || job.inwardGateId || job.actualWeightKg != null || job.assignedBin || job.graId || job.removalId
        ? 'Revert Inward ETA / downstream steps first.'
        : undefined;
    options.push({
      step: 'space_cert',
      label: `Space Certificate (${job.spaceCertificateNumber || 'Issued'})`,
      description:
        'Resets the Space Certificate back to Draft and clears approval so Admin can edit/re-issue it.',
      blockedBy,
    });
  }

  return options;
}

export const ROLE_WORKSPACE_GUIDE: Record<
  UserRole,
  {
    postLabel: string;
    sopScope: string;
    queueHeadline: string;
    queueSubtitle: string;
    emptyQueueHint: string;
  }
> = {
  warehouse_keeper: {
    postLabel: 'Warehouse Keeper · Statutory Custodian',
    sopScope: 'Overall Custody, Holds, Removal & Threshold Governance',
    queueHeadline: 'Custodian Action Queue',
    queueSubtitle:
      'Consignments awaiting inward weighment, ±5 kg Customs escalation/resolution, removal filing, or Outpass release.',
    emptyQueueHint: 'No consignments currently require Warehouse Keeper intervention.',
  },
  admin_compliance: {
    postLabel: 'Admin Team · Customer Communication & BOE Desk',
    sopScope: 'Customer Communication, Job/BOE Registration, BOE Summary & Space Cert Approval',
    queueHeadline: 'Admin Communication & Intake Queue',
    queueSubtitle:
      'Communicate with customers, register inward BOEs when contacted, review uploaded BOE summaries, and approve Space Certificates.',
    emptyQueueHint: 'No customer communications, BOE intakes, or Space Certificate approvals are pending.',
  },
  warehouse_manager: {
    postLabel: 'Warehouse Manager · Physical Operations',
    sopScope: '9-Point Check, Weighbridge Capture & Delivery Weighing',
    queueHeadline: 'Weighbridge & Floor Queue',
    queueSubtitle:
      'Vehicles awaiting inward 9-point inspection & scale capture, plus removals waiting for delivery-zone weighing.',
    emptyQueueHint: 'All inward arrivals and active removals have verified scale weights.',
  },
  accounts_team: {
    postLabel: 'Accounts Team · Finance & Billing',
    sopScope: 'Tariff Reconciliation & No-Due Certificate (NDC)',
    queueHeadline: 'Pending NDC Clearances',
    queueSubtitle:
      'Outward removal requests waiting on invoice reconciliation and No-Due Certificate (NDC) issuance before Outpass release.',
    emptyQueueHint: 'All active removal requests have already received their No-Due Certificate.',
  },
  security_team: {
    postLabel: 'Security Team · Main Gate Control',
    sopScope: 'Outpass Verification, OTL Check & Outward Register',
    queueHeadline: 'Gate-Out Release Queue',
    queueSubtitle:
      'Consignments with issued Outpass Gate Passes cleared for physical vehicle inspection, OTL seal check, and gate exit.',
    emptyQueueHint: 'No Outpass-cleared consignments are waiting at the main gate.',
  },
  customs_bond_officer: {
    postLabel: 'Customs Bond Officer · Jurisdictional Authority',
    sopScope: 'Statutory Holds (> ±5 kg) & Section 57/58/67/69 Oversight',
    queueHeadline: 'Statutory Hold & Discrepancy Queue',
    queueSubtitle:
      'Consignments frozen due to weight variance exceeding threshold, awaiting Customs Bond Officer disposition.',
    emptyQueueHint: 'Zero active statutory weight holds await Customs Bond Officer disposition.',
  },
  customer: {
    postLabel: 'Customer · Importer / Consignee',
    sopScope: 'Customer Portal: Cargo Status, Bookings, ETA, Removals & Handling Requests',
    queueHeadline: 'Customer Consignments',
    queueSubtitle: 'Track cargo status, submit bookings, update ETA, and request removals or handling.',
    emptyQueueHint: 'No consignments found for your account.',
  },
};

export function analyzeJobWorkflow(
  job: DashboardJob,
  role: UserRole | null
): JobWorkflowSummary {
  const perms = getRolePermissions(role);
  const actions: RoleAction[] = [];

  const isClosed =
    job.removalStatus === 'gate_exited' || job.removalStatus === 'removal_closed';
  const isHold = Boolean(job.escalationTriggered && !job.escalationResolved);

  // Build available actions for the current signed-in role
  if (perms.canWeigh && job.actualWeightKg == null) {
    actions.push({
      kind: 'weighment',
      label: 'Record Weighment',
      primary: true,
      sopRef: 'SOP 4.1.8',
    });
  }
  if (perms.canResolve && isHold) {
    actions.push({
      kind: 'resolve_hold',
      label: 'Resolve Hold',
      primary: true,
      sopRef: 'SOP 4.1.8',
    });
  }
  const remainingPackages =
    job.availablePackageCount ?? job.actualPackageCount ?? job.packages;
  const hasOpenRemoval = Boolean(
    job.removalId && !isClosed
  ) || Boolean(job.openRemovalCount && job.openRemovalCount > 0);

  if (
    perms.canRequestRemoval &&
    job.actualWeightKg != null &&
    Boolean(job.graId) &&
    !isHold &&
    !hasOpenRemoval &&
    remainingPackages > 0
  ) {
    actions.push({
      kind: 'removal',
      label: job.removalId ? 'Request Partial Removal' : 'Request Removal',
      primary: true,
      sopRef: 'SOP 4.2.1',
    });
  }
  if (
    perms.canWeigh &&
    job.removalId &&
    !isClosed &&
    !job.deliveryZoneVerifiedAt
  ) {
    actions.push({
      kind: 'outward_weigh',
      label: 'Weigh Delivery',
      primary: true,
      sopRef: 'SOP 4.2.5',
    });
  }
  if (perms.canIssueNdc && job.removalId && !job.ndcNumber) {
    actions.push({
      kind: 'ndc',
      label: 'Issue NDC',
      primary: true,
      sopRef: 'SOP 4.2.6',
    });
  }
  if (
    perms.canIssueOutpass &&
    job.ndcNumber &&
    job.deliveryZoneVerifiedAt &&
    !job.outpassNumber
  ) {
    actions.push({
      kind: 'outpass',
      label: 'Issue Outpass',
      primary: true,
      sopRef: 'SOP 4.2.8',
    });
  }
  if (perms.canGateOut && job.outpassNumber && !isClosed) {
    actions.push({
      kind: 'gate_out',
      label: 'Record Gate Out',
      primary: true,
      sopRef: 'SOP 4.2.9',
    });
  }

  // Secondary non-blocking actions (reweighs)
  if (perms.canWeigh && job.actualWeightKg != null && job.receiptId && !isClosed) {
    actions.push({
      kind: 'reweigh',
      label: 'Reweigh Inward',
      primary: false,
      sopRef: 'SOP 4.1.8',
    });
  }
  if (
    perms.canWeigh &&
    job.removalId &&
    !isClosed &&
    Boolean(job.deliveryZoneVerifiedAt)
  ) {
    actions.push({
      kind: 'outward_weigh',
      label: 'Reweigh Delivery',
      primary: false,
      sopRef: 'SOP 4.2.5',
    });
  }

  // Determine exact SOP stage & plain-English next-step guidance
  if (isClosed) {
    return {
      stage: 6,
      stageLabel: 'Gate Out Closed',
      sopRef: 'SOP 4.2.10',
      nextStepSummary: 'Consignment exited bonded premises and closed in register.',
      waitingOnRole: 'Completed',
      isHold: false,
      isCompleted: true,
      needsMyAction: false,
      availableActions: actions,
    };
  }

  if (job.outpassNumber) {
    return {
      stage: 6,
      stageLabel: 'Outpass Issued',
      sopRef: 'SOP 4.2.9',
      nextStepSummary: 'Verify Outpass, OTL seal & signatures at Main Gate.',
      waitingOnRole: 'Security Team',
      isHold: false,
      isCompleted: false,
      needsMyAction: perms.canGateOut,
      availableActions: actions,
    };
  }

  if (job.ndcNumber) {
    const needsDeliveryWeigh = !job.deliveryZoneVerifiedAt;
    return {
      stage: 6,
      stageLabel: needsDeliveryWeigh ? 'NDC Cleared · Weigh Pending' : 'NDC Cleared',
      sopRef: needsDeliveryWeigh ? 'SOP 4.2.5 & 4.2.8' : 'SOP 4.2.8',
      nextStepSummary: needsDeliveryWeigh
        ? 'Accounts NDC issued. Ops must finish delivery weighment before Admin can issue Outpass.'
        : 'Accounts cleared dues and Ops verified cargo. Issue Outpass Gate Pass to unlock exit.',
      waitingOnRole: needsDeliveryWeigh ? 'Admin / Keeper & Ops' : 'Admin / Keeper',
      isHold: false,
      isCompleted: false,
      needsMyAction: perms.canIssueOutpass || (perms.canWeigh && needsDeliveryWeigh),
      availableActions: actions,
    };
  }

  if (job.removalId) {
    const needsDeliveryWeigh = !job.deliveryZoneVerifiedAt;
    return {
      stage: 5,
      stageLabel: needsDeliveryWeigh ? 'Delivery Weigh & NDC' : 'Awaiting Accounts NDC',
      sopRef: needsDeliveryWeigh ? 'SOP 4.2.5–4.2.6' : 'SOP 4.2.6',
      nextStepSummary: needsDeliveryWeigh
        ? 'Perform delivery-zone weighing (Ops) & issue Accounts NDC.'
        : 'Delivery weighed. Accounts must reconcile invoice and issue NDC.',
      waitingOnRole: needsDeliveryWeigh ? 'Ops Manager & Accounts' : 'Accounts Team',
      isHold: false,
      isCompleted: false,
      needsMyAction: perms.canIssueNdc || (perms.canWeigh && needsDeliveryWeigh),
      availableActions: actions,
    };
  }

  if (isHold) {
    return {
      stage: 3,
      stageLabel: 'Statutory Weight Hold',
      sopRef: 'SOP 4.1.8',
      nextStepSummary: 'Variance exceeds threshold. Awaiting Warehouse Keeper disposition to unfreeze cargo.',
      waitingOnRole: 'Warehouse Keeper',
      isHold: true,
      isCompleted: false,
      needsMyAction: perms.canResolve,
      availableActions: actions,
    };
  }

  if (job.actualWeightKg != null) {
    return {
      stage: 4,
      stageLabel: 'In Bonded Custody',
      sopRef: 'SOP 4.2.1',
      nextStepSummary: 'Cargo weighed & stored. Ready when importer files removal docs.',
      waitingOnRole: 'Admin / Keeper',
      isHold: false,
      isCompleted: false,
      needsMyAction: perms.canRequestRemoval,
      availableActions: actions,
    };
  }

  return {
    stage: 2,
    stageLabel: 'Awaiting Weighbridge',
    sopRef: 'SOP 4.1.7–4.1.8',
    nextStepSummary: 'Verify OTL seal, complete 9-point check & capture scale weight.',
    waitingOnRole: 'Warehouse Manager / Ops',
    isHold: false,
    isCompleted: false,
    needsMyAction: perms.canWeigh,
    availableActions: actions,
  };
}

export type SopPipelineBucket =
  | 'awaiting_weigh'
  | 'weight_hold'
  | 'in_bond'
  | 'removal_parallel'
  | 'outpass_gate'
  | 'closed';

export interface SopPipelineBucketMeta {
  id: SopPipelineBucket;
  stepNum: string;
  label: string;
  sopRef: string;
  isParallel?: boolean;
}

export const SOP_PIPELINE_BUCKETS: SopPipelineBucketMeta[] = [
  {
    id: 'awaiting_weigh',
    stepNum: '01',
    label: 'Inward Weigh',
    sopRef: '4.1.5–4.1.8',
  },
  {
    id: 'weight_hold',
    stepNum: '02',
    label: 'Weight Holds',
    sopRef: '4.1.8',
  },
  {
    id: 'in_bond',
    stepNum: '03',
    label: 'In Bond',
    sopRef: '4.1.9–4.1.12',
  },
  {
    id: 'removal_parallel',
    stepNum: '04',
    label: 'Ops Weigh || NDC',
    sopRef: '4.2.1–4.2.6',
    isParallel: true,
  },
  {
    id: 'outpass_gate',
    stepNum: '05',
    label: 'Outpass & Gate',
    sopRef: '4.2.8–4.2.9',
  },
  {
    id: 'closed',
    stepNum: '06',
    label: 'Closed',
    sopRef: '4.2.10',
  },
];

export function getJobPipelineBucket(job: DashboardJob): SopPipelineBucket {
  const isClosed =
    job.removalStatus === 'gate_exited' || job.removalStatus === 'removal_closed';
  if (isClosed) return 'closed';

  const isHold = Boolean(job.escalationTriggered && !job.escalationResolved);
  if (isHold) return 'weight_hold';

  if (job.actualWeightKg == null) return 'awaiting_weigh';

  if (job.ndcNumber || job.outpassNumber) return 'outpass_gate';

  if (job.removalId) return 'removal_parallel';

  return 'in_bond';
}

export type SopStepStatus = 'done' | 'active' | 'hold' | 'parallel' | 'locked';

export interface SopStepEvidence {
  label: string;
  value: string;
}

export interface SopParallelTrack {
  id: string;
  sopRef: string;
  title: string;
  owner: string;
  status: 'done' | 'active' | 'locked';
  summary: string;
  evidence: SopStepEvidence[];
  actions: RoleAction[];
}

export interface SopProcessStep {
  id: string;
  stepCode: string;
  sopRef: string;
  title: string;
  owner: string;
  status: SopStepStatus;
  summary: string;
  waitingHint?: string;
  evidence: SopStepEvidence[];
  actions: RoleAction[];
  parallelTracks?: SopParallelTrack[];
  parallelNote?: string;
}

/**
 * Builds the sequential + parallel SOP GL-BWH-SOP-01 step-by-step lifecycle
 * for a single consignment based on live database state and the signed-in role.
 */
export function buildSopProcessSteps(
  job: DashboardJob,
  role: UserRole | null,
  thresholdKg: number
): SopProcessStep[] {
  const perms = getRolePermissions(role);
  const isClosed =
    job.removalStatus === 'gate_exited' || job.removalStatus === 'removal_closed';
  const hasInwardWeigh = job.actualWeightKg != null;
  const isHold = Boolean(job.escalationTriggered && !job.escalationResolved);
  const hasHoldHistory = Boolean(job.escalationTriggered);
  const hasRemoval = Boolean(job.removalId);
  const hasDeliveryWeigh = Boolean(job.deliveryZoneVerifiedAt);
  const hasNdc = Boolean(job.ndcNumber);
  const hasOutpass = Boolean(job.outpassNumber);
  const deltaBreach =
    job.weightVarianceKg !== undefined && Math.abs(job.weightVarianceKg) > thresholdKg;

  const steps: SopProcessStep[] = [];

  // Step 1: BOE Intake, Space Certificate & ETA (SOP 4.1.1 – 4.1.4)
  const step1Actions: RoleAction[] = [];
  if (
    (perms.canRegister || perms.canApproveSpaceCert) &&
    job.spaceCertificateStatus !== 'issued'
  ) {
    step1Actions.push({
      kind: 'space_cert',
      label:
        job.spaceCertificateStatus === 'draft' && perms.canApproveSpaceCert
          ? 'Sign Space Cert'
          : 'Space Certificate',
      primary: false,
      sopRef: 'SOP 4.1.3',
    });
  }
  if (perms.canRegister && !job.inwardEta && !hasInwardWeigh) {
    step1Actions.push({
      kind: 'eta',
      label: 'Set ETA',
      primary: false,
      sopRef: 'SOP 4.1.4',
    });
  }

  steps.push({
    id: 'intake',
    stepCode: '01',
    sopRef: 'SOP 4.1.1–4.1.4',
    title: 'Into-Bond BOE, Space Cert & ETA',
    owner: 'Admin Team / Keeper',
    status: 'done',
    summary: 'Job opened with BOE details, Space Certificate & pre-arrival ETA.',
    evidence: [
      { label: 'BOE', value: `${job.boeNumber} (${formatDate(job.boeDate)})` },
      { label: 'Declared', value: `${job.packages} pkgs · ${formatKg(job.declaredWeightKg)}` },
      { label: 'Consignee', value: job.customerName },
      ...(job.spaceCertificateNumber
        ? [{ label: 'Space Cert', value: `${job.spaceCertificateNumber} (${job.spaceCertificateStatus || 'draft'})` }]
        : []),
      ...(job.inwardEta
        ? [{ label: 'ETA', value: formatDateTime(job.inwardEta) }]
        : []),
    ],
    actions: step1Actions,
  });

  // Step 2: Gate Arrival, Inward Register, 9-Point Check & Inward Weighment (SOP 4.1.5 – 4.1.11)
  const step2Actions: RoleAction[] = [];
  if (perms.canLogGateIn && !job.inwardGateId && !hasInwardWeigh) {
    step2Actions.push({
      kind: 'gate_in',
      label: 'Log Inward Gate',
      primary: false,
      sopRef: 'SOP 4.1.11',
    });
  }
  if (perms.canWeigh && !hasInwardWeigh) {
    step2Actions.push({
      kind: 'weighment',
      label: 'Record Weighment',
      primary: true,
      sopRef: 'SOP 4.1.8',
    });
  } else if (perms.canWeigh && hasInwardWeigh && job.receiptId && !isClosed && !isHold) {
    step2Actions.push({
      kind: 'reweigh',
      label: 'Reweigh Inward',
      primary: false,
      sopRef: 'SOP 4.1.8',
    });
  }

  steps.push({
    id: 'inward_weigh',
    stepCode: '02',
    sopRef: 'SOP 4.1.5–4.1.8',
    title: 'Arrival Check & Weighment',
    owner: 'Warehouse Manager / Ops',
    status: !hasInwardWeigh ? 'active' : isHold ? 'hold' : 'done',
    summary: !hasInwardWeigh
      ? `Check vehicle, seal, and weigh cargo (allowed difference: ±${thresholdKg} kg).`
      : deltaBreach
        ? `Weighed ${formatKg(job.actualWeightKg)} (${formatSignedKg(job.weightVarianceKg)}) — over the ±${thresholdKg} kg limit.`
        : `Weighed ${formatKg(job.actualWeightKg)} (${formatSignedKg(job.weightVarianceKg)}) — within limit.`,
    waitingHint: !hasInwardWeigh && !perms.canWeigh ? 'Waiting on Warehouse Manager / Ops' : undefined,
    evidence: hasInwardWeigh
      ? [
          { label: 'Scale Weight', value: formatKg(job.actualWeightKg) },
          { label: 'Variance', value: formatSignedKg(job.weightVarianceKg) },
          { label: 'Vehicle / OTL', value: `${job.vehicleRegistration || '—'} · ${job.otlNumber || 'Escort'}` },
        ]
      : [{ label: 'Tolerance', value: `±${thresholdKg} kg` }],
    actions: step2Actions,
  });

  // Step 2B: Conditional Statutory Weight Hold Branch (SOP 4.1.8)
  if (hasHoldHistory) {
    const noticeSent = Boolean(job.escalationNotifiedAt);
    const holdTracks: SopParallelTrack[] = [
      {
        id: 'hold_notice',
        sopRef: 'SOP 4.1.8',
        title: 'Notify Customs',
        owner: 'Admin / Keeper',
        status: noticeSent ? 'done' : 'active',
        summary: noticeSent
          ? `Sent on ${formatDateTime(job.escalationNotifiedAt)}.`
          : 'Email Customs about the weight difference and log it here.',
        evidence: noticeSent
          ? [{ label: 'Sent', value: formatDateTime(job.escalationNotifiedAt) }]
          : [],
        actions: [],
      },
      {
        id: 'hold_reweigh',
        sopRef: 'SOP 4.1.8',
        title: 'Reweigh (Optional)',
        owner: 'Ops / Admin / Keeper',
        status: job.escalationResolved ? 'done' : 'active',
        summary: 'Weigh the cargo again if needed while waiting for Customs.',
        evidence: [
          { label: 'Checks', value: String(job.measurementCount ?? 1) },
        ],
        actions:
          perms.canWeigh && isHold && job.receiptId
            ? [
                {
                  kind: 'reweigh',
                  label: 'Reweigh Cargo',
                  primary: false,
                  sopRef: 'SOP 4.1.8',
                },
              ]
            : [],
      },
      {
        id: 'hold_resolve',
        sopRef: 'SOP 4.1.8',
        title: 'Customs Approval',
        owner: 'Customs Officer / Keeper',
        status: job.escalationResolved ? 'done' : 'active',
        summary: job.escalationResolved
          ? 'Customs approved. Hold cleared.'
          : 'Enter Customs approval reference to unfreeze cargo.',
        evidence: [],
        actions:
          perms.canResolve && isHold
            ? [
                {
                  kind: 'resolve_hold',
                  label: 'Resolve Hold',
                  primary: noticeSent || !perms.canNotify,
                  sopRef: 'SOP 4.1.8',
                },
              ]
            : [],
      },
    ];

    steps.push({
      id: 'weight_hold',
      stepCode: '2B',
      sopRef: 'SOP 4.1.8 Hold',
      title: 'Weight Hold',
      owner: 'Admin · Customs · Keeper',
      status: isHold ? 'hold' : 'done',
      summary: isHold
        ? 'Cargo is on hold because weight differs by more than ±5 kg. Notify Customs and record their approval to continue.'
        : 'Weight hold cleared. Cargo is ready for storage.',
      evidence: [],
      actions: [],
      parallelNote: 'Hold resolution: Customs notice + optional parallel reweigh → Bond Officer disposition',
      parallelTracks: holdTracks,
    });
  }

  // Step 3: Bonded Storage, Binning, GRA & Handling (SOP 4.1.9 – 4.1.12, 4.3)
  const inCleanCustody = hasInwardWeigh && !isHold;
  const step3Actions: RoleAction[] = [];
  if (perms.canAssignBin && inCleanCustody && !job.assignedBin) {
    step3Actions.push({
      kind: 'assign_bin',
      label: 'Assign Bin & Barcode',
      primary: true,
      sopRef: 'SOP 4.1.9',
    });
  }
  if (perms.canIssueGra && inCleanCustody && !job.graId) {
    step3Actions.push({
      kind: 'issue_gra',
      label: 'Issue GRA',
      primary: Boolean(job.assignedBin),
      sopRef: 'SOP 4.1.10',
    });
  }
  if (perms.canLogHandling && inCleanCustody) {
    step3Actions.push({
      kind: 'handling',
      label: 'Log Handling / VAS',
      primary: false,
      sopRef: 'SOP 4.3',
    });
  }

  const remainingPkgs = job.availablePackageCount ?? job.actualPackageCount ?? job.packages;

  steps.push({
    id: 'custody',
    stepCode: '03',
    sopRef: 'SOP 4.1.9–4.1.12 · 4.3',
    title: 'Binning, GRA & Bonded Storage',
    owner: 'Ops Team & Admin',
    status: !inCleanCustody
      ? 'locked'
      : job.assignedBin && job.graId
        ? 'done'
        : 'active',
    summary: !inCleanCustody
      ? 'Starts once arrival weighment passes.'
      : job.graNumber
        ? `Stored in ${job.assignedBin || 'bay'}, GRA ${job.graNumber} issued.`
        : 'Assign storage bin/barcode and issue Goods Received Acknowledgement (GRA).',
    evidence: inCleanCustody
      ? [
          { label: 'Storage Bay', value: job.assignedBin || 'Pending bin scan' },
          { label: 'Balance', value: `${remainingPkgs} pkgs` },
          ...(job.graNumber ? [{ label: 'GRA', value: job.graNumber }] : []),
          ...(job.handlingCount ? [{ label: 'Handling Logs', value: String(job.handlingCount) }] : []),
        ]
      : [],
    actions: step3Actions,
  });

  // Step 4: Ex-Bond Removal Filing (SOP 4.2.1 – 4.2.3)
  const step4Actions: RoleAction[] = [];
  if (
    perms.canRequestRemoval &&
    inCleanCustody &&
    (!hasRemoval || isClosed) &&
    remainingPkgs > 0
  ) {
    step4Actions.push({
      kind: 'removal',
      label: hasRemoval ? 'Request Partial Removal' : 'Request Removal',
      primary: true,
      sopRef: 'SOP 4.2.1',
    });
  }

  steps.push({
    id: 'removal_request',
    stepCode: '04',
    sopRef: 'SOP 4.2.1–4.2.3',
    title: 'Removal Request',
    owner: 'Admin Team / Keeper',
    status: !inCleanCustody ? 'locked' : hasRemoval ? 'done' : 'active',
    summary: !inCleanCustody
      ? 'Available once cargo is stored in warehouse.'
      : hasRemoval
        ? `${job.removalNumber || 'Removal filed'} (${(job.removalType || '').replace(/_/g, ' ')}) planned for ${formatDateTime(job.requestedEtd)}.`
        : 'Submit removal papers to take cargo out of the warehouse.',
    waitingHint:
      inCleanCustody && !hasRemoval && !perms.canRequestRemoval
        ? 'Waiting on Admin Team / Keeper'
        : undefined,
    evidence: hasRemoval
      ? [
          { label: 'Removal Ref', value: job.removalNumber || '—' },
          { label: 'Type', value: (job.removalType || '—').replace(/_/g, ' ') },
          {
            label: 'Requested',
            value: `${job.requestedPackageCount ?? '—'} pkgs · ${formatKg(job.requestedWeightKg)}`,
          },
        ]
      : [],
    actions: step4Actions,
  });

  // Step 5: Parallel Pre-Release Clearances (SOP 4.2.4–4.2.5 || SOP 4.2.6)
  const opsTrackActions: RoleAction[] = [];
  if (perms.canWeigh && hasRemoval && !isClosed) {
    opsTrackActions.push({
      kind: 'outward_weigh',
      label: hasDeliveryWeigh ? 'Reweigh Delivery' : 'Weigh Delivery',
      primary: !hasDeliveryWeigh,
      sopRef: 'SOP 4.2.5',
    });
  }

  const accountsTrackActions: RoleAction[] = [];
  if (perms.canIssueNdc && hasRemoval && !hasNdc) {
    accountsTrackActions.push({
      kind: 'ndc',
      label: 'Issue NDC',
      primary: true,
      sopRef: 'SOP 4.2.6',
    });
  }

  const parallelTracks: SopParallelTrack[] = [
    {
      id: 'track_ops_weigh',
      sopRef: 'SOP 4.2.4–4.2.5',
      title: 'Ops: Weigh Before Dispatch',
      owner: 'Warehouse Manager / Ops',
      status: !hasRemoval ? 'locked' : hasDeliveryWeigh ? 'done' : 'active',
      summary: !hasRemoval
        ? 'Waiting for removal request.'
        : hasDeliveryWeigh
          ? `Weighed ${formatKg(job.pickedActualWeightKg)} (${job.pickedPackageCount ?? '—'} pkgs).`
          : 'Move cargo to dispatch zone and weigh it.',
      evidence: hasDeliveryWeigh
        ? [
            { label: 'Picked Weight', value: formatKg(job.pickedActualWeightKg) },
            { label: 'Delta', value: formatSignedKg(job.deliveryZoneWeightVarianceKg) },
          ]
        : [],
      actions: opsTrackActions,
    },
    {
      id: 'track_accounts_ndc',
      sopRef: 'SOP 4.2.6',
      title: 'Accounts: Payment & NDC',
      owner: 'Accounts Team',
      status: !hasRemoval ? 'locked' : hasNdc ? 'done' : 'active',
      summary: !hasRemoval
        ? 'Waiting for removal request.'
        : hasNdc
          ? `Payment cleared (${job.ndcNumber}).`
          : 'Confirm invoice payment and issue No-Due Certificate.',
      evidence: hasNdc
        ? [
            { label: 'NDC', value: job.ndcNumber || '—' },
            { label: 'Invoice', value: `${job.invoiceNumber || '—'} · ${formatCurrency(job.invoiceAmount)}` },
          ]
        : [],
      actions: accountsTrackActions,
    },
  ];

  const step5Status: SopStepStatus = !hasRemoval
    ? 'locked'
    : hasDeliveryWeigh && hasNdc
      ? 'done'
      : 'parallel';

  steps.push({
    id: 'parallel_clearance',
    stepCode: '05',
    sopRef: 'SOP 4.2.4–4.2.6',
    title: 'Dispatch Clearances (Can Run Together)',
    owner: 'Ops Team || Accounts Team',
    status: step5Status,
    summary: !hasRemoval
      ? 'Starts once removal is requested.'
      : step5Status === 'done'
        ? 'Both dispatch weighing and payment clearance are done.'
        : 'Ops weighing and Accounts payment check can be done at the same time.',
    evidence: [],
    actions: [],
    parallelNote: 'Parallel tracks — Ops weighing and Accounts NDC can execute in any order',
    parallelTracks,
  });

  // Step 6: Outpass / Gate Pass Issuance (SOP 4.2.7 – 4.2.8)
  const step6Actions: RoleAction[] = [];
  if (perms.canIssueOutpass && hasNdc && hasDeliveryWeigh && !hasOutpass) {
    step6Actions.push({
      kind: 'outpass',
      label: 'Issue Outpass',
      primary: true,
      sopRef: 'SOP 4.2.8',
    });
  }

  steps.push({
    id: 'outpass',
    stepCode: '06',
    sopRef: 'SOP 4.2.7–4.2.8',
    title: 'Issue Gate Pass',
    owner: 'Admin Team / Keeper',
    status: !hasNdc ? 'locked' : hasOutpass ? 'done' : 'active',
    summary: !hasNdc
      ? 'Locked until Accounts clears payment (NDC).'
      : hasOutpass
        ? `Gate Pass ${job.outpassNumber} issued.`
        : !hasDeliveryWeigh
          ? 'Payment cleared. Note: Ops still needs to weigh cargo before it leaves.'
          : 'Everything cleared. Issue Gate Pass so Security can let the truck out.',
    waitingHint:
      hasNdc && !hasOutpass && !perms.canIssueOutpass
        ? 'Waiting on Admin Team / Keeper'
        : undefined,
    evidence: hasOutpass ? [{ label: 'Outpass', value: job.outpassNumber || '—' }] : [],
    actions: step6Actions,
  });

  // Step 7: Security Gate-Out & Inventory Closure (SOP 4.2.9 – 4.2.10)
  const step7Actions: RoleAction[] = [];
  if (perms.canGateOut && hasOutpass && !isClosed) {
    step7Actions.push({
      kind: 'gate_out',
      label: 'Record Gate Out',
      primary: true,
      sopRef: 'SOP 4.2.9',
    });
  }

  steps.push({
    id: 'gate_out',
    stepCode: '07',
    sopRef: 'SOP 4.2.9–4.2.10',
    title: 'Security Gate Exit',
    owner: 'Security Team',
    status: !hasOutpass ? 'locked' : isClosed ? 'done' : 'active',
    summary: !hasOutpass
      ? 'Locked until Gate Pass is issued.'
      : isClosed
        ? 'Truck exited gate and job is closed.'
        : 'Check Gate Pass, vehicle, driver, seal, and signatures at the main gate.',
    waitingHint:
      hasOutpass && !isClosed && !perms.canGateOut
        ? 'Waiting on Security Team'
        : undefined,
    evidence: isClosed ? [{ label: 'Status', value: 'GATE CLEARED & CLOSED' }] : [],
    actions: step7Actions,
  });

  return steps;
}
