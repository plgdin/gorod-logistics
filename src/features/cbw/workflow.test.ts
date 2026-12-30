import { describe, expect, it } from 'vitest';
import type { DashboardJob } from '../../lib/jobsApi';
import {
  analyzeJobWorkflow,
  buildSopProcessSteps,
  getJobPipelineBucket,
} from './workflow';

const baseJob: DashboardJob = {
  id: 'job-1',
  customerId: 'cust-1',
  jobNumber: 'GL-JOB-2026-0001',
  customerName: 'Apex Imports',
  boeNumber: 'BOE-9001',
  boeDate: '2026-12-01',
  bondNumber: '2002591018',
  cargoDesc: 'Industrial Pumps',
  packages: 10,
  declaredWeightKg: 500,
  escalationTriggered: false,
  escalationResolved: false,
  status: 'Enquiry',
  ndcCleared: false,
};

describe('SOP workflow engine', () => {
  it('assigns inward weighment to warehouse_manager before weighment', () => {
    const ops = analyzeJobWorkflow(baseJob, 'warehouse_manager');
    const accounts = analyzeJobWorkflow(baseJob, 'accounts_team');

    expect(ops.stage).toBe(2);
    expect(ops.needsMyAction).toBe(true);
    expect(ops.availableActions.map((a) => a.kind)).toContain('weighment');
    expect(accounts.needsMyAction).toBe(false);
  });

  it('routes active hold to admin_compliance for notice first, then customs_bond_officer to resolve', () => {
    const holdUnnotified: DashboardJob = {
      ...baseJob,
      receiptId: 'rec-1',
      actualWeightKg: 512,
      weightVarianceKg: 12,
      escalationTriggered: true,
      escalationResolved: false,
      status: 'Weight Escalated',
    };

    const admin = analyzeJobWorkflow(holdUnnotified, 'admin_compliance');
    const customs = analyzeJobWorkflow(holdUnnotified, 'customs_bond_officer');

    expect(admin.isHold).toBe(true);
    expect(admin.availableActions.map((a) => a.kind)).not.toContain('customs_notice');
    expect(customs.needsMyAction).toBe(true);
    expect(customs.availableActions.map((a) => a.kind)).toContain('resolve_hold');

    const holdNotified: DashboardJob = {
      ...holdUnnotified,
      escalationNotifiedAt: '2026-12-02T10:00:00Z',
    };

    const adminAfterNotice = analyzeJobWorkflow(holdNotified, 'admin_compliance');
    const customsAfterNotice = analyzeJobWorkflow(holdNotified, 'customs_bond_officer');
    expect(adminAfterNotice.needsMyAction).toBe(true);
    expect(adminAfterNotice.availableActions.map((a) => a.kind)).toContain('resolve_hold');
    expect(customsAfterNotice.needsMyAction).toBe(true);
    expect(customsAfterNotice.availableActions.map((a) => a.kind)).toContain('resolve_hold');
  });

  it('allows removal request by warehouse_keeper and admin_compliance after a weight hold is resolved', () => {
    const resolvedJob: DashboardJob = {
      ...baseJob,
      receiptId: 'rec-1',
      actualWeightKg: 512,
      weightVarianceKg: 12,
      escalationTriggered: true,
      escalationResolved: true,
      graId: 'gra-1',
      status: 'Binned & GRA Issued',
    };

    const keeper = analyzeJobWorkflow(resolvedJob, 'warehouse_keeper');
    const admin = analyzeJobWorkflow(resolvedJob, 'admin_compliance');
    expect(keeper.isHold).toBe(false);
    expect(keeper.needsMyAction).toBe(true);
    expect(keeper.availableActions.map((a) => a.kind)).toContain('removal');
    expect(admin.needsMyAction).toBe(true);
    expect(admin.availableActions.map((a) => a.kind)).toContain('removal');
  });

  it('does not expose removal before GRA/receipt closure', () => {
    const withoutGra: DashboardJob = {
      ...baseJob,
      receiptId: 'rec-1',
      actualWeightKg: 501,
      escalationResolved: true,
      status: 'Inspection Passed',
    };

    const keeper = analyzeJobWorkflow(withoutGra, 'warehouse_keeper');
    expect(keeper.availableActions.map((a) => a.kind)).not.toContain('removal');
  });

  it('gates accounts_team NDC, warehouse_keeper outpass, and security gate_out in sequence', () => {
    const removalJob: DashboardJob = {
      ...baseJob,
      receiptId: 'rec-1',
      actualWeightKg: 501,
      weightVarianceKg: 1,
      graId: 'gra-1',
      removalId: 'rem-1',
      removalNumber: 'GL-REM-2026-0001',
      status: 'Removal Requested',
    };

    const accounts = analyzeJobWorkflow(removalJob, 'accounts_team');
    expect(accounts.needsMyAction).toBe(true);
    expect(accounts.availableActions.map((a) => a.kind)).toContain('ndc');

    const ndcClearedJob: DashboardJob = {
      ...removalJob,
      ndcNumber: 'NDC-001',
      ndcCleared: true,
      deliveryZoneVerifiedAt: '2026-12-03T10:00:00Z',
      status: 'NDC Cleared',
    };
    const keeper = analyzeJobWorkflow(ndcClearedJob, 'warehouse_keeper');
    const admin = analyzeJobWorkflow(ndcClearedJob, 'admin_compliance');
    expect(keeper.needsMyAction).toBe(true);
    expect(keeper.availableActions.map((a) => a.kind)).toContain('outpass');
    expect(admin.availableActions.map((a) => a.kind)).toContain('outpass');

    const outpassJob: DashboardJob = {
      ...ndcClearedJob,
      outpassNumber: 'GL-GP-2026-0001',
      status: 'Outpass Issued',
    };
    const security = analyzeJobWorkflow(outpassJob, 'security_team');
    expect(security.needsMyAction).toBe(true);
    expect(security.availableActions.map((a) => a.kind)).toContain('gate_out');
  });

  it('does not expose Outpass before delivery-zone verification', () => {
    const ndcBeforeDelivery: DashboardJob = {
      ...baseJob,
      receiptId: 'rec-1',
      actualWeightKg: 501,
      graId: 'gra-1',
      removalId: 'rem-1',
      removalNumber: 'GL-REM-2026-0001',
      ndcNumber: 'NDC-001',
      ndcCleared: true,
      status: 'NDC Cleared',
    };

    const keeper = analyzeJobWorkflow(ndcBeforeDelivery, 'warehouse_keeper');
    expect(keeper.availableActions.map((a) => a.kind)).not.toContain('outpass');
    expect(keeper.availableActions.map((a) => a.kind)).toContain('outward_weigh');

    const steps = buildSopProcessSteps(ndcBeforeDelivery, 'warehouse_keeper', 5);
    const outpassStep = steps.find((step) => step.id === 'outpass');
    expect(outpassStep?.actions.map((a) => a.kind)).not.toContain('outpass');
  });

  it('keeps ops delivery weighment actionable in parallel even if accounts NDC is issued first', () => {
    const removalWithNdcNoWeigh: DashboardJob = {
      ...baseJob,
      receiptId: 'rec-1',
      actualWeightKg: 501,
      weightVarianceKg: 1,
      graId: 'gra-1',
      removalId: 'rem-1',
      removalNumber: 'GL-REM-2026-0001',
      ndcNumber: 'NDC-001',
      ndcCleared: true,
      status: 'NDC Cleared',
    };

    const ops = analyzeJobWorkflow(removalWithNdcNoWeigh, 'warehouse_manager');
    expect(ops.needsMyAction).toBe(true);
    expect(ops.availableActions.map((a) => a.kind)).toContain('outward_weigh');

    const steps = buildSopProcessSteps(removalWithNdcNoWeigh, 'warehouse_manager', 5);
    const parallelStep = steps.find((s) => s.id === 'parallel_clearance');
    expect(parallelStep?.status).toBe('parallel');
    expect(parallelStep?.parallelTracks).toHaveLength(2);
    expect(parallelStep?.parallelTracks?.[0].status).toBe('active');
    expect(parallelStep?.parallelTracks?.[1].status).toBe('done');
  });

  it('maps jobs into mutually exclusive SOP pipeline buckets and builds hold branch steps', () => {
    expect(getJobPipelineBucket(baseJob)).toBe('awaiting_weigh');

    const holdJob: DashboardJob = {
      ...baseJob,
      receiptId: 'rec-1',
      actualWeightKg: 512,
      weightVarianceKg: 12,
      escalationTriggered: true,
      escalationResolved: false,
      status: 'Weight Escalated',
    };
    expect(getJobPipelineBucket(holdJob)).toBe('weight_hold');

    const steps = buildSopProcessSteps(holdJob, 'admin_compliance', 5);
    const holdStep = steps.find((s) => s.id === 'weight_hold');
    expect(holdStep?.status).toBe('hold');
    expect(holdStep?.parallelTracks?.map((t) => t.id)).toEqual([
      'hold_notice',
      'hold_reweigh',
      'hold_resolve',
    ]);
  });
});
