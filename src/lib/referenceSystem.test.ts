import { describe, expect, it } from 'vitest';
import {
  buildMasterReference,
  generatePackageBarcodes,
  parsePackageBarcode,
} from './referenceSystem';

describe('referenceSystem', () => {
  it('builds unified master reference GL-WH1-XXXX-JOB-FY', () => {
    expect(buildMasterReference('1234', 1, 2026)).toBe('GL-WH1-1234-001-2026');
    expect(buildMasterReference('42', '089', 2026)).toBe('GL-WH1-0042-089-2026');
  });

  it('generates sequential package barcodes keeping master reference intact', () => {
    const ref = buildMasterReference('1234', 1, 2026);
    const barcodes = generatePackageBarcodes(ref, 10);
    expect(barcodes).toHaveLength(10);
    expect(barcodes[0]).toBe('GL-WH1-1234-001-2026-1');
    expect(barcodes[9]).toBe('GL-WH1-1234-001-2026-10');
  });

  it('parses scanned package barcode back to masterRef and package index', () => {
    expect(parsePackageBarcode('GL-WH1-1234-001-2026-4')).toEqual({
      masterRef: 'GL-WH1-1234-001-2026',
      packageIndex: 4,
    });
  });
});

