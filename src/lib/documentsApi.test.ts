import { describe, expect, it } from 'vitest';
import { parseExtractedCustomsText } from './documentsApi';

describe('parseExtractedCustomsText', () => {
  it('extracts BOE, IEC, importer, cargo, packages, and gross weight', () => {
    const sample = `
      Importer Name: Malabar Marine Exports Ltd
      IEC Code: 0801001234
      Bill of Entry No: BOE-9081245
      BOE Date: 12/05/2026
      Description of Goods: Cold Chain Industrial Compressor Units
      No. of Packages: 24
      Gross Weight (kg): 4,800.50
    `;
    const result = parseExtractedCustomsText(sample);
    expect(result.customerName).toBe('Malabar Marine Exports Ltd');
    expect(result.iecCode).toBe('0801001234');
    expect(result.boeNumber).toBe('BOE-9081245');
    expect(result.boeDate).toBe('2026-05-12');
    expect(result.cargoDesc).toBe('Cold Chain Industrial Compressor Units');
    expect(result.packages).toBe(24);
    expect(result.declaredWeightKg).toBe(4800.5);
  });

  it('extracts removal clearance references (OOC, LEO, Shipping Bill, Form A)', () => {
    const sample = `
      Shipping Bill No: SB-772109
      LEO Number: LEO-2026-991
      OOC No: OOC-55412
      Form A Ref: FORMA-67-88
    `;
    const result = parseExtractedCustomsText(sample);
    expect(result.shippingBillNumber).toBe('SB-772109');
    expect(result.leoNumber).toBe('LEO-2026-991');
    expect(result.oocNumber).toBe('OOC-55412');
    expect(result.formANumber).toBe('FORMA-67-88');
  });
});

