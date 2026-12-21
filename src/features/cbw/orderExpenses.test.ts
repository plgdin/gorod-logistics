import { describe, expect, it } from 'vitest';
import {
  calculateOrderExpenses,
  validateOperationDocumentation,
  type StandardOperationDocsState,
} from './orderExpenses';

describe('calculateOrderExpenses', () => {
  it('sums unloading, union labour, loading, and other charges automatically', () => {
    const summary = calculateOrderExpenses([
      { operationType: 'unloading', category: 'unloading_charges', description: 'Unloading', amount: 2000 },
      { operationType: 'unloading', category: 'union_labour', description: 'Union Bill #1', amount: 1500 },
      { operationType: 'unloading', category: 'other_charges', description: 'Forklift', amount: 500 },
    ]);
    expect(summary.unloadingCharges).toBe(2000);
    expect(summary.unionLabourCharges).toBe(1500);
    expect(summary.otherCharges).toBe(500);
    expect(summary.totalExpense).toBe(4000);
  });
});

describe('validateOperationDocumentation', () => {
  const baseDocs: StandardOperationDocsState = {
    operation: 'unloading',
    isSealed: true,
    cargoFrontPath: 'f.jpg',
    cargoRearPath: 'r.jpg',
    cargoLeftPath: 'l.jpg',
    cargoRightPath: 'ri.jpg',
    vehiclePhotoPath: 'v.jpg',
    sealPhotoPath: 's.jpg',
    sealExceptionPath: '',
    receiptPath: 'rec.pdf',
    labelPath: 'lbl.pdf',
  };

  it('passes when unloading has all 4 cargo photos, vehicle, seal, receipt, and label', () => {
    expect(validateOperationDocumentation(baseDocs)).toBeNull();
  });

  it('requires label (not receipt) for unloading, and makes label optional for loading', () => {
    expect(
      validateOperationDocumentation({ ...baseDocs, operation: 'unloading', receiptPath: '' })
    ).toBeNull();
    expect(
      validateOperationDocumentation({ ...baseDocs, operation: 'unloading', labelPath: '' })
    ).toContain('Label upload is mandatory');

    expect(
      validateOperationDocumentation({
        ...baseDocs,
        operation: 'loading',
        receiptPath: '',
        labelPath: '',
      })
    ).toBeNull();
  });

  it('requires Seal Discrepancy / Exception Report when cargo is unsealed', () => {
    expect(
      validateOperationDocumentation({
        ...baseDocs,
        isSealed: false,
        sealPhotoPath: '',
        sealExceptionPath: '',
      })
    ).toContain('Seal Discrepancy / Exception Report');

    expect(
      validateOperationDocumentation({
        ...baseDocs,
        isSealed: false,
        sealPhotoPath: '',
        sealExceptionPath: 'exception.pdf',
      })
    ).toBeNull();
  });
});

