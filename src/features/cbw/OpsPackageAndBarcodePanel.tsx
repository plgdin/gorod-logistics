import React, { useCallback, useEffect, useState } from 'react';
import { Barcode, Box, CheckCircle2, CreditCard, Truck } from 'lucide-react';
import type { UserRole } from '../auth/AuthContext';
import type { DashboardJob } from '../../lib/jobsApi';
import {
  fetchJobV2Details,
  fetchPackageBarcodes,
  opsMarkPaymentCompletedV2,
  opsRecordPackageDetailsV2,
  updateJobVasV2,
  type PackageBarcodeRecord,
} from '../../lib/v2Api';
import { generatePackageBarcodes, type PackageDimensionInput } from '../../lib/referenceSystem';
import { useAutosaveDraft } from '../../lib/offlineSync';
import { BarcodeSvg } from '../../components/ui/BarcodeSvg';
import { ALLOW_ADMIN_VAS } from './workflow';
import { buildJobTariffNdcBreakdown } from './tariffNdc';
import { emailNoticeSuffix, notifyCustomerStep } from '../../lib/emailApi';

interface OpsPackageAndBarcodePanelProps {
  job: DashboardJob;
  currentRole: UserRole | null;
  onMutated: () => void;
}

interface OpsDraftState {
  portCode: string;
  boxes: number;
  pieces: number;
  sacks: number;
  binLocation: string;
  vehicleNumber: string;
  vehicleVerified: boolean;
  vehicleDiscrepancy: string;
  unionCharge: number;
  vasApplicable: boolean;
  vasAccounted: boolean;
  dimensions: PackageDimensionInput[];
  paymentRef: string;
  paymentAmount: number;
}

export const OpsPackageAndBarcodePanel: React.FC<OpsPackageAndBarcodePanelProps> = ({
  job,
  currentRole,
  onMutated,
}) => {
  const canEditOps = currentRole === 'warehouse_manager' || currentRole === 'warehouse_keeper';
  // TBD 1: Controlled by ALLOW_ADMIN_VAS in workflow.ts
  const canAddVas = canEditOps || (ALLOW_ADMIN_VAS && currentRole === 'admin_compliance');

  const { value: draft, setValue: setDraft, savedAt } = useAutosaveDraft<OpsDraftState>(
    `ops-pkg:${job.id}`,
    {
      portCode: 'INTRV4',
      boxes: job.packages || 1,
      pieces: 0,
      sacks: 0,
      binLocation: job.assignedBin || 'BAY-A-01',
      vehicleNumber: job.vehicleRegistration || '',
      vehicleVerified: true,
      vehicleDiscrepancy: '',
      unionCharge: 1500,
      vasApplicable: false,
      vasAccounted: true,
      dimensions: Array.from({ length: Math.max(1, job.packages || 1) }, (_, idx) => ({
        index: idx + 1,
        type: 'box',
        lengthCm: 60,
        widthCm: 40,
        heightCm: 40,
        weightKg: job.declaredWeightKg ? Number((job.declaredWeightKg / Math.max(1, job.packages || 1)).toFixed(2)) : 0,
      })),
      paymentRef: '',
      paymentAmount: buildJobTariffNdcBreakdown(job).totalPayable,
    }
  );

  const [barcodes, setBarcodes] = useState<PackageBarcodeRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBarcodes = useCallback(async () => {
    const [bcs, details] = await Promise.all([
      fetchPackageBarcodes(job.id),
      fetchJobV2Details(job.id).catch(() => null),
    ]);
    setBarcodes(bcs);
    if (details) {
      setDraft((prev) => ({
        ...prev,
        binLocation: job.assignedBin || prev.binLocation,
        portCode: details.importPortCode || prev.portCode,
        boxes: details.boxesCount != null && details.boxesCount > 0 ? details.boxesCount : prev.boxes,
        pieces: details.piecesCount != null ? details.piecesCount : prev.pieces,
        sacks: details.sacksCount != null ? details.sacksCount : prev.sacks,
        vehicleNumber: details.customerVehicleNumber || prev.vehicleNumber,
        vehicleVerified: details.opsVehicleVerified ?? prev.vehicleVerified,
        vehicleDiscrepancy: details.vehicleDiscrepancyNotes || prev.vehicleDiscrepancy,
        unionCharge:
          details.unionLabourCharge != null && details.unionLabourCharge > 0
            ? details.unionLabourCharge
            : prev.unionCharge,
        vasApplicable: details.vasApplicable ?? prev.vasApplicable,
        vasAccounted: details.vasAccounted ?? prev.vasAccounted,
        dimensions:
          details.packageDimensions && details.packageDimensions.length > 0
            ? details.packageDimensions
            : prev.dimensions,
      }));
    }
  }, [job.id, setDraft]);

  useEffect(() => {
    void loadBarcodes();
  }, [loadBarcodes]);

  const totalCount = Math.max(1, draft.boxes + draft.pieces + draft.sacks);
  const previewBarcodes = generatePackageBarcodes(job.jobNumber, totalCount);

  const syncDimensionRows = (nextTotal: number) => {
    const safeTotal = Math.max(1, Math.min(100, nextTotal));
    setDraft((prev) => {
      const existing = [...prev.dimensions];
      while (existing.length < safeTotal) {
        existing.push({
          index: existing.length + 1,
          type: 'box',
          lengthCm: 60,
          widthCm: 40,
          heightCm: 40,
          weightKg: 0,
        });
      }
      return { ...prev, dimensions: existing.slice(0, safeTotal) };
    });
  };

  const handleSavePackages = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await opsRecordPackageDetailsV2({
        jobId: job.id,
        boxesCount: draft.boxes,
        piecesCount: draft.pieces,
        sacksCount: draft.sacks,
        dimensions: draft.dimensions,
        vehicleNumber: draft.vehicleNumber,
        vehicleVerified: draft.vehicleVerified,
        vehicleDiscrepancy: draft.vehicleDiscrepancy,
        unionLabourCharge: draft.unionCharge,
        vasApplicable: draft.vasApplicable,
        vasAccounted: draft.vasAccounted,
        binLocation: draft.binLocation,
        importPortCode: draft.portCode,
      });
      await loadBarcodes();
      setNotice(
        res.queued
          ? 'Saved offline — barcodes will sync automatically when online.'
          : `Saved ${totalCount} package dimensions, consolidated union charge, and barcodes.`
      );
      onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save package details.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveVasOnly = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await updateJobVasV2(job.id, draft.vasApplicable, draft.vasAccounted);
      setNotice(
        res.queued
          ? 'VAS update queued offline for sync.'
          : 'Value Added Services (VAS) updated.'
      );
      onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update VAS.');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkPayment = async () => {
    if (!job.removalId) {
      setError('A removal request is required before marking removal payment completed.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await opsMarkPaymentCompletedV2(
        job.removalId,
        draft.paymentRef || `PAY-${job.boeNumber}`,
        draft.paymentAmount,
        { unionCharge: draft.unionCharge, portCode: draft.portCode }
      );
      let emailSuffix = '';
      if (!res.queued) {
        const emailRes = await notifyCustomerStep(
          job,
          'Payment Recorded',
          `Operations recorded payment (${draft.paymentRef || `PAY-${job.boeNumber}`}) of ₹${draft.paymentAmount} for ${job.jobNumber}.`
        );
        emailSuffix = emailNoticeSuffix(emailRes, 'Customer');
      }
      setNotice(
        res.queued
          ? 'Payment queued offline for sync.'
          : `Payment marked completed by Ops. Ready for Accounts / Keeper NDC approval.${emailSuffix}`
      );
      onMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mark payment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 rounded-[6px] border border-[#D8D8D8] bg-white p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E3DD] pb-2">
        <h4 className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#191919]">
          <Box className="h-3.5 w-3.5 text-[#852929]" />
          BOE Summary, Package Dimensions &amp; Barcodes
        </h4>
        {savedAt && <span className="text-[10px] text-emerald-700">Autosaved {savedAt}</span>}
      </div>

      {/* Auto BOE Summary */}
      <div className="grid gap-2 rounded border border-[#E5E3DD] bg-[#FAF9F6] p-3 sm:grid-cols-4">
        <div>
          <span className="block text-[10px] uppercase text-[#7A7A7A]">Master Ref</span>
          <span className="font-mono font-bold text-[#191919]">{job.jobNumber}</span>
        </div>
        <div>
          <span className="block text-[10px] uppercase text-[#7A7A7A]">BOE / Port Code</span>
          <span className="font-mono font-semibold">{job.boeNumber} · {draft.portCode}</span>
        </div>
        <div>
          <span className="block text-[10px] uppercase text-[#7A7A7A]">Cargo Summary</span>
          <span className="font-semibold">{job.cargoDesc}</span>
        </div>
        <div>
          <span className="block text-[10px] uppercase text-[#7A7A7A]">Declared</span>
          <span className="font-semibold">{job.packages} pkgs · {job.declaredWeightKg} kg</span>
        </div>
      </div>

      {!canEditOps && canAddVas && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#E5E3DD] bg-[#FAF9F6] px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex cursor-pointer items-center gap-1.5 font-semibold">
              <input
                type="checkbox"
                checked={draft.vasApplicable}
                onChange={(e) => setDraft({ ...draft, vasApplicable: e.target.checked })}
              />
              VAS Applicable (Admin)
            </label>
            {draft.vasApplicable && (
              <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-emerald-700">
                <input
                  type="checkbox"
                  checked={draft.vasAccounted}
                  onChange={(e) => setDraft({ ...draft, vasAccounted: e.target.checked })}
                />
                VAS Accounted (Required before GRA)
              </label>
            )}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSaveVasOnly()}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded bg-[#852929] px-3 font-bold text-white hover:bg-[#6E2020] disabled:opacity-50"
          >
            Save VAS
          </button>
        </div>
      )}

      {canEditOps && (
        <div className="space-y-3">
          {/* Counts + Port + Union */}
          <div className="grid gap-2.5 sm:grid-cols-5">
            <label className="block">
              <span className="text-[11px] font-semibold text-[#5A5A5A]">Port Code</span>
              <input
                className="mt-1 h-8 w-full rounded border border-[#C1C1C1] px-2 font-mono"
                value={draft.portCode}
                onChange={(e) => setDraft({ ...draft, portCode: e.target.value.toUpperCase() })}
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-[#5A5A5A]">Boxes</span>
              <input
                type="number"
                min={0}
                className="mt-1 h-8 w-full rounded border border-[#C1C1C1] px-2"
                value={draft.boxes}
                onChange={(e) => {
                  const v = Math.max(0, Number(e.target.value));
                  setDraft({ ...draft, boxes: v });
                  syncDimensionRows(v + draft.pieces + draft.sacks);
                }}
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-[#5A5A5A]">Pieces</span>
              <input
                type="number"
                min={0}
                className="mt-1 h-8 w-full rounded border border-[#C1C1C1] px-2"
                value={draft.pieces}
                onChange={(e) => {
                  const v = Math.max(0, Number(e.target.value));
                  setDraft({ ...draft, pieces: v });
                  syncDimensionRows(draft.boxes + v + draft.sacks);
                }}
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-[#5A5A5A]">Sacks</span>
              <input
                type="number"
                min={0}
                className="mt-1 h-8 w-full rounded border border-[#C1C1C1] px-2"
                value={draft.sacks}
                onChange={(e) => {
                  const v = Math.max(0, Number(e.target.value));
                  setDraft({ ...draft, sacks: v });
                  syncDimensionRows(draft.boxes + draft.pieces + v);
                }}
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-[#5A5A5A]">Unified Union Charge (₹)</span>
              <input
                type="number"
                min={0}
                className="mt-1 h-8 w-full rounded border border-[#C1C1C1] px-2"
                value={draft.unionCharge}
                onChange={(e) => setDraft({ ...draft, unionCharge: Math.max(0, Number(e.target.value)) })}
              />
            </label>
          </div>

          {/* Individual per-box dimensions */}
          <div className="rounded border border-[#E5E3DD] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-[#5A5A5A]">
                Individual Package Dimensions ({draft.dimensions.length})
              </span>
              <span className="text-[10px] text-[#7A7A7A]">L × W × H (cm) &amp; Weight (kg)</span>
            </div>
            <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
              {draft.dimensions.map((dim, idx) => (
                <div key={idx} className="grid grid-cols-6 items-center gap-1.5 text-[11px]">
                  <span className="font-mono font-semibold text-[#5A5A5A]">#{idx + 1}</span>
                  <select
                    className="h-7 rounded border border-[#C1C1C1] px-1"
                    value={dim.type}
                    onChange={(e) => {
                      const next = [...draft.dimensions];
                      next[idx] = { ...dim, type: e.target.value as 'box' | 'piece' | 'sack' };
                      setDraft({ ...draft, dimensions: next });
                    }}
                  >
                    <option value="box">Box</option>
                    <option value="piece">Piece</option>
                    <option value="sack">Sack</option>
                  </select>
                  <input
                    type="number"
                    placeholder="L"
                    className="h-7 rounded border border-[#C1C1C1] px-1.5"
                    value={dim.lengthCm ?? ''}
                    onChange={(e) => {
                      const next = [...draft.dimensions];
                      next[idx] = { ...dim, lengthCm: Number(e.target.value) };
                      setDraft({ ...draft, dimensions: next });
                    }}
                  />
                  <input
                    type="number"
                    placeholder="W"
                    className="h-7 rounded border border-[#C1C1C1] px-1.5"
                    value={dim.widthCm ?? ''}
                    onChange={(e) => {
                      const next = [...draft.dimensions];
                      next[idx] = { ...dim, widthCm: Number(e.target.value) };
                      setDraft({ ...draft, dimensions: next });
                    }}
                  />
                  <input
                    type="number"
                    placeholder="H"
                    className="h-7 rounded border border-[#C1C1C1] px-1.5"
                    value={dim.heightCm ?? ''}
                    onChange={(e) => {
                      const next = [...draft.dimensions];
                      next[idx] = { ...dim, heightCm: Number(e.target.value) };
                      setDraft({ ...draft, dimensions: next });
                    }}
                  />
                  <input
                    type="number"
                    placeholder="Kg"
                    className="h-7 rounded border border-[#C1C1C1] px-1.5"
                    value={dim.weightKg ?? ''}
                    onChange={(e) => {
                      const next = [...draft.dimensions];
                      next[idx] = { ...dim, weightKg: Number(e.target.value) };
                      setDraft({ ...draft, dimensions: next });
                    }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Vehicle verification & VAS */}
          <div className="grid gap-2.5 sm:grid-cols-3">
            <label className="block">
              <span className="flex items-center gap-1 text-[11px] font-semibold text-[#5A5A5A]">
                <Truck className="h-3 w-3" /> Vehicle Registration
              </span>
              <input
                className="mt-1 h-8 w-full rounded border border-[#C1C1C1] px-2"
                placeholder="Enter or verify vehicle #"
                value={draft.vehicleNumber}
                onChange={(e) => setDraft({ ...draft, vehicleNumber: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-[#5A5A5A]">Vehicle Verification</span>
              <select
                className="mt-1 h-8 w-full rounded border border-[#C1C1C1] px-2"
                value={draft.vehicleVerified ? 'verified' : 'discrepancy'}
                onChange={(e) => setDraft({ ...draft, vehicleVerified: e.target.value === 'verified' })}
              >
                <option value="verified">Vehicle Verified OK</option>
                <option value="discrepancy">Report Discrepancy</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-[#5A5A5A]">Bin Location</span>
              <input
                className="mt-1 h-8 w-full rounded border border-[#C1C1C1] px-2 font-mono"
                value={draft.binLocation}
                onChange={(e) => setDraft({ ...draft, binLocation: e.target.value })}
              />
            </label>
          </div>

          {!draft.vehicleVerified && (
            <input
              type="text"
              placeholder="Describe vehicle discrepancy..."
              className="h-8 w-full rounded border border-red-300 bg-red-50 px-2.5 text-xs"
              value={draft.vehicleDiscrepancy}
              onChange={(e) => setDraft({ ...draft, vehicleDiscrepancy: e.target.value })}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#E5E3DD] bg-[#FAF9F6] px-3 py-2">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex cursor-pointer items-center gap-1.5 font-semibold">
                <input
                  type="checkbox"
                  checked={draft.vasApplicable}
                  onChange={(e) => setDraft({ ...draft, vasApplicable: e.target.checked })}
                />
                VAS Applicable (Admin/Ops)
              </label>
              {draft.vasApplicable && (
                <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-emerald-700">
                  <input
                    type="checkbox"
                    checked={draft.vasAccounted}
                    onChange={(e) => setDraft({ ...draft, vasAccounted: e.target.checked })}
                  />
                  VAS Accounted (Required before GRA)
                </label>
              )}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSavePackages()}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded bg-[#191919] px-3 font-bold text-white hover:bg-[#333333] disabled:opacity-50"
            >
              <Barcode className="h-3.5 w-3.5" />
              Save Dimensions &amp; Generate Barcodes
            </button>
          </div>

          {/* Generated Package Barcodes (Scannable Code 39 SVGs) */}
          <div className="rounded border border-[#E5E3DD] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#5A5A5A]">
                Package Barcodes ({barcodes.length > 0 ? barcodes.length : previewBarcodes.length}):
              </span>
              <span className="text-[10px] text-[#7A7A7A]">
                Same Master Ref · Sequential suffix -1..-N
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(barcodes.length > 0 ? barcodes.map((b) => b.barcode) : previewBarcodes)
                .map((code) => (
                  <div
                    key={code}
                    className="flex flex-col items-center rounded border border-[#D4D2CC] bg-white p-2"
                  >
                    <BarcodeSvg value={code} height={34} />
                  </div>
                ))}
            </div>
          </div>

          {/* Ops Mark Payment Completed -> NDC */}
          {canEditOps && job.removalId && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-200 bg-emerald-50/70 p-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <CreditCard className="h-3.5 w-3.5 text-emerald-700" />
                <span className="font-semibold text-emerald-900">Ops Payment Handover (for NDC):</span>
                <input
                  type="text"
                  placeholder="Payment Ref #"
                  className="h-7 w-32 rounded border border-emerald-300 bg-white px-2 text-xs"
                  value={draft.paymentRef}
                  onChange={(e) => setDraft({ ...draft, paymentRef: e.target.value })}
                />
                <input
                  type="number"
                  className="h-7 w-24 rounded border border-emerald-300 bg-white px-2 text-xs"
                  value={draft.paymentAmount}
                  onChange={(e) => setDraft({ ...draft, paymentAmount: Number(e.target.value) })}
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleMarkPayment()}
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded bg-emerald-700 px-3 text-[11px] font-bold text-white"
              >
                <CheckCircle2 className="h-3 w-3" />
                Mark Payment Completed
              </button>
            </div>
          )}
        </div>
      )}

      {notice && (
        <div className="rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-700">
          {error}
        </div>
      )}
    </div>
  );
};
