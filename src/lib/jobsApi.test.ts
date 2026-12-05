import { describe, expect, it } from 'vitest';
import { deriveJobStatus, getNextWorkflowStep, type DashboardJob } from './jobsApi';

describe('deriveJobStatus', () => {
  const base = {
    jobStatus: 'binned_and_barcoded',
    escalationTriggered: false,
    escalationResolved: false,
  };

  it('maps the normal inward lifecycle', () => {
    expect(deriveJobStatus(base)).toBe('Binned & GRA Issued');
    expect(deriveJobStatus({ ...base, jobStatus: 'space_cert_issued' })).toBe(
      'Space Cert Issued'
    );
    expect(deriveJobStatus({ ...base, jobStatus: 'vehicle_arrived' })).toBe(
      'Vehicle Arrived'
    );
    expect(deriveJobStatus({ ...base, jobStatus: 'unloaded_and_weighed' })).toBe(
      'Inspection Passed'
    );
  });

  it('prioritises an unresolved weight hold above later removal records', () => {
    expect(
      deriveJobStatus({
        ...base,
        escalationTriggered: true,
        escalationResolved: false,
        removalStatus: 'outpass_issued',
        outpassNumber: 'GL-GP-2026-AAAAAA',
        removalId: 'removal-1',
      })
    ).toBe('Weight Escalated');
  });

  it('allows a resolved hold to continue through removal', () => {
    expect(
      deriveJobStatus({
        ...base,
        escalationTriggered: true,
        escalationResolved: true,
        removalId: 'removal-1',
      })
    ).toBe('Removal Requested');
  });

  it('reflects the removal clearance sequence', () => {
    expect(deriveJobStatus({ ...base, removalId: 'removal-1' })).toBe(
      'Removal Requested'
    );
    expect(
      deriveJobStatus({ ...base, removalId: 'removal-1', ndcNumber: 'NDC-2026-AAAAAA' })
    ).toBe('NDC Cleared');
    expect(
      deriveJobStatus({
        ...base,
        removalId: 'removal-1',
        ndcNumber: 'NDC-2026-AAAAAA',
        outpassNumber: 'GL-GP-2026-AAAAAA',
      })
    ).toBe('Outpass Issued');
    expect(
      deriveJobStatus({
        ...base,
        removalId: 'removal-1',
        ndcNumber: 'NDC-2026-AAAAAA',
        outpassNumber: 'GL-GP-2026-AAAAAA',
        removalStatus: 'gate_exited',
      })
    ).toBe('Gate Out Closed');
  });

  it('treats a legacy weight hold status as escalated', () => {
    expect(
      deriveJobStatus({ ...base, jobStatus: 'weight_escalation_hold' })
    ).toBe('Weight Escalated');
  });
});

describe('getNextWorkflowStep', () => {
  const baseJob: DashboardJob = {
    id: 'job-1',
    customerId: 'cust-1',
    jobNumber: 'GL-JOB-2026-0001',
    customerName: 'Test Importer',
    boeNumber: 'BOE-1001',
    boeDate: '2026-11-10',
    bondNumber: '2002591018',
    cargoDesc: 'Test Cargo',
    packages: 10,
    declaredWeightKg: 100,
    escalationTriggered: false,
    escalationResolved: false,
    status: 'Enquiry',
    ndcCleared: false,
  };

  it('guides through all 7 steps cleanly', () => {
    expect(getNextWorkflowStep(baseJob).stepNumber).toBe(2);

    const weighed: DashboardJob = { ...baseJob, actualWeightKg: 101, status: 'Inspection Passed' };
    expect(getNextWorkflowStep(weighed).stepNumber).toBe(3);

    const hold: DashboardJob = { ...weighed, escalationTriggered: true, escalationResolved: false };
    expect(getNextWorkflowStep(hold).isHold).toBe(true);

    const resolvedHold: DashboardJob = { ...hold, escalationResolved: true };
    expect(getNextWorkflowStep(resolvedHold).isHold).toBe(false);
    expect(getNextWorkflowStep(resolvedHold).stepNumber).toBe(3);

    const removalReq: DashboardJob = { ...resolvedHold, removalId: 'rem-1' };
    expect(getNextWorkflowStep(removalReq).stepNumber).toBe(4);

    const deliveryWeighed: DashboardJob = { ...removalReq, deliveryZoneVerifiedAt: '2026-11-11T10:00:00Z' };
    expect(getNextWorkflowStep(deliveryWeighed).stepNumber).toBe(5);

    const ndcDone: DashboardJob = { ...deliveryWeighed, ndcNumber: 'NDC-1' };
    expect(getNextWorkflowStep(ndcDone).stepNumber).toBe(6);

    const outpassDone: DashboardJob = { ...ndcDone, outpassNumber: 'GP-1' };
    expect(getNextWorkflowStep(outpassDone).stepNumber).toBe(7);

    const closed: DashboardJob = { ...outpassDone, status: 'Gate Out Closed' };
    expect(getNextWorkflowStep(closed).isComplete).toBe(true);
  });
});
