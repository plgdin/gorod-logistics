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
      onUpdated(`Exception marked ${nextStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update exception.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs text-[#852929]"
        >
          {error}
        </div>
      )}

      {exceptions.length > 0 && (
        <div className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#852929]">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Discrepancy Exceptions ({exceptions.length})</span>
          </h3>

          <div className="space-y-2">
            {exceptions.map((exc) => {
              const closed = exc.status === 'CLOSED' || exc.status === 'RESOLVED';
              return (
                <div
                  key={exc.id}
                  className={`space-y-2 rounded-[6px] border p-3 text-xs ${
                    closed
                      ? 'border-[#D8D8D8] bg-[#F2F2F2]/70 text-[#191919]'
                      : 'border-[#852929] bg-[#F4E9E9] text-[#852929]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold tabular-nums">
                      {exc.direction.toUpperCase()} &middot; {formatSignedKg(exc.differenceKg)} (threshold
                      ±{exc.thresholdKg} kg)
                    </span>
                    <span
                      className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        closed
                          ? 'border-[#D8D8D8] bg-white text-[#191919]'
                          : 'border-[#852929] bg-white text-[#852929]'
                      }`}
                    >
                      {exc.status}
                    </span>
                  </div>
                  <div className={closed ? 'text-[#5A5A5A]' : 'text-[#6E2020]'}>
                    Ref: <strong className="font-mono">{formatKg(exc.referenceWeightKg)}</strong>{' '}
                    &middot; Actual:{' '}
                    <strong className="font-mono">{formatKg(exc.actualWeightKg)}</strong> &middot;
                    Logged {formatDateTime(exc.createdAt)}
                  </div>
                  {exc.customsEmailRef && (
                    <div className="font-mono text-[10px]">
                      Customs notice: {exc.customsNotifiedTo} ({exc.customsEmailRef})
                    </div>
                  )}
                  {exc.resolutionRef && (
                    <div className="font-mono text-[10px] font-semibold text-[#191919]">
                      Resolution: {exc.resolutionRef}{' '}
                      {exc.resolutionNotes ? `— ${exc.resolutionNotes}` : ''}
                    </div>
                  )}

                  {exc.status !== 'CLOSED' && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {canReviewException && exc.status === 'DISCREPANCY' && (
                        <button
                          type="button"
                          disabled={busyId === exc.id}
                          onClick={() => void handleTransition(exc, 'UNDER_REVIEW')}
                          className="cursor-pointer rounded-[4px] border border-[#C1C1C1] bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#191919] hover:bg-[#F2F2F2]"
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
                            className="cursor-pointer rounded-[4px] border border-[#C1C1C1] bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#191919] hover:bg-[#F2F2F2]"
                          >
                            Awaiting Customs Instructions
                          </button>
                        )}
                      {canResolveException && exc.status === 'RESOLVED' && (
                        <button
                          type="button"
                          disabled={busyId === exc.id}
                          onClick={() => void handleTransition(exc, 'CLOSED')}
                          className="cursor-pointer rounded-[4px] bg-[#191919] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white hover:bg-[#333333]"
                        >
                          Close Exception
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

      {/* Immutable Measurement Ledger */}
      <div className="space-y-2">
        <h3 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]">
          <History className="h-3.5 w-3.5" />
          <span>Immutable Scale Measurement History ({measurements.length})</span>
        </h3>

        {loading ? (
          <div className="rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-3 text-xs text-[#5A5A5A]">
            Loading measurement ledger…
          </div>
        ) : measurements.length === 0 ? (
          <div className="rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-3 text-xs text-[#5A5A5A]">
            No detailed scale telemetry records logged yet.
          </div>
        ) : (
          <div className="divide-y divide-[#D8D8D8] rounded-[6px] border border-[#D8D8D8] bg-white">
            {measurements.map((m) => {
              const isBreach = m.discrepancyStatus === 'DISCREPANCY';
              return (
                <div key={m.id} className="space-y-1 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Scale className="h-3.5 w-3.5 text-[#191919]" />
                      <span className="font-mono font-bold tabular-nums text-[#191919]">
                        {m.weightKg.toFixed(3)} kg
                      </span>
                      <span className="rounded-[2px] border border-[#D8D8D8] bg-[#F2F2F2] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#191919]">
                        {m.direction} &middot; {m.purpose}
                      </span>
                      <span
                        className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                          isBreach
                            ? 'border-[#852929] bg-[#F4E9E9] text-[#852929]'
                            : 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]'
                        }`}
                      >
                        {formatSignedKg(m.varianceKg)}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] tabular-nums text-[#5A5A5A]">
                      {formatDateTime(m.capturedAt)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#5A5A5A]">
                    <span>Stability: {m.stabilitySource}</span>
                    {m.comPort && <span>&middot; Port: {m.comPort}</span>}
                    {m.rawPacket && <span>&middot; Raw: &quot;{m.rawPacket}&quot;</span>}
                    {m.measuredUnit !== 'kg' && (
                      <span>
                        &middot; Orig: {m.measuredWeight} {m.measuredUnit}
                      </span>
                    )}
                  </div>

                  {m.correctionReason && (
                    <div className="text-xs text-[#5A5A5A]">
                      Reason: <em>{m.correctionReason}</em>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
