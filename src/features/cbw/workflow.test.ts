import { describe, expect, it } from 'vitest';
import type { DashboardJob } from '../../lib/jobsApi';
import { analyzeJobWorkflow } from './workflow';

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
    expect(admin.needsMyAction).toBe(true);
    expect(admin.availableActions.map((a) => a.kind)).toContain('customs_notice');
    expect(customs.needsMyAction).toBe(true);
    expect(customs.availableActions.map((a) => a.kind)).toContain('resolve_hold');

    const holdNotified: DashboardJob = {
      ...holdUnnotified,
      escalationNotifiedAt: '2026-12-02T10:00:00Z',
    };

    const adminAfterNotice = analyzeJobWorkflow(holdNotified, 'admin_compliance');
    const customsAfterNotice = analyzeJobWorkflow(holdNotified, 'customs_bond_officer');
    expect(adminAfterNotice.needsMyAction).toBe(false);
    expect(customsAfterNotice.needsMyAction).toBe(true);
    expect(customsAfterNotice.availableActions.map((a) => a.kind)).toContain('resolve_hold');
  });

  it('allows removal request after a weight hold is resolved', () => {
    const resolvedJob: DashboardJob = {
      ...baseJob,
      receiptId: 'rec-1',
      actualWeightKg: 512,
      weightVarianceKg: 12,
      escalationTriggered: true,
      escalationResolved: true,
      status: 'Binned & GRA Issued',
    };

    const admin = analyzeJobWorkflow(resolvedJob, 'admin_compliance');
    expect(admin.isHold).toBe(false);
    expect(admin.needsMyAction).toBe(true);
    expect(admin.availableActions.map((a) => a.kind)).toContain('removal');
  });

  it('gates accounts_team NDC, admin outpass, and security gate_out in sequence', () => {
    const removalJob: DashboardJob = {
      ...baseJob,
      receiptId: 'rec-1',
      actualWeightKg: 501,
      weightVarianceKg: 1,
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
      status: 'NDC Cleared',
    };
    const admin = analyzeJobWorkflow(ndcClearedJob, 'admin_compliance');
    expect(admin.needsMyAction).toBe(true);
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
});
