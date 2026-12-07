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

  it('extracts fields from Indian Customs ICEGATE Warehouse BOE layout', () => {
    const icegateSample = `
      Port Code BE No BE Date BE Type
      INTRV4 9364425 19/05/2026 W
      IEC/Br 0513057994/5 OOC COPY
      TYPE INV ITEM CONT
      Nos 1 79 0
      PKG 1 G.WT (KGS) 66 BE1220620261816
      1.IMPORTER NAME & ADDRESS 2.CB NAME M/S CLASSIC INDIA LOGISTICS
      AI ENGINEERING SERVICE LTD 3.AEO
      NEAR INTERNATIONAL AIRPORT
      CHAKKAI
      TRIVANDRUM KERALA
      695007
      AD CODE 6390009
      1.BCD 2.ACD 3.SWS 18.TOT.ASS VAL
      147411.7 0 16383.1 5702835
      1.IGM NO 2.IGM DATE 3.INW DATE 4.GIGMNO 5.GIGMDT 6.MAWB NO 7.DATE
      3050641 14/05/2026 14/05/2026 0 17625105640 11/05/2026
      E. BOND DETAILS
      2002625677 RE 5702835 0
      2002625674 WH 1575575 0
      4.WH CODE
      TRV1U001
      1.S.NO 2.INVOICE NO 3.INV. AMT 4.CUR
      1 77086 49482.11 USD
      OOC NO. 2071547931
      G : WBE - WareHouse BE; I : OOC - Out of Charge
      1 73181500 BOLT PN BACB30NN3K4 FOR AIESL FOR MRO ACTIVITY 1.000000 50.000000 NOS 50.00
      2 73079990 P/NO.: COLLAR S PN BACC30M6 FOR AIESL FOR MRO ACTIVITY 14.500000 16.000000 NOS 232.00
      3 90261090 TANK UNIT PN 20200-0313 FOR AIESL FOR MRO ACTIVITY 3825.000000 1.000000 PCS 3825.00
    `;
    const result = parseExtractedCustomsText(icegateSample);
    expect(result.boeNumber).toBe('9364425');
    expect(result.boeDate).toBe('2026-05-19');
    expect(result.iecCode).toBe('0513057994');
    expect(result.bondNumber).toBe('2002625674');
    expect(result.portCode).toBe('INTRV4');
    expect(result.warehouseCode).toBe('TRV1U001');
    expect(result.chaName).toBe('M/S CLASSIC INDIA LOGISTICS');
    expect(result.igmNumber).toBe('3050641');
    expect(result.mawbNumber).toBe('17625105640');
    expect(result.invoiceNumber).toBe('77086 (49482.11 USD)');
    expect(result.assessableValueInr).toBe('5702835');
    expect(result.customerName).toBe('AI ENGINEERING SERVICE LTD');
    expect(result.addressLine).toContain('NEAR INTERNATIONAL AIRPORT');
    expect(result.city).toBe('TRIVANDRUM');
    expect(result.packages).toBe(1);
    expect(result.declaredWeightKg).toBe(66);
    expect(result.oocNumber).toBe('2071547931');
    expect(result.cargoDesc).toContain('MRO Spares (79 items):');
    expect(result.cargoDesc).toContain('Bolt');
    expect(result.cargoDesc).toContain('Collar');
  });
});

