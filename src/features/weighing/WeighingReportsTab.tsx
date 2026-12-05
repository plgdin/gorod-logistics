import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, Scale } from 'lucide-react';
import { SelectDropdown, type SelectOption } from '../../components/ui/SelectDropdown';
import {
  fetchAllMeasurements,
  updateWeighingThreshold,
  type DashboardJob,
} from '../../lib/jobsApi';
import { formatDateTime, formatKg, formatSignedKg } from '../../lib/format';
import type { WeighingMeasurementRecord } from './types';

interface WeighingReportsTabProps {
  jobs: DashboardJob[];
  thresholdKg: number;
  canConfigureThreshold: boolean;
  onThresholdUpdated: (nextThreshold: number) => void;
}

type DirectionFilter = 'all' | 'inward' | 'outward';
type StatusFilter = 'all' | 'DISCREPANCY' | 'WITHIN_THRESHOLD';

const DIRECTION_OPTIONS: Array<SelectOption<DirectionFilter>> = [
  { value: 'all', label: 'All Types' },
  { value: 'inward', label: 'Arrival Weighing' },
  { value: 'outward', label: 'Dispatch Weighing' },
];

const STATUS_OPTIONS: Array<SelectOption<StatusFilter>> = [
  { value: 'all', label: 'All Weights' },
  { value: 'DISCREPANCY', label: 'Over Limit Only' },
  { value: 'WITHIN_THRESHOLD', label: 'Within Limit Only' },
];

export const WeighingReportsTab: React.FC<WeighingReportsTabProps> = ({
  jobs,
  thresholdKg,
  canConfigureThreshold,
  onThresholdUpdated,
}) => {
  const [measurements, setMeasurements] = useState<WeighingMeasurementRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [newThreshold, setNewThreshold] = useState(String(thresholdKg));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await fetchAllMeasurements(150);
      setMeasurements(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load weighing records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setNewThreshold(String(thresholdKg));
  }, [thresholdKg]);

  const jobMap = useMemo(() => new Map(jobs.map((j) => [j.id, j])), [jobs]);

  const filteredMeasurements = useMemo(
    () =>
      measurements.filter((m) => {
        if (directionFilter !== 'all' && m.direction !== directionFilter) return false;
        if (statusFilter !== 'all' && m.discrepancyStatus !== statusFilter) return false;
        return true;
      }),
    [directionFilter, measurements, statusFilter]
  );

  const handleSaveThreshold = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const val = Number(newThreshold);
    if (!Number.isFinite(val) || val <= 0 || val > 100) {
      setError('Weight limit must be between 0.001 and 100 kg.');
      return;
    }
    if (!reason.trim()) {
      setError('Please enter a reason for changing the weight limit.');
      return;
    }

    setBusy(true);
    try {
      await updateWeighingThreshold(val, reason);
      setReason('');
      setNotice(`Weight difference limit updated to ±${val} kg.`);
      onThresholdUpdated(val);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update weight limit.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 p-5 text-sm text-[#191919]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8D8D8] pb-3.5">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#191919]">
            <Scale className="h-5 w-5 text-[#852929]" />
            <span>Weighing Records</span>
          </h2>
          <p className="mt-0.5 text-sm text-[#5A5A5A]">
            History of all arrival, reweigh, and dispatch weights.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-44">
            <SelectDropdown<DirectionFilter>
              size="sm"
              ariaLabel="Filter by weighing type"
              value={directionFilter}
              options={DIRECTION_OPTIONS}
              onChange={setDirectionFilter}
            />
          </div>
          <div className="w-48">
            <SelectDropdown<StatusFilter>
              size="sm"
              ariaLabel="Filter by weight status"
              value={statusFilter}
              options={STATUS_OPTIONS}
              onChange={setStatusFilter}
            />
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[4px] border border-[#D8D8D8] bg-white px-4 text-sm font-semibold text-[#191919] hover:bg-[#F2F2F2]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {canConfigureThreshold && (
        <form
          onSubmit={handleSaveThreshold}
          className="grid grid-cols-1 gap-3 rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4 sm:grid-cols-12"
        >
          <div className="sm:col-span-3">
            <label className="mb-1.5 block text-xs font-semibold text-[#5A5A5A]">
              Allowed Weight Difference (± kg)
            </label>
            <input
              type="number"
              min={0.001}
              max={100}
              step="0.1"
              value={newThreshold}
              onChange={(e) => setNewThreshold(e.target.value)}
              className="h-10 w-full rounded-[4px] border border-[#C1C1C1] bg-white px-3 text-sm tabular-nums text-[#191919] focus:border-[#191919] focus:outline-none focus:ring-2 focus:ring-[#191919]"
            />
          </div>
          <div className="sm:col-span-6">
            <label className="mb-1.5 block text-xs font-semibold text-[#5A5A5A]">
              Reason for Change
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Default limit is 5 kg"
              className="h-10 w-full rounded-[4px] border border-[#C1C1C1] bg-white px-3 text-sm text-[#191919] placeholder:text-[#5A5A5A] focus:border-[#191919] focus:outline-none focus:ring-2 focus:ring-[#191919]"
            />
          </div>
          <div className="flex items-end sm:col-span-3">
            <button
              type="submit"
              disabled={busy}
              className="h-10 w-full cursor-pointer rounded-[4px] bg-[#191919] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#333333] disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Save Limit'}
            </button>
          </div>
        </form>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3.5 py-2.5 text-sm text-[#852929]"
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-[4px] border border-[#191919] bg-white px-3.5 py-2.5 text-sm text-[#191919]"
        >
          {notice}
        </div>
      )}

      <div className="overflow-x-auto rounded-[6px] border border-[#D8D8D8]">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#D8D8D8] bg-[#F2F2F2] text-xs font-semibold text-[#5A5A5A]">
              <th className="px-4 py-3">Date &amp; Time</th>
              <th className="px-4 py-3">Job &amp; BOE</th>
              <th className="px-4 py-3">Stage</th>
              <th className="px-4 py-3">Expected</th>
              <th className="px-4 py-3">Weighed</th>
              <th className="px-4 py-3">Difference</th>
              <th className="px-4 py-3">Method</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D8D8D8] bg-white">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#5A5A5A]">
                  Loading weighing records…
                </td>
              </tr>
            ) : filteredMeasurements.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#5A5A5A]">
                  No weighing records found.
                </td>
              </tr>
            ) : (
              filteredMeasurements.map((m) => {
                const job = jobMap.get(m.jobId);
                const isBreach = m.discrepancyStatus === 'DISCREPANCY';
                return (
                  <tr key={m.id} className="hover:bg-[#F2F2F2]/70">
                    <td className="px-4 py-3 text-xs tabular-nums text-[#5A5A5A]">
                      {formatDateTime(m.capturedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#191919]">
                        {job?.jobNumber || m.jobId.slice(0, 8)}
                      </div>
                      <div className="text-xs text-[#5A5A5A]">{job?.boeNumber || '—'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2] px-2.5 py-1 text-xs font-medium capitalize text-[#191919]">
                        {m.direction === 'inward' ? 'Arrival' : 'Dispatch'} &middot; {m.purpose}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#5A5A5A]">
                      {formatKg(m.referenceWeightKg)}
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums text-[#191919]">
                      {m.weightKg.toFixed(3)} kg
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-xs font-semibold tabular-nums ${
                          isBreach
                            ? 'border-[#852929] bg-[#F4E9E9] text-[#852929]'
                            : 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]'
                        }`}
                      >
                        {isBreach ? (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        {formatSignedKg(m.varianceKg)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5A5A5A]">
                      {m.stabilitySource === 'MANUAL' ? 'Entered Manually' : 'Digital Scale'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
