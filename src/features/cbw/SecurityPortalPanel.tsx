import React, { useCallback, useEffect, useState } from 'react';
import { QrCode, ShieldCheck, UserPlus } from 'lucide-react';
import {
  fetchVisitorLogs,
  lookupBarcodeDetails,
  runVisitorActionV2,
  scanOutpassBarcodeExitV2,
  type PackageBarcodeRecord,
  type VisitorLogRecord,
} from '../../lib/v2Api';
import { parsePackageBarcode } from '../../lib/referenceSystem';
import { formatDateTime } from '../../lib/format';

interface SecurityPortalPanelProps {
  onMutated?: () => void;
}

export const SecurityPortalPanel: React.FC<SecurityPortalPanelProps> = ({ onMutated }) => {
  const [barcodeInput, setBarcodeInput] = useState('');
  const [vehicleInput, setVehicleInput] = useState('');
  const [scannedPkg, setScannedPkg] = useState<PackageBarcodeRecord | null>(null);
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const [visitors, setVisitors] = useState<VisitorLogRecord[]>([]);
  const [vName, setVName] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vCompany, setVCompany] = useState('');
  const [vIdProof, setVIdProof] = useState('');
  const [vPurpose, setVPurpose] = useState('');
  const [vVehicle, setVVehicle] = useState('');
  const [busy, setBusy] = useState(false);

  const loadVisitors = useCallback(async () => {
    setVisitors(await fetchVisitorLogs());
  }, []);

  useEffect(() => {
    void loadVisitors();
  }, [loadVisitors]);

  const handleLookup = async () => {
    setScanError(null);
    setScanResult(null);
    if (!barcodeInput.trim()) return;
    const parsed = parsePackageBarcode(barcodeInput);
    const pkg = await lookupBarcodeDetails(barcodeInput);
    setScannedPkg(pkg);
    if (pkg) {
      setScanResult(
        `Matched ${pkg.barcode} (Master Ref: ${pkg.masterRef}, Bin: ${pkg.binLocation || '—'}, Status: ${pkg.status})`
      );
    } else {
      setScanResult(`Parsed Master Ref: ${parsed.masterRef}. Ready for Outpass exit scan.`);
    }
  };

  const handleScanExit = async () => {
    if (!barcodeInput.trim()) return;
    setBusy(true);
    setScanError(null);
    setScanResult(null);
    try {
      const res = await scanOutpassBarcodeExitV2(barcodeInput, vehicleInput);
      setScanResult(
        `Gate Exit Logged · Ref: ${String(res.master_ref || '')} · BOE: ${String(res.boe_number || '')} · ${String(res.packages || '')} pkgs`
      );
      setBarcodeInput('');
      setVehicleInput('');
      onMutated?.();
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Scan exit failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleIssueVisitor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vName.trim()) return;
    setBusy(true);
    try {
      await runVisitorActionV2({
        action: 'issue_pass',
        visitorName: vName,
        visitorPhone: vPhone,
        companyName: vCompany,
        idProof: vIdProof,
        purpose: vPurpose || 'Warehouse Visit',
        vehicleNumber: vVehicle,
      });
      setVName('');
      setVPhone('');
      setVCompany('');
      setVIdProof('');
      setVPurpose('');
      setVVehicle('');
      await loadVisitors();
    } finally {
      setBusy(false);
    }
  };

  const handleVisitorStatus = async (id: string, action: 'check_in' | 'check_out') => {
    setBusy(true);
    try {
      await runVisitorActionV2({ action, visitorId: id });
      await loadVisitors();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 p-5 text-xs">
      {/* 1. Outpass & Package Barcode Scanner */}
      <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-5">
        <div className="flex items-center gap-2 border-b border-[#E5E3DD] pb-3">
          <QrCode className="h-4 w-4 text-[#852929]" />
          <h3 className="text-sm font-bold text-[#191919]">
            Outpass &amp; Package Barcode Scanner (Verify &amp; Log Exit)
          </h3>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            value={barcodeInput}
            onChange={(e) => setBarcodeInput(e.target.value)}
            placeholder="Scan Outpass / Package Barcode (e.g. GL-WH1-1234-001-2026)"
            className="h-9 rounded border border-[#C1C1C1] px-3 font-mono text-xs sm:col-span-2"
          />
          <input
            type="text"
            value={vehicleInput}
            onChange={(e) => setVehicleInput(e.target.value)}
            placeholder="Verify Vehicle No. (e.g. KL-07-CX-4821)"
            className="h-9 rounded border border-[#C1C1C1] px-3 text-xs"
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLookup()}
            className="h-8 cursor-pointer rounded border border-[#D8D8D8] bg-white px-3 font-semibold text-[#191919] hover:bg-[#FAF9F6]"
          >
            Verify Barcode Details
          </button>
          <button
            type="button"
            disabled={busy || !barcodeInput.trim()}
            onClick={() => void handleScanExit()}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded bg-[#852929] px-3 font-bold text-white disabled:opacity-50"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Scan Outpass &amp; Log Gate Exit
          </button>
        </div>
        {scanResult && (
          <div className="mt-3 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800">
            {scanResult}
          </div>
        )}
        {scannedPkg && (
          <div className="mt-2 rounded border border-[#E5E3DD] bg-[#FAF9F6] px-3 py-2 text-[11px] text-[#5A5A5A]">
            Package #{scannedPkg.packageIndex} ({scannedPkg.packageType}) · Dimensions:{' '}
            {scannedPkg.lengthCm ?? '—'}×{scannedPkg.widthCm ?? '—'}×{scannedPkg.heightCm ?? '—'} cm
            · Weight: {scannedPkg.weightKg ?? '—'} kg · Bin: {scannedPkg.binLocation || '—'}
          </div>
        )}
        {scanError && (
          <div className="mt-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-red-700">
            {scanError}
          </div>
        )}
      </div>

      {/* 2. Visitor Management */}
      <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-5">
        <div className="flex items-center gap-2 border-b border-[#E5E3DD] pb-3">
          <UserPlus className="h-4 w-4 text-[#852929]" />
          <h3 className="text-sm font-bold text-[#191919]">
            Security Visitor Pass &amp; In/Out Register
          </h3>
        </div>
        <form onSubmit={(e) => void handleIssueVisitor(e)} className="mt-4 grid gap-2.5 sm:grid-cols-3">
          <input
            required
            type="text"
            value={vName}
            onChange={(e) => setVName(e.target.value)}
            placeholder="Visitor Name *"
            className="h-8 rounded border border-[#C1C1C1] px-2.5 text-xs"
          />
          <input
            type="text"
            value={vPhone}
            onChange={(e) => setVPhone(e.target.value)}
            placeholder="Phone Number"
            className="h-8 rounded border border-[#C1C1C1] px-2.5 text-xs"
          />
          <input
            type="text"
            value={vCompany}
            onChange={(e) => setVCompany(e.target.value)}
            placeholder="Company / Agency"
            className="h-8 rounded border border-[#C1C1C1] px-2.5 text-xs"
          />
          <input
            type="text"
            value={vIdProof}
            onChange={(e) => setVIdProof(e.target.value)}
            placeholder="ID Proof / Badge No."
            className="h-8 rounded border border-[#C1C1C1] px-2.5 text-xs"
          />
          <input
            type="text"
            value={vPurpose}
            onChange={(e) => setVPurpose(e.target.value)}
            placeholder="Purpose of Visit"
            className="h-8 rounded border border-[#C1C1C1] px-2.5 text-xs"
          />
          <input
            type="text"
            value={vVehicle}
            onChange={(e) => setVVehicle(e.target.value)}
            placeholder="Vehicle No. (optional)"
            className="h-8 rounded border border-[#C1C1C1] px-2.5 text-xs"
          />
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={busy}
              className="h-8 cursor-pointer rounded bg-[#191919] px-4 font-bold text-white hover:bg-[#333333]"
            >
              Generate Visitor Pass
            </button>
          </div>
        </form>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#D8D8D8] bg-[#FAF9F6] text-[11px] uppercase text-[#5A5A5A]">
                <th className="px-3 py-2">Pass #</th>
                <th className="px-3 py-2">Visitor</th>
                <th className="px-3 py-2">Purpose / Vehicle</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">In / Out Time</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {visitors.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-4 text-center text-[#7A7A7A]">
                    No visitor passes recorded yet.
                  </td>
                </tr>
              ) : (
                visitors.map((v) => (
                  <tr key={v.id} className="border-b border-[#EFEFEF]">
                    <td className="px-3 py-2 font-mono font-bold">{v.passNumber}</td>
                    <td className="px-3 py-2">
                      <div className="font-semibold">{v.visitorName}</div>
                      <div className="text-[11px] text-[#7A7A7A]">
                        {v.companyName || '—'} · {v.visitorPhone || '—'}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      {v.purpose} {v.vehicleNumber ? `· ${v.vehicleNumber}` : ''}
                    </td>
                    <td className="px-3 py-2 capitalize">{v.status.replace(/_/g, ' ')}</td>
                    <td className="px-3 py-2 text-[11px] text-[#5A5A5A]">
                      In: {v.checkedInAt ? formatDateTime(v.checkedInAt) : '—'}
                      <br />
                      Out: {v.checkedOutAt ? formatDateTime(v.checkedOutAt) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {v.status === 'pass_issued' && (
                        <button
                          type="button"
                          onClick={() => void handleVisitorStatus(v.id, 'check_in')}
                          className="cursor-pointer rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          Check In
                        </button>
                      )}
                      {v.status === 'checked_in' && (
                        <button
                          type="button"
                          onClick={() => void handleVisitorStatus(v.id, 'check_out')}
                          className="cursor-pointer rounded bg-[#852929] px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          Check Out
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

