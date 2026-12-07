export type ExpenseCategory =
  | 'unloading_charges'
  | 'loading_charges'
  | 'union_labour'
  | 'other_charges';

export interface OrderExpenseItem {
  id?: string;
  operationType: 'unloading' | 'loading' | 'storage' | 'other';
  category: ExpenseCategory;
  description: string;
  amount: number;
  documentId?: string;
}

export interface OrderExpenseSummary {
  unloadingCharges: number;
  loadingCharges: number;
  unionLabourCharges: number;
  otherCharges: number;
  totalExpense: number;
}

/**
 * Automatically sum order expenses across unloading, loading, union labour, and other charges.
 */
export function calculateOrderExpenses(expenses: OrderExpenseItem[]): OrderExpenseSummary {
  let unloadingCharges = 0;
  let loadingCharges = 0;
  let unionLabourCharges = 0;
  let otherCharges = 0;

  for (const item of expenses) {
    const amt = Number(item.amount) || 0;
    if (amt < 0) continue;
    switch (item.category) {
      case 'unloading_charges':
        unloadingCharges += amt;
        break;
      case 'loading_charges':
        loadingCharges += amt;
        break;
      case 'union_labour':
        unionLabourCharges += amt;
        break;
      case 'other_charges':
        otherCharges += amt;
        break;
    }
  }

  return {
    unloadingCharges: Math.round(unloadingCharges * 100) / 100,
    loadingCharges: Math.round(loadingCharges * 100) / 100,
    unionLabourCharges: Math.round(unionLabourCharges * 100) / 100,
    otherCharges: Math.round(otherCharges * 100) / 100,
    totalExpense:
      Math.round((unloadingCharges + loadingCharges + unionLabourCharges + otherCharges) * 100) /
      100,
  };
}

export interface StandardOperationDocsState {
  operation: 'unloading' | 'loading';
  isSealed: boolean;
  cargoFrontPath: string;
  cargoRearPath: string;
  cargoLeftPath: string;
  cargoRightPath: string;
  cargoExtraPath?: string;
  vehiclePhotoPath: string;
  sealPhotoPath: string;
  sealExceptionPath: string;
  receiptPath: string;
  labelPath: string;
  unionBillPath?: string;
}

/**
 * Enforce standardised photo documentation + dynamic unloading/loading receipt & label rules.
 * Returns null when valid, or a clear error message explaining what is missing.
 */
export function validateOperationDocumentation(
  docs: StandardOperationDocsState
): string | null {
  if (!docs.cargoFrontPath) return 'Front-view cargo photograph is mandatory.';
  if (!docs.cargoRearPath) return 'Rear-view cargo photograph is mandatory.';
  if (!docs.cargoLeftPath) return 'Left-side cargo photograph is mandatory.';
  if (!docs.cargoRightPath) return 'Right-side cargo photograph is mandatory.';
  if (!docs.vehiclePhotoPath) return 'Vehicle photograph is mandatory.';

  if (docs.isSealed && !docs.sealPhotoPath) {
    return 'Seal photograph is mandatory for sealed cargo.';
  }
  if (!docs.isSealed && !docs.sealExceptionPath) {
    return 'Seal Discrepancy / Exception Report is mandatory when cargo arrives unsealed.';
  }

  if (docs.operation === 'unloading') {
    if (!docs.receiptPath) {
      return 'Receipt upload is mandatory for Unloading operations.';
    }
    if (!docs.labelPath) {
      return 'Label upload is mandatory for Unloading operations.';
    }
  }

  return null;
}

