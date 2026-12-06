import { describe, expect, it } from 'vitest';
import { buildMonthlyReturnCsv, escapeCsvCell } from './monthlyReturnCsv';
import type { DashboardJob, MonthlyReturnRecord } from '../../lib/jobsApi';

describe('monthlyReturnCsv', () => {
  it('escapes commas, quotes, and newlines', () => {
    expect(escapeCsvCell('Acme, "Logistics"\nInc')).toBe('"Acme, ""Logistics""\nInc"');
    expect(escapeCsvCell(null)).toBe('');
  });

  it('builds Form A CSV with summary and job rows', () => {
    const ret: MonthlyReturnRecord = {
      id: 'r1',
      returnMonth: 12,
      returnYear: 2026,
      formType: 'form_a',
      summaryData: { receipts_count: 2, receipts_weight_kg: 1500 },
      warehouseKeeperApproved: true,
      icegateAckNumber: 'ICE-991',
      status: 'filed_on_icegate',
      createdAt: '2026-12-06T00:00:00Z',
    };
    const jobs = [
      {
        id: 'j1',
        customerId: 'c1',
        jobNumber: 'GL-2026-001',
        boeNumber: 'BOE-101',
        boeDate: '2026-12-01',
        bondNumber: 'BND-77',
        customerName: 'Apex Imports',
        cargoDesc: 'Machinery',
        packages: 10,
        declaredWeightKg: 1000,
        actualWeightKg: 1001,
        availablePackageCount: 10,
        availableWeightKg: 1001,
        assignedBin: 'BIN-A1',
        status: 'Binned & GRA Issued',
        escalationTriggered: false,
        escalationResolved: false,
        ndcCleared: false,
        openRemovalCount: 0,
        handlingCount: 0,
      } satisfies DashboardJob,
    ];

    const csv = buildMonthlyReturnCsv(ret, jobs);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('FORM A (Monthly Movements)');
    expect(csv).toContain('receipts_count,2');
    expect(csv).toContain(
      'GL-2026-001,BOE-101,2026-12-01,BND-77,Apex Imports,Machinery,10,1000,1001,10,1001,BIN-A1,Binned & GRA Issued,0,0'
    );
  });
});
