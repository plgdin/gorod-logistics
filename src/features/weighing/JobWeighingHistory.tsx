import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, History, Scale } from 'lucide-react';
import {
  fetchJobExceptions,
  fetchJobMeasurements,
  updateWeighingExceptionStatus,
} from '../../lib/jobsApi';
import { formatDateTime, formatKg, formatSignedKg } from '../../lib/format';
import type {
  WeighingExceptionRecord,
  WeighingExceptionStatus,
  WeighingMeasurementRecord,
} from './types';

interface JobWeighingHistoryProps {
  jobId: string;
  refreshKey: number;
  canReviewException: boolean;
  canResolveException: boolean;
  onUpdated: (message: string) => void;
}

export const JobWeighingHistory: React.FC<JobWeighingHistoryProps> = ({
  jobId,
  refreshKey,
  canReviewException,
  canResolveException,
  onUpdated,
}) => {
  const [measurements, setMeasurements] = useState<WeighingMeasurementRecord[]>([]);
  const [exceptions, setExceptions] = useState<WeighingExceptionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [mRows, eRows] = await Promise.all([
        fetchJobMeasurements(jobId),
        fetchJobExceptions(jobId),
      ]);
      setMeasurements(mRows);
      setExceptions(eRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load weighing records.');
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const handleTransition = async (
    exc: WeighingExceptionRecord,
    nextStatus: WeighingExceptionStatus
  ) => {
    setBusyId(exc.id);
    setError(null);
    try {
      await updateWeighingExceptionStatus({
        exceptionId: exc.id,
        status: nextStatus,
        resolutionRef:
          nextStatus === 'RESOLVED' || nextStatus === 'CLOSED'
            ? exc.resolutionRef || 'KEEPER-DISP'
            : undefined,
      });
      await load();
      onUpdated(`Hold status updated.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4 text-sm">
      {error && (
        <div
          role="alert"
          className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-sm text-[#852929]"
        >
          {error}
        </div>
      )}

      {exceptions.length > 0 && (
        <div className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#852929]">
            <AlertTriangle className="h-4 w-4" />
            <span>Weight Hold Flags ({exceptions.length})</span>
          </h3>

          <div className="space-y-2">
            {exceptions.map((exc) => {
              const closed = exc.status === 'CLOSED' || exc.status === 'RESOLVED';
              return (
                <div
                  key={exc.id}
                  className={`space-y-2 rounded-[6px] border p-3.5 text-sm ${
                    closed
                      ? 'border-[#D8D8D8] bg-[#F2F2F2]/70 text-[#191919]'
                      : 'border-[#852929] bg-[#F4E9E9] text-[#852929]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold tabular-nums">
                      {exc.direction === 'inward' ? 'Arrival' : 'Dispatch'} &middot;{' '}
                      {formatSignedKg(exc.differenceKg)} (limit ±{exc.thresholdKg} kg)
                    </span>
                    <span
                      className={`rounded-[4px] border px-2 py-0.5 text-xs font-semibold ${
                        closed
                          ? 'border-[#D8D8D8] bg-white text-[#191919]'
                          : 'border-[#852929] bg-white text-[#852929]'
                      }`}
                    >
                      {exc.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className={closed ? 'text-[#5A5A5A]' : 'text-[#6E2020]'}>
                    Expected: <strong>{formatKg(exc.referenceWeightKg)}</strong> &middot; Weighed:{' '}
                    <strong>{formatKg(exc.actualWeightKg)}</strong> &middot;{' '}
                    {formatDateTime(exc.createdAt)}
                  </div>
                  {exc.customsEmailRef && (
                    <div className="text-xs">
                      Customs notified: {exc.customsNotifiedTo} ({exc.customsEmailRef})
                    </div>
                  )}
                  {exc.resolutionRef && (
                    <div className="text-xs font-semibold text-[#191919]">
                      Resolved: {exc.resolutionRef}{' '}
                      {exc.resolutionNotes ? `— ${exc.resolutionNotes}` : ''}
                    </div>
                  )}

                  {exc.status !== 'CLOSED' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {canReviewException && exc.status === 'DISCREPANCY' && (
                        <button
                          type="button"
                          disabled={busyId === exc.id}
                          onClick={() => void handleTransition(exc, 'UNDER_REVIEW')}
                          className="h-9 cursor-pointer rounded-[4px] border border-[#C1C1C1] bg-white px-3 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
                        >
                          Mark Under Review
                        </button>
                      )}
                      {canReviewException &&
                        (exc.status === 'UNDER_REVIEW' || exc.status === 'CUSTOMS_NOTIFIED') && (
                          <button
                            type="button"
                            disabled={busyId === exc.id}
                            onClick={() => void handleTransition(exc, 'AWAITING_INSTRUCTIONS')}
                            className="h-9 cursor-pointer rounded-[4px] border border-[#C1C1C1] bg-white px-3 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
                          >
                            Waiting on Customs
                          </button>
                        )}
                      {canResolveException && exc.status === 'RESOLVED' && (
                        <button
                          type="button"
                          disabled={busyId === exc.id}
                          onClick={() => void handleTransition(exc, 'CLOSED')}
                          className="h-9 cursor-pointer rounded-[4px] bg-[#191919] px-3 text-xs font-semibold text-white hover:bg-[#333333]"
                        >
                          Close Flag
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#5A5A5A]">
          <History className="h-4 w-4" />
          <span>Past Weights ({measurements.length})</span>
        </h3>

        {loading ? (
          <div className="rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-3.5 text-sm text-[#5A5A5A]">
            Loading weights…
          </div>
        ) : measurements.length === 0 ? (
          <div className="rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-3.5 text-sm text-[#5A5A5A]">
            No weights recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-[#D8D8D8] rounded-[6px] border border-[#D8D8D8] bg-white">
            {measurements.map((m) => {
              const isBreach = m.discrepancyStatus === 'DISCREPANCY';
              return (
                <div key={m.id} className="space-y-1 p-3.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Scale className="h-4 w-4 text-[#191919]" />
                      <span className="font-bold tabular-nums text-[#191919]">
                        {m.weightKg.toFixed(3)} kg
                      </span>
                      <span className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2] px-2 py-0.5 text-xs font-medium capitalize text-[#191919]">
                        {m.direction === 'inward' ? 'Arrival' : 'Dispatch'} &middot; {m.purpose}
                      </span>
                      <span
                        className={`rounded-[4px] border px-2 py-0.5 text-xs font-semibold tabular-nums ${
                          isBreach
                            ? 'border-[#852929] bg-[#F4E9E9] text-[#852929]'
                            : 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]'
                        }`}
                      >
                        {formatSignedKg(m.varianceKg)}
                      </span>
                    </div>
                    <span className="text-xs tabular-nums text-[#5A5A5A]">
                      {formatDateTime(m.capturedAt)}
                    </span>
                  </div>

                  <div className="text-xs text-[#5A5A5A]">
                    {m.stabilitySource === 'MANUAL' ? 'Entered manually' : 'Digital scale'}
                    {m.correctionReason ? ` · Note: ${m.correctionReason}` : ''}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
