import React, { useState } from 'react';
import { Camera, CheckCircle2, FileUp, ShieldAlert } from 'lucide-react';
import { uploadCbwDocument } from '../../lib/documentsApi';
import {
  addOrderExpense,
  recordJobDocument,
  type JobDocCategory,
} from '../../lib/jobsApi';
import { formatCurrency } from '../../lib/format';
import {
  calculateOrderExpenses,
  type StandardOperationDocsState,
} from './orderExpenses';

export interface OperationExpenseInputs {
  operationCharges: string;
  unionLabourAmount: string;
  otherCharges: string;
  otherDescription: string;
}

interface UploadSlotProps {
  label: string;
  required?: boolean;
  uploadedName?: string;
  accept?: string;
  busy?: boolean;
  onSelect: (file: File) => void;
}

const UploadSlot: React.FC<UploadSlotProps> = ({
  label,
  required,
  uploadedName,
  accept = 'image/*,.pdf',
  busy,
  onSelect,
}) => (
  <label
    className={`flex cursor-pointer items-center justify-between gap-2 rounded-[4px] border px-2.5 py-2 text-xs transition-colors ${
      uploadedName
        ? 'border-[#191919] bg-[#F2F2F2] text-[#191919]'
        : 'border-dashed border-[#C1C1C1] bg-white text-[#5A5A5A] hover:border-[#191919]'
    }`}
  >
    <span className="truncate font-medium">
      {label}
      {required && <span className="text-[#852929]"> *</span>}
    </span>
    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-semibold">
      {uploadedName ? (
        <>
          <CheckCircle2 className="h-3.5 w-3.5 text-[#191919]" />
          <span className="max-w-[90px] truncate">{uploadedName}</span>
        </>
      ) : (
        <>
          <Camera className="h-3.5 w-3.5" />
          <span>{busy ? '…' : 'Upload'}</span>
        </>
      )}
    </span>
    <input
      type="file"
      accept={accept}
      className="hidden"
      disabled={busy}
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) onSelect(f);
      }}
    />
  </label>
);

interface StandardOperationDocsSectionProps {
  jobId: string;
  operation: 'unloading' | 'loading';
  docs: StandardOperationDocsState;
  onDocsChange: React.Dispatch<React.SetStateAction<StandardOperationDocsState>>;
  expenses: OperationExpenseInputs;
  onExpensesChange: React.Dispatch<React.SetStateAction<OperationExpenseInputs>>;
  onError: (msg: string) => void;
}

export const StandardOperationDocsSection: React.FC<StandardOperationDocsSectionProps> = ({
  jobId,
  operation,
  docs,
  onDocsChange,
  expenses,
  onExpensesChange,
  onError,
}) => {
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [fileNames, setFileNames] = useState<Record<string, string>>({});

  const isUnloading = operation === 'unloading';

  const handleUpload = async (
    key: keyof StandardOperationDocsState,
    category: JobDocCategory,
    file: File
  ) => {
    setUploadingKey(key);
    try {
      const uploaded = await uploadCbwDocument(file, `jobs/${jobId}/${operation}`, category);
      onDocsChange((prev) => ({ ...prev, [key]: uploaded.path }));
      setFileNames((prev) => ({ ...prev, [key]: file.name }));
    } catch (err) {
      onError(err instanceof Error ? err.message : `Failed to upload ${file.name}`);
    } finally {
      setUploadingKey(null);
    }
  };

  const liveSummary = calculateOrderExpenses([
    {
      operationType: operation,
      category: isUnloading ? 'unloading_charges' : 'loading_charges',
      description: isUnloading ? 'Unloading charges' : 'Loading charges',
      amount: Number(expenses.operationCharges) || 0,
    },
    {
      operationType: operation,
      category: 'union_labour',
      description: 'Union labour charges',
      amount: Number(expenses.unionLabourAmount) || 0,
    },
    {
      operationType: operation,
      category: 'other_charges',
      description: expenses.otherDescription || 'Other charges',
      amount: Number(expenses.otherCharges) || 0,
    },
  ]);

  return (
    <div className="space-y-3 rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-semibold text-[#191919]">
          Mandatory Cargo, Seal &amp; Vehicle Documentation
        </div>
        <div className="inline-flex rounded-[4px] border border-[#C1C1C1] bg-white p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => onDocsChange((p) => ({ ...p, isSealed: true }))}
            className={`cursor-pointer rounded-[3px] px-2.5 py-1 ${
              docs.isSealed ? 'bg-[#191919] text-white' : 'text-[#5A5A5A]'
            }`}
          >
            Sealed Cargo
          </button>
          <button
            type="button"
            onClick={() => onDocsChange((p) => ({ ...p, isSealed: false }))}
            className={`cursor-pointer rounded-[3px] px-2.5 py-1 ${
              !docs.isSealed ? 'bg-[#852929] text-white' : 'text-[#5A5A5A]'
            }`}
          >
            Unsealed Cargo
          </button>
        </div>
      </div>

      {/* A. 4-View Cargo Photos */}
      <div>
        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5A5A5A]">
          Cargo Photographs (All 4 Views Mandatory)
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <UploadSlot
            label="Front View"
            required
            accept="image/*"
            uploadedName={fileNames.cargoFrontPath}
            busy={uploadingKey === 'cargoFrontPath'}
            onSelect={(f) => void handleUpload('cargoFrontPath', 'cargo_photo_front', f)}
          />
          <UploadSlot
            label="Rear View"
            required
            accept="image/*"
            uploadedName={fileNames.cargoRearPath}
            busy={uploadingKey === 'cargoRearPath'}
            onSelect={(f) => void handleUpload('cargoRearPath', 'cargo_photo_rear', f)}
          />
          <UploadSlot
            label="Left-Side View"
            required
            accept="image/*"
            uploadedName={fileNames.cargoLeftPath}
            busy={uploadingKey === 'cargoLeftPath'}
            onSelect={(f) => void handleUpload('cargoLeftPath', 'cargo_photo_left', f)}
          />
          <UploadSlot
            label="Right-Side View"
            required
            accept="image/*"
            uploadedName={fileNames.cargoRightPath}
            busy={uploadingKey === 'cargoRightPath'}
            onSelect={(f) => void handleUpload('cargoRightPath', 'cargo_photo_right', f)}
          />
          <UploadSlot
            label="Additional Condition View (Optional)"
            accept="image/*"
            uploadedName={fileNames.cargoExtraPath}
            busy={uploadingKey === 'cargoExtraPath'}
            onSelect={(f) => void handleUpload('cargoExtraPath', 'cargo_photo_extra', f)}
          />
          <UploadSlot
            label="Vehicle Identification Photo"
            required
            accept="image/*"
            uploadedName={fileNames.vehiclePhotoPath}
            busy={uploadingKey === 'vehiclePhotoPath'}
            onSelect={(f) => void handleUpload('vehiclePhotoPath', 'vehicle_photo', f)}
          />
        </div>
      </div>

      {/* B & D. Seal Photo or Mandatory Unsealed Exception Report */}
      {docs.isSealed ? (
        <UploadSlot
          label="Seal / OTL Photograph"
          required
          accept="image/*"
          uploadedName={fileNames.sealPhotoPath}
          busy={uploadingKey === 'sealPhotoPath'}
          onSelect={(f) => void handleUpload('sealPhotoPath', 'seal_photo', f)}
        />
      ) : (
        <div className="space-y-2 rounded-[4px] border border-[#852929] bg-[#F4E9E9] p-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#852929]">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>
              Unsealed Cargo: Seal Discrepancy / Exception Report is mandatory before proceeding.
            </span>
          </div>
          <UploadSlot
            label="Seal Discrepancy / Exception Report (PDF/Image)"
            required
            uploadedName={fileNames.sealExceptionPath}
            busy={uploadingKey === 'sealExceptionPath'}
            onSelect={(f) => void handleUpload('sealExceptionPath', 'seal_exception', f)}
          />
        </div>
      )}

      {/* 6. Dynamic Receipt & Label Rules */}
      <div>
        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5A5A5A]">
          {isUnloading
            ? 'Unloading Documents (Receipt & Label Mandatory)'
            : 'Loading Documents (Receipt & Label Optional)'}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <UploadSlot
            label="Operation Receipt"
            required={isUnloading}
            uploadedName={fileNames.receiptPath}
            busy={uploadingKey === 'receiptPath'}
            onSelect={(f) => void handleUpload('receiptPath', 'receipt', f)}
          />
          <UploadSlot
            label="Cargo Label"
            required={isUnloading}
            uploadedName={fileNames.labelPath}
            busy={uploadingKey === 'labelPath'}
            onSelect={(f) => void handleUpload('labelPath', 'label', f)}
          />
          <UploadSlot
            label="Union Labour Bill"
            uploadedName={fileNames.unionBillPath}
            busy={uploadingKey === 'unionBillPath'}
            onSelect={(f) => void handleUpload('unionBillPath', 'union_bill', f)}
          />
        </div>
      </div>

      {/* 8. Automated Operation Expense Capture */}
      <div className="rounded-[4px] border border-[#D8D8D8] bg-white p-3">
        <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#191919]">
          <span className="inline-flex items-center gap-1.5">
            <FileUp className="h-3.5 w-3.5 text-[#852929]" />
            <span>Operational &amp; Union Expenses (Auto-Calculated)</span>
          </span>
          <span className="font-mono text-[#852929]">
            Total: {formatCurrency(liveSummary.totalExpense)}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#5A5A5A]">
              {isUnloading ? 'Unloading Charges (₹)' : 'Loading Charges (₹)'}
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={expenses.operationCharges}
              onChange={(e) =>
                onExpensesChange((p) => ({ ...p, operationCharges: e.target.value }))
              }
              placeholder="0"
              className="h-9 w-full rounded-[4px] border border-[#C1C1C1] px-2.5 font-mono text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#5A5A5A]">
              Union Labour Charges (₹)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={expenses.unionLabourAmount}
              onChange={(e) =>
                onExpensesChange((p) => ({ ...p, unionLabourAmount: e.target.value }))
              }
              placeholder="0"
              className="h-9 w-full rounded-[4px] border border-[#C1C1C1] px-2.5 font-mono text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#5A5A5A]">
              Other Charges (₹)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={expenses.otherCharges}
              onChange={(e) =>
                onExpensesChange((p) => ({ ...p, otherCharges: e.target.value }))
              }
              placeholder="0"
              className="h-9 w-full rounded-[4px] border border-[#C1C1C1] px-2.5 font-mono text-xs"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Persist all uploaded documents + linked expenses into job_documents and order_expenses.
 */
export async function persistOperationDocsAndExpenses(
  jobId: string,
  operation: 'unloading' | 'loading',
  docs: StandardOperationDocsState,
  expenses: OperationExpenseInputs
): Promise<void> {
  const entries: Array<{ category: JobDocCategory; path?: string; name: string }> = [
    { category: 'cargo_photo_front', path: docs.cargoFrontPath, name: 'Cargo Front View' },
    { category: 'cargo_photo_rear', path: docs.cargoRearPath, name: 'Cargo Rear View' },
    { category: 'cargo_photo_left', path: docs.cargoLeftPath, name: 'Cargo Left View' },
    { category: 'cargo_photo_right', path: docs.cargoRightPath, name: 'Cargo Right View' },
    { category: 'cargo_photo_extra', path: docs.cargoExtraPath, name: 'Cargo Extra View' },
    { category: 'vehicle_photo', path: docs.vehiclePhotoPath, name: 'Vehicle Photo' },
    { category: 'seal_photo', path: docs.sealPhotoPath, name: 'Seal Photo' },
    { category: 'seal_exception', path: docs.sealExceptionPath, name: 'Seal Discrepancy Report' },
    { category: 'receipt', path: docs.receiptPath, name: `${operation} Receipt` },
    { category: 'label', path: docs.labelPath, name: `${operation} Label` },
    { category: 'union_bill', path: docs.unionBillPath, name: 'Union Labour Bill' },
  ];

  let receiptDocId: string | undefined;
  let unionDocId: string | undefined;

  for (const item of entries) {
    if (!item.path) continue;
    const docId = await recordJobDocument({
      jobId,
      operationType: operation,
      docCategory: item.category,
      filePath: item.path,
      fileName: item.path.split('/').pop() || item.name,
    });
    if (item.category === 'receipt') receiptDocId = docId;
    if (item.category === 'union_bill') unionDocId = docId;
  }

  const opAmt = Number(expenses.operationCharges) || 0;
  if (opAmt > 0) {
    await addOrderExpense({
      jobId,
      operationType: operation,
      category: operation === 'unloading' ? 'unloading_charges' : 'loading_charges',
      description: operation === 'unloading' ? 'Unloading charges' : 'Loading charges',
      amount: opAmt,
      documentId: receiptDocId,
    });
  }

  const unionAmt = Number(expenses.unionLabourAmount) || 0;
  if (unionAmt > 0) {
    await addOrderExpense({
      jobId,
      operationType: operation,
      category: 'union_labour',
      description: 'Union labour charges',
      amount: unionAmt,
      documentId: unionDocId,
    });
  }

  const otherAmt = Number(expenses.otherCharges) || 0;
  if (otherAmt > 0) {
    await addOrderExpense({
      jobId,
      operationType: operation,
      category: 'other_charges',
      description: expenses.otherDescription.trim() || 'Other operational charges',
      amount: otherAmt,
      documentId: receiptDocId,
    });
  }
}

