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

const MONTHS_SHORT = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

const MONTHS_TITLE = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function escapeXml(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatIcegateDate(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const dd = String(d.getDate()).padStart(2, '0');
  const mmm = MONTHS_TITLE[d.getMonth()] ?? 'Jan';
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}-${mmm}-${yy}`;
}

interface IcegateSheet {
  name: string;
  headers: string[];
  rows: unknown[][];
}

function buildWorksheetXml(sheet: IcegateSheet): string {
  const allRows = [sheet.headers, ...sheet.rows];
  const rowsXml = allRows
    .map((cells, rowIdx) => {
      const cellsXml = cells
        .map((cell) => {
          const isNum = typeof cell === 'number' && !Number.isNaN(cell);
          const type = isNum ? 'Number' : 'String';
          const style = rowIdx === 0 ? ' ss:StyleID="hdr"' : '';
          return `<Cell${style}><Data ss:Type="${type}">${escapeXml(cell ?? '')}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cellsXml}</Row>`;
    })
    .join('');
  return `<Worksheet ss:Name="${escapeXml(sheet.name.slice(0, 31))}"><Table>${rowsXml}</Table></Worksheet>`;
}

export function getIcegateFilename(ret: MonthlyReturnRecord): string {
  const mmm = MONTHS_SHORT[(ret.returnMonth - 1 + 12) % 12] ?? 'JAN';
  const form = ret.formType === 'form_a' ? 'WhForm-A' : 'WhForm-B';
  return `${form}-${mmm}-${ret.returnYear}.xls`;
}

/**
 * Build multi-sheet Excel 2003 XML (.xls) matching official ICEGATE Form A / Form B templates.
 */
export function buildIcegateWorkbookXml(
  ret: MonthlyReturnRecord,
  jobs: DashboardJob[]
): string {
  const sheets: IcegateSheet[] =
    ret.formType === 'form_a'
      ? [
          {
            name: 'Rcpt_WH_goods_from_CSTM_Station',
            headers: [
              'Into Bond BE No.',
              'Into Bond BE DATE(DD-MMM-YY)',
              'Port Code of Import',
              'Bond No',
              'Bond Date(DD-MMM-YY)',
              'Date of order under section 60(1)(DD-MMM-YY)',
              'Registration no. of means of transport',
              'OTL No.',
            ],
            rows: jobs.map((j) => [
              j.boeNumber,
              formatIcegateDate(j.boeDate),
              'INTRV4',
              j.bondNumber || '',
              formatIcegateDate(j.boeDate),
              '',
              j.vehicleRegistration || '',
              j.otlNumber || '',
            ]),
          },
          {
            name: 'Rcpt_WH_goods_from_Another_WH',
            headers: [
              'Into Bond BE No.',
              'Into Bond BE DATE(DD-MMM-YY)',
              'Port Code of Import',
              'Bond No',
              'Bond Date(DD-MMM-YY)',
              'Date of order under section 60(1)(DD-MMM-YY)',
              'Warehouse Code of Supplier Warehouse',
              'Date of Permission under Section 67(DD-MMM-YY)',
              'Registration no. of means of transport',
              'OTL No.',
            ],
            rows: [],
          },
          {
            name: 'Sub_Form_for_Be',
            headers: [
              'Into Bond BE No.',
              'Into Bond BE DATE(DD-MMM-YY)',
              'No. of Packages',
              'Marks and Numbers on Packages',
              'Description of Goods',
              'Unit code',
              'Quantity (Weight/Volume/Numbers etc.)',
              'Assessable Value (INR) ',
              'Duty Assessed (INR)',
              'Quantity Advised',
              'Quantity Received',
              'Breakage/damage',
              'Shortage',
              'Receipt of warehoused goods from',
            ],
            rows: jobs.map((j) => [
              j.boeNumber,
              formatIcegateDate(j.boeDate),
              j.actualPackageCount ?? j.packages,
              j.assignedBin || '0',
              j.cargoDesc,
              'Kg',
              j.actualWeightKg ?? j.declaredWeightKg,
              '',
              '',
              j.declaredWeightKg,
              j.actualWeightKg ?? j.declaredWeightKg,
              0,
              Math.max(0, Number((j.declaredWeightKg - (j.actualWeightKg ?? j.declaredWeightKg)).toFixed(2))),
              'Customs Station',
            ]),
          },
          {
            name: 'Sample_drawn_by_gov_agencies',
            headers: [
              'Into Bond BE No.',
              'Into Bond BE DATE(DD-MMM-YY)',
              'Date of sample drawn',
              'Description of Sample',
              'Quantity (Weight/Volume/Numbers etc.)',
              'Unit Quantity Code (UQC)',
              'Purpose of Sampling',
            ],
            rows: [],
          },
          {
            name: 'Activities_under_section_64',
            headers: [
              'Into Bond BE No.',
              'Into Bond BE DATE(DD-MMM-YY)',
              'Date of activity',
              'Description',
              'Purpose',
            ],
            rows: [],
          },
          {
            name: 'Extension_of_warehousing_period',
            headers: [
              'Into Bond BE No.',
              'Into Bond BE DATE(DD-MMM-YY)',
              'Description of Goods',
              'Date of Expiry of Warehousing Goods',
              'Period extended up to',
            ],
            rows: [],
          },
          {
            name: 'Dtls_of_Bank_Guarantee_in_Month',
            headers: [
              'Into Bond BE No.',
              'Into Bond BE DATE(DD-MMM-YY)',
              'Description of Goods for which BG taken',
              'Amount of BG',
              'Date of Expiry of BG',
            ],
            rows: [],
          },
          {
            name: 'Dtls_of_relinquishment_in_mnth',
            headers: [
              'Into Bond BE No.',
              'Into Bond BE DATE(DD-MMM-YY)',
              'Description of Goods',
              'Available Quantity',
              'Quantity Relinquished',
            ],
            rows: [],
          },
          {
            name: 'Removal_of_WH_goods_for_HC',
            headers: [
              'Into Bond BE No.',
              'Into Bond BE DATE(DD-MMM-YY)',
              'Date of order under section 68(c)',
              'Description of goods removed',
              'Quantity of removal (Weight/ Volume/ Numbers etc.)',
              'Unit Code',
              'Assessable Value of goods removed(INR)',
              'Duty involved on Goods removed (INR) ',
              'Interest (INR)',
              'Balance quantity Available in w/h Against into-bond BE',
              'Remarks, if Any',
            ],
            rows: jobs
              .filter((j) => j.removalType === 'home_consumption')
              .map((j) => [
                j.boeNumber,
                formatIcegateDate(j.boeDate),
                '',
                j.cargoDesc,
                j.pickedActualWeightKg ?? j.requestedWeightKg ?? 0,
                'Kg',
                '',
                '',
                0,
                j.availableWeightKg ?? 0,
                j.outpassNumber || 'NA',
              ]),
          },
          {
            name: 'Removal_of_WH_goods_for_exp',
            headers: [
              'Into Bond BE No.',
              'Into Bond BE DATE(DD-MMM-YY)',
              'SB No.',
              'SB Date',
              'Date of order under section 69(1)(c)',
              'Description of goods removed',
              'Quantity of removal (Weight/ Volume/ Numbers etc.)',
              'Unit Code',
              'Assessable Value of goods removed(INR)',
              'Duty involved on Goods removed (INR) ',
              'Interest (INR)',
              'Balance quantity Available in w/h Against into-bond BE',
              'Remarks, if Any',
            ],
            rows: jobs
              .filter((j) => j.removalType === 're_export')
              .map((j) => [
                j.boeNumber,
                formatIcegateDate(j.boeDate),
                '',
                '',
                '',
                j.cargoDesc,
                j.pickedActualWeightKg ?? j.requestedWeightKg ?? 0,
                'Kg',
                '',
                '',
                0,
                j.availableWeightKg ?? 0,
                j.outpassNumber || 'NA',
              ]),
          },
          {
            name: 'Rmvl_of_WH_goods_for_anthr_WH',
            headers: [
              'Into Bond BE No.',
              'Into Bond BE DATE(DD-MMM-YY)',
              'Date of order under section 67',
              'Code of Destination Warehouse',
              'Description of goods removed',
              'Quantity of removal (Weight/ Volume/ Numbers etc.)',
              'Unit Code',
              'Assessable Value of goods removed(INR)',
              'Duty involved on Goods removed (INR) ',
              'Interest (INR)',
              'Balance quantity Available in w/h Against into-bond BE',
              'Remarks, if Any',
            ],
            rows: jobs
              .filter((j) => j.removalType === 'warehouse_transfer')
              .map((j) => [
                j.boeNumber,
                formatIcegateDate(j.boeDate),
                '',
                '',
                j.cargoDesc,
                j.pickedActualWeightKg ?? j.requestedWeightKg ?? 0,
                'Kg',
                '',
                '',
                0,
                j.availableWeightKg ?? 0,
                j.outpassNumber || 'NA',
              ]),
          },
          {
            name: 'Removal_dtl_during_month,if any',
            headers: [
              'Into Bond BE No.',
              'Into Bond BE DATE(DD-MMM-YY)',
              'Description of Goods',
              'Quantity Removed',
              'Date of Removal',
              'Duty',
              'Interest',
              'Reason for Removal',
            ],
            rows: jobs
              .filter((j) => Boolean(j.removalType))
              .map((j) => [
                j.boeNumber,
                formatIcegateDate(j.boeDate),
                j.cargoDesc,
                j.pickedActualWeightKg ?? j.requestedWeightKg ?? 0,
                formatIcegateDate(j.requestedEtd),
                '',
                0,
                j.removalType || '',
              ]),
          },
        ]
      : [
          {
            name: 'BEs_Expiring_following_month',
            headers: [
              'BE No.',
              'Date(DD-MMM-YY)',
              'Port Code of Import',
              'Bond No',
              'Bond Date(DD-MMM-YY)',
              'Date of order under section 60(1)(DD-MMM-YY)',
              'Remarks',
            ],
            rows: jobs
              .filter((j) => j.status !== 'Gate Out Closed')
              .map((j) => [
                j.boeNumber,
                formatIcegateDate(j.boeDate),
                'INTRV4',
                j.bondNumber || '',
                formatIcegateDate(j.boeDate),
                '',
                j.status,
              ]),
          },
          {
            name: 'Sub_table_for_BEs_expiring',
            headers: [
              'BE No.',
              'Date(DD-MMM-YY)',
              'Line-Item no. of the Warehousing BE',
              'Description of Goods',
              'Unit code',
              'Quantity',
              'Assessable Value (INR)',
              'Date of order under section 60(1)(DD-MMM-YY)',
              'Date of expiry of initial Bonding Period(DD-MMM-YY)',
              'Date of expiry of extended period(DD-MMM-YY)',
              'Amount of Bank Guarantee (INR)',
              'Remarks',
            ],
            rows: jobs
              .filter((j) => j.status !== 'Gate Out Closed')
              .map((j, idx) => [
                j.boeNumber,
                formatIcegateDate(j.boeDate),
                idx + 1,
                j.cargoDesc,
                'Kg',
                j.availableWeightKg ?? j.actualWeightKg ?? j.declaredWeightKg,
                '',
                '',
                '',
                '',
                '',
                j.assignedBin || j.status,
              ]),
          },
        ];

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="hdr"><Font ss:Bold="1"/><Interior ss:Color="#F2F2F2" ss:Pattern="Solid"/></Style>
 </Styles>
 ${sheets.map(buildWorksheetXml).join('\n ')}
</Workbook>`;
}
