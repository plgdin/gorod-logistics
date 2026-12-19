export interface PackageDimensionInput {
  index: number;
  type: 'box' | 'piece' | 'sack';
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  weightKg?: number;
}

/** Generate a 4-digit customer code (1000-9999). */
export function generateFourDigitCustomerId(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

/**
 * Build unified master reference: GL-WH1-XXXX-JOB-FY
 */
export function buildMasterReference(
  customerCode: string,
  jobSeq: number | string,
  year: number = new Date().getFullYear()
): string {
  const cust = String(customerCode || '0000')
    .replace(/\D/g, '')
    .padStart(4, '0')
    .slice(0, 4);
  const job = String(jobSeq || '001').padStart(3, '0');
  const fy = String(year);
  return `GL-WH1-${cust}-${job}-${fy}`;
}

/**
 * Generate sequential package barcodes preserving the unified master reference.
 * Example: GL-WH1-1234-001-2026-1 .. GL-WH1-1234-001-2026-10
 */
export function generatePackageBarcodes(
  masterRef: string,
  totalPackages: number
): string[] {
  const count = Math.max(0, Math.floor(totalPackages));
  const list: string[] = [];
  for (let i = 1; i <= count; i++) {
    list.push(`${masterRef}-${i}`);
  }
  return list;
}

/**
 * Extract master reference and optional package index from a scanned barcode.
 */
export function parsePackageBarcode(scanned: string): {
  masterRef: string;
  packageIndex?: number;
} {
  const clean = scanned.trim().toUpperCase();
  const match = clean.match(/^(GL-WH1-\d{4}-[A-Z0-9]+-\d{4})(?:-(\d+))?$/);
  if (!match) {
    return { masterRef: clean };
  }
  return {
    masterRef: match[1],
    packageIndex: match[2] ? Number(match[2]) : undefined,
  };
}

