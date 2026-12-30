import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileUp,
  Plus,
  ShieldAlert,
  X,
} from 'lucide-react';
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

export interface BillLineItem {
  id: string;
  name: string;
  amount: string;
}

export interface OperationExpenseInputs {
  operationCharges: string;
  unionLabourAmount: string;
  otherCharges: string;
  otherDescription: string;
  billItems?: BillLineItem[];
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
  const [billFileNames, setBillFileNames] = useState<Record<string, string>>({});
  const [showItemizedBills, setShowItemizedBills] = useState(
    Boolean(expenses.billItems && expenses.billItems.length > 0)
  );

  const isUnloading = operation === 'unloading';
  const billPaths = docs.unionBillPaths ?? (docs.unionBillPath ? [docs.unionBillPath] : []);
  const billItems = expenses.billItems ?? [];
  const labelFor = (key: keyof StandardOperationDocsState): string | undefined => {
    if (fileNames[key]) return fileNames[key];
    const p = docs[key];
    return typeof p === 'string' && p ? p.split('/').pop() || 'Uploaded' : undefined;
  };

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

  const handleUploadBills = async (files: FileList) => {
    if (files.length === 0) return;
    setUploadingKey('unionBillPaths');
    try {
      const addedPaths: string[] = [];
      const addedNames: Record<string, string> = {};
      for (const file of Array.from(files)) {
        const uploaded = await uploadCbwDocument(file, `jobs/${jobId}/${operation}`, 'union_bill');
        addedPaths.push(uploaded.path);
        addedNames[uploaded.path] = file.name;
      }
      onDocsChange((prev) => {
        const current = prev.unionBillPaths ?? (prev.unionBillPath ? [prev.unionBillPath] : []);
        const next = [...current, ...addedPaths];
        return { ...prev, unionBillPaths: next, unionBillPath: next[0] || '' };
      });
      setBillFileNames((prev) => ({ ...prev, ...addedNames }));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to upload bill photo.');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleRemoveBill = (pathToRemove: string) => {
    onDocsChange((prev) => {
      const current = prev.unionBillPaths ?? (prev.unionBillPath ? [prev.unionBillPath] : []);
      const next = current.filter((p) => p !== pathToRemove);
      return { ...prev, unionBillPaths: next, unionBillPath: next[0] || '' };
    });
    setBillFileNames((prev) => {
      const next = { ...prev };
      delete next[pathToRemove];
      return next;
    });
  };

  const addBillRow = () => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setShowItemizedBills(true);
    onExpensesChange((prev) => ({
      ...prev,
      billItems: [...(prev.billItems ?? []), { id, name: '', amount: '' }],
    }));
  };

  const updateBillRow = (id: string, patch: Partial<Pick<BillLineItem, 'name' | 'amount'>>) => {
    onExpensesChange((prev) => ({
      ...prev,
      billItems: (prev.billItems ?? []).map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  };

  const removeBillRow = (id: string) => {
    onExpensesChange((prev) => ({
      ...prev,
      billItems: (prev.billItems ?? []).filter((item) => item.id !== id),
    }));
  };

  const hasItemizedBills = billItems.length > 0;
  const hasFilledBillItems = billItems.some(
    (item) => item.name.trim() !== '' || (Number(item.amount) || 0) > 0
  );
  const itemizedTotal = billItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const liveSummary = calculateOrderExpenses(
    hasFilledBillItems
      ? billItems.map((item) => ({
          operationType: operation,
          category: 'union_labour' as const,
          description: item.name || 'Bill',
          amount: Number(item.amount) || 0,
        }))
      : [
          {
            operationType: operation,
            category: 'union_labour',
            description: 'Total Bill',
            amount: Number(expenses.unionLabourAmount) || 0,
          },
        ]
  );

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
            uploadedName={labelFor('cargoFrontPath')}
            busy={uploadingKey === 'cargoFrontPath'}
            onSelect={(f) => void handleUpload('cargoFrontPath', 'cargo_photo_front', f)}
          />
          <UploadSlot
            label="Rear View"
            required
            accept="image/*"
            uploadedName={labelFor('cargoRearPath')}
            busy={uploadingKey === 'cargoRearPath'}
            onSelect={(f) => void handleUpload('cargoRearPath', 'cargo_photo_rear', f)}
          />
          <UploadSlot
            label="Left-Side View"
            required
            accept="image/*"
            uploadedName={labelFor('cargoLeftPath')}
            busy={uploadingKey === 'cargoLeftPath'}
            onSelect={(f) => void handleUpload('cargoLeftPath', 'cargo_photo_left', f)}
          />
          <UploadSlot
            label="Right-Side View"
            required
            accept="image/*"
            uploadedName={labelFor('cargoRightPath')}
            busy={uploadingKey === 'cargoRightPath'}
            onSelect={(f) => void handleUpload('cargoRightPath', 'cargo_photo_right', f)}
          />
          <UploadSlot
            label="Additional Condition View (Optional)"
            accept="image/*"
            uploadedName={labelFor('cargoExtraPath')}
            busy={uploadingKey === 'cargoExtraPath'}
            onSelect={(f) => void handleUpload('cargoExtraPath', 'cargo_photo_extra', f)}
          />
          <UploadSlot
            label="Vehicle Identification Photo"
            required
            accept="image/*"
            uploadedName={labelFor('vehiclePhotoPath')}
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
          uploadedName={labelFor('sealPhotoPath')}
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
            uploadedName={labelFor('sealExceptionPath')}
            busy={uploadingKey === 'sealExceptionPath'}
            onSelect={(f) => void handleUpload('sealExceptionPath', 'seal_exception', f)}
          />
        </div>
      )}

      {/* 6. Dynamic Label & Multi-Photo Bill Upload */}
      <div>
        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5A5A5A]">
          {isUnloading
            ? 'Unloading Documents (Cargo Label Mandatory)'
            : 'Loading Documents (Optional)'}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <UploadSlot
            label="Cargo Label"
            required={isUnloading}
            uploadedName={labelFor('labelPath')}
            busy={uploadingKey === 'labelPath'}
            onSelect={(f) => void handleUpload('labelPath', 'label', f)}
          />
          <label
            className={`flex cursor-pointer items-center justify-between gap-2 rounded-[4px] border px-2.5 py-2 text-xs transition-colors ${
              billPaths.length > 0
                ? 'border-[#191919] bg-[#F2F2F2] text-[#191919]'
                : 'border-dashed border-[#C1C1C1] bg-white text-[#5A5A5A] hover:border-[#191919]'
            }`}
          >
            <span className="truncate font-medium">
              Bill Photo(s)
              {billPaths.length > 0 ? ` (${billPaths.length})` : ''}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-semibold">
              <Camera className="h-3.5 w-3.5" />
              <span>
                {uploadingKey === 'unionBillPaths'
                  ? '…'
                  : billPaths.length > 0
                    ? 'Add More'
                    : 'Upload'}
              </span>
            </span>
            <input
              type="file"
              accept="image/*,.pdf"
              multiple
              className="hidden"
              disabled={uploadingKey === 'unionBillPaths'}
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  void handleUploadBills(e.target.files);
                }
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {billPaths.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {billPaths.map((path) => (
              <span
                key={path}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#D8D8D8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#191919]"
              >
                <CheckCircle2 className="h-3 w-3 shrink-0 text-[#191919]" />
                <span className="max-w-[160px] truncate">
                  {billFileNames[path] || path.split('/').pop() || 'Bill photo'}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveBill(path)}
                  aria-label="Remove bill photo"
                  className="ml-0.5 cursor-pointer rounded p-0.5 text-[#5A5A5A] hover:bg-[#F4E9E9] hover:text-[#852929]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 8. Single Bill Entry with Optional Itemized Breakdown */}
      <div className="rounded-[4px] border border-[#D8D8D8] bg-white p-3">
        <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#191919]">
          <span className="inline-flex items-center gap-1.5">
            <FileUp className="h-3.5 w-3.5 text-[#852929]" />
            <span>Operational &amp; Union Bill</span>
          </span>
          <span className="font-mono text-[#852929]">
            Total: {formatCurrency(liveSummary.totalExpense)}
          </span>
        </div>

        {(!showItemizedBills && !hasFilledBillItems) && (
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#5A5A5A]">
              Bill Amount (₹)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={expenses.unionLabourAmount}
              onChange={(e) =>
                onExpensesChange((p) => ({
                  ...p,
                  unionLabourAmount: e.target.value,
                  operationCharges: '',
                  otherCharges: '',
                }))
              }
              placeholder="0"
              className="h-9 w-full rounded-[4px] border border-[#C1C1C1] px-2.5 font-mono text-xs"
            />
          </div>
        )}

        {!showItemizedBills && hasFilledBillItems && (
          <div className="rounded-[4px] border border-[#D8D8D8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#191919]">
            <span className="font-semibold">
              {billItems.filter((i) => i.name.trim() || (Number(i.amount) || 0) > 0).length}{' '}
              itemized bill(s) added ·{' '}
            </span>
            <span className="font-mono font-bold text-[#852929]">
              Total Bill: {formatCurrency(Math.round(itemizedTotal * 100) / 100)}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            if (!showItemizedBills) {
              if (billItems.length === 0) {
                addBillRow();
              } else {
                setShowItemizedBills(true);
              }
            } else {
              if (!hasFilledBillItems) {
                onExpensesChange((prev) => ({ ...prev, billItems: [] }));
              }
              setShowItemizedBills(false);
            }
          }}
          className="mt-2 inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#852929] hover:underline"
        >
          {showItemizedBills ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
          <span>Add bill name &amp; amount manually</span>
        </button>

        {showItemizedBills && (
          <div className="mt-2.5 space-y-2 border-t border-[#E5E3DD] pt-2.5">
            {billItems.map((item) => (
              <div key={item.id} className="flex items-center gap-2">
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) => updateBillRow(item.id, { name: e.target.value })}
                  placeholder="Bill name (e.g. Union Labour, Forklift)"
                  className="h-9 flex-1 rounded-[4px] border border-[#C1C1C1] px-2.5 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={item.amount}
                  onChange={(e) => updateBillRow(item.id, { amount: e.target.value })}
                  placeholder="₹ Amount"
                  className="h-9 w-28 rounded-[4px] border border-[#C1C1C1] px-2.5 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => removeBillRow(item.id)}
                  aria-label="Remove bill row"
                  className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-[#D8D8D8] text-[#5A5A5A] hover:border-[#852929] hover:bg-[#F4E9E9] hover:text-[#852929]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={addBillRow}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[4px] border border-dashed border-[#C1C1C1] bg-white px-2.5 text-xs font-semibold text-[#191919] hover:border-[#852929]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add another bill
              </button>

              {hasItemizedBills && (
                <div className="rounded-[4px] border border-[#852929]/40 bg-[#F4E9E9]/50 px-3 py-1.5 text-xs font-bold text-[#191919]">
                  Total Bill:{' '}
                  <span className="font-mono text-[#852929]">
                    {formatCurrency(Math.round(itemizedTotal * 100) / 100)}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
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
    { category: 'label', path: docs.labelPath, name: `${operation} Label` },
  ];

  const billPaths = docs.unionBillPaths ?? (docs.unionBillPath ? [docs.unionBillPath] : []);
  for (const path of billPaths) {
    entries.push({ category: 'union_bill', path, name: 'Bill Photo' });
  }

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
    if (item.category === 'union_bill' && !unionDocId) unionDocId = docId;
  }

  const itemized = (expenses.billItems ?? []).filter((item) => (Number(item.amount) || 0) > 0);
  if (itemized.length > 0) {
    for (const item of itemized) {
      await addOrderExpense({
        jobId,
        operationType: operation,
        category: 'union_labour',
        description: item.name.trim() || 'Operational Bill',
        amount: Number(item.amount),
        documentId: unionDocId,
      });
    }
    return;
  }

  const opAmt = Number(expenses.operationCharges) || 0;
  if (opAmt > 0) {
    await addOrderExpense({
      jobId,
      operationType: operation,
      category: operation === 'unloading' ? 'unloading_charges' : 'loading_charges',
      description: operation === 'unloading' ? 'Unloading charges' : 'Loading charges',
      amount: opAmt,
    });
  }

  const unionAmt = Number(expenses.unionLabourAmount) || 0;
  if (unionAmt > 0) {
    await addOrderExpense({
      jobId,
      operationType: operation,
      category: 'union_labour',
      description: 'Operational & Union Bill',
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
    });
  }
}

