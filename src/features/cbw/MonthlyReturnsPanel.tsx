import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, RefreshCw } from 'lucide-react';
import {
  approveMonthlyReturn,
  compileMonthlyReturn,
  fetchDashboardJobs,
  fetchMonthlyReturns,
  fileMonthlyReturn,
  type MonthlyReturnRecord,
} from '../../lib/jobsApi';
import { formatDateTime } from '../../lib/format';
import { SelectDropdown, type SelectOption } from '../../components/ui/SelectDropdown';
import {
  buildIcegateWorkbookXml,
  buildMonthlyReturnCsv,
  getIcegateFilename,
} from './monthlyReturnCsv';

interface MonthlyReturnsPanelProps {
  canApprove: boolean;
  onUpdated: (message: string) => void;
}

const FORM_OPTIONS: Array<SelectOption<'form_a' | 'form_b'>> = [
  { value: 'form_a', label: 'Form A — Monthly Movements (Due within 10 days)' },
  { value: 'form_b', label: 'Form B — Expiring Warehousing Period' },
];

export const MonthlyReturnsPanel: React.FC<MonthlyReturnsPanelProps> = ({
  canApprove,
  onUpdated,
}) => {
  const now = new Date();
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [year, setYear] = useState(String(Math.max(2026, now.getFullYear())));
  const [formType, setFormType] = useState<'form_a' | 'form_b'>('form_a');
  const [returns, setReturns] = useState<MonthlyReturnRecord[]>([]);
  const [ackInputs, setAckInputs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchMonthlyReturns();
      setReturns(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load returns.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCompile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await compileMonthlyReturn(Number(month), Number(year), formType);
      await load();
      onUpdated(`Compiled ${formType.toUpperCase()} for ${month}/${year} from live ERP ledger.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Compile failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (id: string) => {
    setBusy(true);
    try {
      await approveMonthlyReturn(id);
      await load();
      onUpdated('Monthly return approved by Warehouse Keeper.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (id: string) => {
    const ack = (ackInputs[id] || '').trim();
    if (!ack) {
      setError('Enter the ICEGATE acknowledgement number before marking filed.');
      return;
    }
    setBusy(true);
    try {
      await fileMonthlyReturn(id, ack, true);
      await load();
      onUpdated(`ICEGATE filing recorded (${ack}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Filing failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadCsv = async (ret: MonthlyReturnRecord) => {
    setBusy(true);
    setError(null);
    try {
      const jobs = await fetchDashboardJobs();
      const csv = buildMonthlyReturnCsv(ret, jobs);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const period = `${ret.returnYear}-${String(ret.returnMonth).padStart(2, '0')}`;
      link.href = url;
      link.download = `ICEGATE_${ret.formType}_${period}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not export CSV.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadIcegateExcel = async (ret: MonthlyReturnRecord) => {
    setBusy(true);
    setError(null);
    try {
      const jobs = await fetchDashboardJobs();
      const xml = buildIcegateWorkbookXml(ret, jobs);
      const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = getIcegateFilename(ret);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not export ICEGATE Excel.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 p-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8D8D8] pb-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#191919]">
            <FileSpreadsheet className="h-4 w-4 text-[#852929]" />
            <span>ICEGATE Monthly Returns — Form A &amp; Form B</span>
          </h2>
          <p className="mt-0.5 text-xs text-[#5A5A5A]">
            Form A: file within 10 days after month close. Form B: file on/before 10th of month
            before expiry.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#D8D8D8] bg-white px-3 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      <form
        onSubmit={handleCompile}
        className="grid grid-cols-1 gap-3 rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4 sm:grid-cols-12"
      >
        <div className="sm:col-span-5">
          <SelectDropdown
            label="Return Form"
            value={formType}
            onChange={setFormType}
            options={FORM_OPTIONS}
            size="sm"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
            Month (1–12)
          </label>
          <input
            type="number"
            min={1}
            max={12}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="h-9 w-full rounded-[4px] border border-[#C1C1C1] bg-white px-2.5 font-mono text-xs text-[#191919]"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
            Year
          </label>
          <input
            type="number"
            min={2026}
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="h-9 w-full rounded-[4px] border border-[#C1C1C1] bg-white px-2.5 font-mono text-xs text-[#191919]"
          />
        </div>
        <div className="flex items-end sm:col-span-3">
          <button
            type="submit"
            disabled={busy}
            className="h-9 w-full cursor-pointer rounded-[4px] bg-[#191919] px-3 text-xs font-bold text-white hover:bg-[#333333] disabled:opacity-60"
          >
            {busy ? 'Compiling…' : 'Compile From ERP'}
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs text-[#852929]">
          {error}
        </div>
      )}

      <div className="space-y-2.5">
        {loading ? (
          <div className="rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4 text-center text-[#5A5A5A]">
            Loading monthly returns…
          </div>
        ) : returns.length === 0 ? (
          <div className="rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4 text-center text-[#5A5A5A]">
            No returns compiled yet. Use &ldquo;Compile From ERP&rdquo; above.
          </div>
        ) : (
          returns.map((ret) => (
            <div
              key={ret.id}
              className="space-y-2.5 rounded-[6px] border border-[#D8D8D8] bg-white p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-[#191919]">
                    {ret.formType.toUpperCase().replace('_', ' ')} ·{' '}
                    {String(ret.returnMonth).padStart(2, '0')}/{ret.returnYear}
                  </span>
                  <span className="rounded-[2px] border border-[#D8D8D8] bg-[#F2F2F2] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#191919]">
                    {ret.status.replace(/_/g, ' ')}
                  </span>
                </div>
                {ret.icegateAckNumber && (
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#191919]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> ICEGATE ACK: {ret.icegateAckNumber}
                  </span>
                )}
              </div>

              <pre className="overflow-x-auto rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-2.5 font-mono text-[11px] text-[#191919]">
                {JSON.stringify(ret.summaryData, null, 2)}
              </pre>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[#5A5A5A]">
                  {ret.filedAt
                    ? `Filed ${formatDateTime(ret.filedAt)}`
                    : ret.warehouseKeeperApproved
                      ? 'Approved by Warehouse Keeper — ready for ICEGATE submission'
                      : 'Draft — requires Warehouse Keeper approval'}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDownloadIcegateExcel(ret)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#852929] bg-white px-3 text-xs font-semibold text-[#852929] hover:bg-[#FAF9F6]"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    <span>Download ICEGATE (.xls)</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDownloadCsv(ret)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#D8D8D8] bg-white px-3 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download CSV</span>
                  </button>
                  {!ret.warehouseKeeperApproved && canApprove && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleApprove(ret.id)}
                      className="h-8 cursor-pointer rounded-[4px] bg-[#852929] px-3 text-xs font-bold text-white hover:bg-[#6E2020]"
                    >
                      Approve Return (Keeper)
                    </button>
                  )}

                  {ret.warehouseKeeperApproved && !ret.icegateAckNumber && (
                    <>
                      <input
                        type="text"
                        placeholder="ICEGATE Ack No."
                        value={ackInputs[ret.id] || ''}
                        onChange={(e) =>
                          setAckInputs((prev) => ({ ...prev, [ret.id]: e.target.value }))
                        }
                        className="h-8 w-44 rounded-[4px] border border-[#C1C1C1] px-2.5 font-mono text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleFile(ret.id)}
                        className="h-8 cursor-pointer rounded-[4px] bg-[#191919] px-3 text-xs font-bold text-white hover:bg-[#333333]"
                      >
                        Record ICEGATE Filing
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

