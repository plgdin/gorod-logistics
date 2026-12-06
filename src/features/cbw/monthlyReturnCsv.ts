import type { DashboardJob, MonthlyReturnRecord } from '../../lib/jobsApi';

/** Escape a single cell value for RFC-4180 CSV compatibility. */
export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function csvRow(cells: unknown[]): string {
  return cells.map(escapeCsvCell).join(',');
}

/**
 * Build an Excel-ready UTF-8 CSV report for ICEGATE Form A or Form B.
 */
export function buildMonthlyReturnCsv(
  ret: MonthlyReturnRecord,
  jobs: DashboardJob[]
): string {
  const period = `${ret.returnYear}-${String(ret.returnMonth).padStart(2, '0')}`;
  const formLabel =
    ret.formType === 'form_a' ? 'FORM A (Monthly Movements)' : 'FORM B (Expiring Bonds)';
  const lines: string[] = [];

  lines.push(csvRow(['ICEGATE Monthly Warehouse Return', formLabel]));
  lines.push(csvRow(['Period', period]));
  lines.push(csvRow(['Status', ret.status]));
  lines.push(csvRow(['Warehouse Keeper Approved', ret.warehouseKeeperApproved ? 'Yes' : 'No']));
  lines.push(csvRow(['ICEGATE Ack Number', ret.icegateAckNumber ?? '']));
  lines.push(csvRow(['Filed At', ret.filedAt ?? '']));
  lines.push('');

  lines.push(csvRow(['Compiled Summary Metric', 'Value']));
  for (const [key, val] of Object.entries(ret.summaryData ?? {})) {
    lines.push(csvRow([key, typeof val === 'object' && val !== null ? JSON.stringify(val) : val]));
  }
  lines.push('');

  if (ret.formType === 'form_a') {
    lines.push(
      csvRow([
        'Job Number',
        'BOE Number',
        'BOE Date',
        'Bond Number',
        'Customer',
        'Cargo Description',
        'Packages',
        'Declared Weight (kg)',
        'Actual Weight (kg)',
        'Available Packages',
        'Available Weight (kg)',
        'Assigned Bin',
        'Status',
        'Open Removals',
        'Handling Activities',
      ])
    );
    for (const job of jobs) {
      lines.push(
        csvRow([
          job.jobNumber,
          job.boeNumber,
          job.boeDate,
          job.bondNumber ?? '',
          job.customerName,
          job.cargoDesc,
          job.packages,
          job.declaredWeightKg,
          job.actualWeightKg ?? '',
          job.availablePackageCount ?? '',
          job.availableWeightKg ?? '',
          job.assignedBin ?? '',
          job.status,
          job.openRemovalCount ?? 0,
          job.handlingCount ?? 0,
        ])
      );
    }
  } else {
    const activeBondedJobs = jobs.filter((j) => j.status !== 'Gate Out Closed');

    lines.push(
      csvRow([
        'Job Number',
        'BOE Number',
        'BOE Date',
        'Bond Number',
        'Customer',
        'Cargo Description',
        'Packages',
        'Available Packages',
        'Actual Weight (kg)',
        'Available Weight (kg)',
        'Assigned Bin',
        'Status',
      ])
    );
    for (const job of activeBondedJobs) {
      lines.push(
        csvRow([
          job.jobNumber,
          job.boeNumber,
          job.boeDate,
          job.bondNumber ?? '',
          job.customerName,
          job.cargoDesc,
          job.packages,
          job.availablePackageCount ?? '',
          job.actualWeightKg ?? '',
          job.availableWeightKg ?? '',
          job.assignedBin ?? '',
          job.status,
        ])
      );
    }
  }

  return `\uFEFF${lines.join('\r\n')}`;
}
