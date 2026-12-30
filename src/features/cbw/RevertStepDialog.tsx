import React, { useMemo, useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { revertJobStep, type DashboardJob, type RevertableStep } from '../../lib/jobsApi';
import { getRevertableSteps } from './workflow';

interface RevertStepDialogProps {
  open: boolean;
  job: DashboardJob;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export const RevertStepDialog: React.FC<RevertStepDialogProps> = ({
  open,
  job,
  onClose,
  onSaved,
}) => {
  const options = useMemo(() => getRevertableSteps(job), [job]);
  const firstAvailable = options.find((opt) => !opt.blockedBy)?.step ?? options[0]?.step;

  const [selectedStep, setSelectedStep] = useState<RevertableStep | undefined>(
    firstAvailable
  );
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeOption = options.find((opt) => opt.step === selectedStep);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStep || !activeOption || activeOption.blockedBy) return;
    if (reason.trim().length < 5) {
      setError('Please enter a written reason (at least 5 characters).');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await revertJobStep({
        jobId: job.id,
        targetStep: selectedStep,
        reason: reason.trim(),
      });
      onSaved(
        `Reverted "${activeOption.label}" on ${job.jobNumber}. Logged permanently in Activity Logs.`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revert step.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Revert Workflow Step"
      sopTag="Admin Rollback"
      description={`${job.jobNumber} · BOE ${job.boeNumber} · ${job.customerName}`}
      width="lg"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 text-sm">
        <div className="flex items-start gap-2.5 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3.5 py-2.5 text-xs text-[#852929]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>Audit-logged rollback:</strong> Reverting clears the selected step so
            the team can redo it. Your name, timestamp, previous values, and reason are
            permanently recorded in <strong>Activity Logs</strong>.
          </div>
        </div>

        {options.length === 0 ? (
          <p className="rounded border border-[#D8D8D8] bg-[#F2F2F2]/60 px-3 py-4 text-center text-xs text-[#5A5A5A]">
            No revertible steps are currently available for this consignment.
          </p>
        ) : (
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#5A5A5A]">
              Select step to revert
            </label>
            <div className="space-y-2">
              {options.map((opt) => {
                const isSelected = selectedStep === opt.step;
                const isBlocked = Boolean(opt.blockedBy);
                return (
                  <button
                    key={opt.step}
                    type="button"
                    disabled={isBlocked}
                    onClick={() => setSelectedStep(opt.step)}
                    className={`w-full rounded-[4px] border px-3.5 py-2.5 text-left transition-colors ${
                      isBlocked
                        ? 'cursor-not-allowed border-[#E5E3DD] bg-[#F2F2F2]/60 opacity-60'
                        : isSelected
                          ? 'cursor-pointer border-[#852929] bg-[#F4E9E9]/50 ring-1 ring-[#852929]/20'
                          : 'cursor-pointer border-[#D8D8D8] bg-white hover:border-[#191919]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#191919]">{opt.label}</span>
                      {isBlocked && (
                        <span className="rounded bg-[#E5E3DD] px-2 py-0.5 text-[10px] font-semibold text-[#5A5A5A]">
                          {opt.blockedBy}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[#5A5A5A]">{opt.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="revert-reason"
            className="block text-xs font-bold uppercase tracking-wider text-[#5A5A5A]"
          >
            Reason for reverting (required)
          </label>
          <textarea
            id="revert-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Ops entered wrong bin location / weight reading needs correction after customer confirmation..."
            className="mt-1.5 w-full rounded-[4px] border border-[#C1C1C1] px-3 py-2 text-sm text-[#191919] focus:border-[#852929] focus:outline-none"
          />
        </div>

        {error && (
          <p className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs text-[#852929]">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-[#E5E3DD] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="h-10 cursor-pointer rounded-[4px] border border-[#D8D8D8] bg-white px-4 text-sm font-semibold text-[#191919] hover:bg-[#F2F2F2]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !selectedStep || Boolean(activeOption?.blockedBy)}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#852929] px-5 text-sm font-bold text-white hover:bg-[#6E2020] disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" />
            {busy ? 'Reverting…' : 'Confirm Revert'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
