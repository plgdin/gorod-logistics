import { describe, expect, it } from 'vitest';
import {
  buildIcegateWorkbookXml,
  buildMonthlyReturnCsv,
  escapeCsvCell,
  getIcegateFilename,
} from './monthlyReturnCsv';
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
      'GL-2026-001,BOE-101,2026-12-01,BND-77,Apex Imports,Machinery,10,1000,1001,10,1001,BIN-A1,Binned &amp; GRA Issued,0,0'.replace('&amp;', '&')
    );
  });

  it('builds official multi-sheet ICEGATE Form A and Form B .xls workbooks', () => {
    const retA: MonthlyReturnRecord = {
      id: 'r1',
      returnMonth: 6,
      returnYear: 2026,
      formType: 'form_a',
      summaryData: {},
      warehouseKeeperApproved: true,
      status: 'approved',
      createdAt: '2026-06-30T00:00:00Z',
    };
    const retB: MonthlyReturnRecord = { ...retA, formType: 'form_b', returnMonth: 10 };
    const jobs: DashboardJob[] = [];

    expect(getIcegateFilename(retA)).toBe('WhForm-A-JUN-2026.xls');
    expect(getIcegateFilename(retB)).toBe('WhForm-B-OCT-2026.xls');

    const xmlA = buildIcegateWorkbookXml(retA, jobs);
    expect(xmlA).toContain('Rcpt_WH_goods_from_CSTM_Station');
    expect(xmlA).toContain('Sub_Form_for_Be');
    expect(xmlA).toContain('Removal_of_WH_goods_for_HC');

    const xmlB = buildIcegateWorkbookXml(retB, jobs);
    expect(xmlB).toContain('BEs_Expiring_following_month');
    expect(xmlB).toContain('Sub_table_for_BEs_expiring');
  });
});
