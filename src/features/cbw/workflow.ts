import type { UserRole } from '../../features/auth/AuthContext';
import type { DashboardJob } from '../../lib/jobsApi';

export type JobActionKind =
  | 'weighment'
  | 'reweigh'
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
  canWeigh: boolean;
  canNotify: boolean;
  canResolve: boolean;
  canRequestRemoval: boolean;
  canIssueNdc: boolean;
  canIssueOutpass: boolean;
  canGateOut: boolean;
  canConfigureThreshold: boolean;
}

export function getRolePermissions(role: UserRole | null): RolePermissions {
  return {
    canRegister: role === 'warehouse_keeper' || role === 'admin_compliance',
    canWeigh:
      role === 'warehouse_manager' ||
      role === 'admin_compliance' ||
      role === 'warehouse_keeper',
    canNotify: role === 'warehouse_keeper' || role === 'admin_compliance',
    canResolve: role === 'warehouse_keeper' || role === 'customs_bond_officer',
    canRequestRemoval: role === 'warehouse_keeper' || role === 'admin_compliance',
    canIssueNdc: role === 'accounts_team',
    canIssueOutpass: role === 'warehouse_keeper' || role === 'admin_compliance',
    canGateOut: role === 'security_team',
    canConfigureThreshold: role === 'warehouse_keeper',
  };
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
    sopScope: 'SOP Sec 3.1 · Overall Custody, Holds, Removal & Threshold Governance',
    queueHeadline: 'Custodian Action Queue',
    queueSubtitle:
      'Consignments awaiting inward weighment, ±5 kg Customs escalation/resolution, removal filing, or Outpass release.',
    emptyQueueHint: 'No consignments currently require Warehouse Keeper intervention.',
  },
  admin_compliance: {
    postLabel: 'Admin Team · Customs Compliance',
    sopScope: 'SOP Sec 3.2 · BOE Intake (4.1.1), Customs Notices (4.1.8) & Outpass (4.2.8)',
    queueHeadline: 'Compliance Action Queue',
    queueSubtitle:
      'Register new 1:1 Into-Bond BOEs, dispatch Customs discrepancy emails, initiate Ex-Bond removals, or issue Outpasses.',
    emptyQueueHint: 'No compliance filings, Customs notices, or Outpass releases are pending.',
  },
  warehouse_manager: {
    postLabel: 'Warehouse Manager · Physical Operations',
    sopScope: 'SOP Sec 3.3 · 9-Point Check, Weighbridge Capture (4.1.8) & Delivery Weighing (4.2.5)',
    queueHeadline: 'Weighbridge & Floor Queue',
    queueSubtitle:
      'Vehicles awaiting inward 9-point inspection & scale capture, plus removals waiting for delivery-zone weighing.',
    emptyQueueHint: 'All inward arrivals and active removals have verified scale weights.',
  },
  accounts_team: {
    postLabel: 'Accounts Team · Finance & Billing',
    sopScope: 'SOP Sec 3.5 · Tariff Reconciliation & No-Due Certificate (SOP 4.2.6)',
    queueHeadline: 'Pending NDC Clearances',
    queueSubtitle:
      'Outward removal requests waiting on invoice reconciliation and No-Due Certificate (NDC) issuance before Outpass release.',
    emptyQueueHint: 'All active removal requests have already received their No-Due Certificate.',
  },
  security_team: {
    postLabel: 'Security Team · Main Gate Control',
    sopScope: 'SOP Sec 3.4 · Outpass Verification, OTL Check & Outward Register (SOP 4.2.9)',
    queueHeadline: 'Gate-Out Release Queue',
    queueSubtitle:
      'Consignments with issued Outpass Gate Passes cleared for physical vehicle inspection, OTL seal check, and gate exit.',
    emptyQueueHint: 'No Outpass-cleared consignments are waiting at the main gate.',
  },
  customs_bond_officer: {
    postLabel: 'Customs Bond Officer · Jurisdictional Authority',
    sopScope: 'SOP Sec 3.6 · Statutory Holds (> ±5 kg) & Section 57/58/67/69 Oversight',
    queueHeadline: 'Statutory Hold & Discrepancy Queue',
    queueSubtitle:
      'Consignments frozen under SOP 4.1.8 due to weight variance exceeding threshold, awaiting Customs Bond Officer disposition.',
    emptyQueueHint: 'Zero active statutory weight holds await Customs Bond Officer disposition.',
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
  if (perms.canNotify && isHold && !job.escalationNotifiedAt) {
    actions.push({
      kind: 'customs_notice',
      label: 'Log Customs Notice',
      primary: true,
      sopRef: 'SOP 4.1.8',
    });
  }
  if (perms.canResolve && isHold) {
    actions.push({
      kind: 'resolve_hold',
      label: 'Resolve Hold',
      primary: Boolean(job.escalationNotifiedAt) || !perms.canNotify,
      sopRef: 'SOP 4.1.8',
    });
  }
  if (
    perms.canRequestRemoval &&
    job.actualWeightKg != null &&
    !isHold &&
    !job.removalId
  ) {
    actions.push({
      kind: 'removal',
      label: 'Request Removal',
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
  if (perms.canIssueOutpass && job.ndcNumber && !job.outpassNumber) {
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
    return {
      stage: 6,
      stageLabel: 'NDC Cleared',
      sopRef: 'SOP 4.2.8',
      nextStepSummary: 'Accounts cleared dues. Issue Outpass Gate Pass to unlock exit.',
      waitingOnRole: 'Admin / Keeper',
      isHold: false,
      isCompleted: false,
      needsMyAction: perms.canIssueOutpass,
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
    const noticed = Boolean(job.escalationNotifiedAt);
    return {
      stage: 3,
      stageLabel: 'Statutory Weight Hold',
      sopRef: 'SOP 4.1.8',
      nextStepSummary: noticed
        ? 'Customs notified. Awaiting Bond Officer disposition to unfreeze cargo.'
        : 'Variance exceeds threshold. Dispatch & log Customs email notice first.',
      waitingOnRole: noticed ? 'Customs Bond Officer / Keeper' : 'Admin / Keeper',
      isHold: true,
      isCompleted: false,
      needsMyAction: noticed ? perms.canResolve : perms.canNotify || perms.canResolve,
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
