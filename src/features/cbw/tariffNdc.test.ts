import { describe, expect, it } from 'vitest';
import type { DashboardJob } from '../../lib/jobsApi';
import { buildJobTariffNdcBreakdown } from './tariffNdc';
import { sanitizeCode39Value } from '../../components/ui/BarcodeSvg';

const sampleJob: DashboardJob = {
  id: 'j1',
  customerId: 'c1',
  jobNumber: 'GL-WH1-4821-007-2026',
  customerName: 'Apex Imports',
  boeNumber: 'BOE-123',
  boeDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  bondNumber: '2002591018',
  cargoDesc: 'Machinery',
  packages: 5,
  declaredWeightKg: 300,
  actualWeightKg: 300,
  totalOrderExpense: 1500,
  escalationTriggered: false,
  escalationResolved: false,
  status: 'Removal Requested',
  ndcCleared: false,
};

describe('buildJobTariffNdcBreakdown', () => {
  it('computes air tariff using the website tariff engine plus union/VAS charges', () => {
    const res = buildJobTariffNdcBreakdown(sampleJob, { overrideMode: 'air' });
    expect(res.mode).toBe('air');
    expect(res.lineItems.length).toBeGreaterThanOrEqual(3);
    expect(res.unionAndVasCharge).toBe(1500);
    expect(res.totalPayable).toBe(res.tariffSubtotal + 1500);
    expect(res.balanceDue).toBe(res.totalPayable);
  });

  it('sets balanceDue to zero when payment is cleared in full, and shows balanceDue if underpaid', () => {
    const res = buildJobTariffNdcBreakdown(
      { ...sampleJob, paymentCleared: true },
      { overrideMode: 'sea' }
    );
    expect(res.mode).toBe('sea');
    expect(res.balanceDue).toBe(0);
    expect(res.amountPaid).toBe(res.totalPayable);

    const underpaid = buildJobTariffNdcBreakdown(
      { ...sampleJob, paymentCleared: true, invoiceAmount: 4000 },
      { overrideMode: 'sea' }
    );
    expect(underpaid.totalPayable).toBeGreaterThan(4000);
    expect(underpaid.amountPaid).toBe(4000);
    expect(underpaid.balanceDue).toBe(underpaid.totalPayable - 4000);
  });
});

describe('sanitizeCode39Value', () => {
  it('uppercases and keeps valid Code 39 master ref characters', () => {
    expect(sanitizeCode39Value('gl-wh1-4821-007-2026-1*')).toBe('GL-WH1-4821-007-2026-1');
  });
});
