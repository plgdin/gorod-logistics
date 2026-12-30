import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  GitFork,
  Lock,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import type { UserRole } from '../auth/AuthContext';
import type { DashboardJob } from '../../lib/jobsApi';
import { formatKg, formatSignedKg } from '../../lib/format';
import { CopyableRef, JobStatusBadge } from '../../components/ui/OperationalPrimitives';
import {
  analyzeJobWorkflow,
  buildSopProcessSteps,
  getRevertableSteps,
  getRolePermissions,
  type JobActionKind,
  type RoleAction,
  type SopParallelTrack,
  type SopProcessStep,
} from './workflow';
import { ActivityLogsPanel } from './ActivityLogsPanel';
import { OrderDocumentsAndExpensesPanel } from './OrderDocumentsAndExpensesPanel';
import { JobWeighingHistory } from '../weighing/JobWeighingHistory';

interface ConsignmentStepPipelineProps {
  job: DashboardJob;
  currentRole: UserRole | null;
  thresholdKg: number;
  historyRefreshKey: number;
  canViewActivityLogs: boolean;
  canViewWeighingAudit: boolean;
  onAction: (kind: JobActionKind, job: DashboardJob) => void;
  onRevertStep?: (job: DashboardJob) => void;
  onSaved: (message: string) => void;
}

const ActionButton: React.FC<{
  action: RoleAction;
  onClick: () => void;
}> = ({ action, onClick }) => {
  const isUrgent =
    action.kind === 'customs_notice' ||
    action.kind === 'outpass' ||
    action.kind === 'resolve_hold';

  const classes = action.primary
    ? isUrgent
      ? 'bg-[#852929] text-white hover:bg-[#6E2020]'
      : 'bg-[#191919] text-white hover:bg-[#333333]'
    : 'border border-[#D8D8D8] bg-white text-[#191919] hover:bg-[#F2F2F2]';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-11 cursor-pointer items-center whitespace-nowrap rounded-[4px] px-5 text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#191919] focus-visible:ring-offset-1 ${classes}`}
    >
      {action.label}
    </button>
  );
};

const TrackCard: React.FC<{
  track: SopParallelTrack;
  onAction: (kind: JobActionKind) => void;
}> = ({ track, onAction }) => {
  const isDone = track.status === 'done';
  const isLocked = track.status === 'locked';

  return (
    <div
      className={`flex flex-col justify-between gap-3 rounded-[4px] border p-3.5 ${
        isLocked
          ? 'border-[#D8D8D8] bg-[#F2F2F2]/60 text-[#5A5A5A]'
          : isDone
            ? 'border-[#D8D8D8] bg-[#F2F2F2]/40 text-[#191919]'
            : 'border-[#191919] bg-white text-[#191919]'
      }`}
    >
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-[#191919]">{track.title}</span>
          {isDone ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#191919]" />
          ) : isLocked ? (
            <Lock className="h-4 w-4 shrink-0 text-[#C1C1C1]" />
          ) : null}
        </div>
        <div className="text-xs text-[#5A5A5A]">{track.owner}</div>
        {!isDone && track.summary && (
          <p className="pt-1 text-xs leading-relaxed text-[#5A5A5A]">{track.summary}</p>
        )}
        {track.evidence.length > 0 && (
          <div className="pt-1 text-xs font-medium text-[#191919] tabular-nums">
            {track.evidence.map((ev) => `${ev.label}: ${ev.value}`).join(' · ')}
          </div>
        )}
      </div>

      {track.actions.length > 0 && (
        <div className="pt-1">
          {track.actions.map((action) => (
            <ActionButton
              key={action.kind + action.label}
              action={action}
              onClick={() => onAction(action.kind)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const StepRow: React.FC<{
  step: SopProcessStep;
  isLast: boolean;
  onAction: (kind: JobActionKind) => void;
}> = ({ step, isLast, onAction }) => {
  const [expanded, setExpanded] = useState(false);

  const isDone = step.status === 'done';
  const isHold = step.status === 'hold';
  const isLocked = step.status === 'locked';
  const isParallel = step.status === 'parallel';

  // Keep completed and locked steps ultra-compact (1 line) so active steps stay front-and-center.
  const isCompactStep = (isDone && !step.actions.length) || isLocked;

  const nodeCircle = isHold ? (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#852929] text-white">
      <ShieldAlert className="h-4 w-4" />
    </div>
  ) : isDone ? (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#191919] text-white">
      <CheckCircle2 className="h-4 w-4" />
    </div>
  ) : isLocked ? (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D8D8D8] bg-[#F2F2F2] text-xs font-bold text-[#5A5A5A] tabular-nums">
      {step.stepCode}
    </div>
  ) : (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#852929] bg-[#F4E9E9] text-xs font-bold text-[#852929] tabular-nums">
      {step.stepCode}
    </div>
  );

  if (isCompactStep) {
    const compactEvidence = step.evidence.map((e) => e.value).join(' · ');

    return (
      <div className="relative flex gap-3">
        <div className="flex flex-col items-center">
          {nodeCircle}
          {!isLast && (
            <div className={`my-1 w-px flex-1 ${isDone ? 'bg-[#191919]' : 'bg-[#D8D8D8]'}`} />
          )}
        </div>

        <div
          className={`mb-2.5 flex-1 rounded-[6px] border px-4 py-2.5 ${
            isLocked
              ? 'border-[#D8D8D8] bg-[#F2F2F2]/40 text-[#5A5A5A]'
              : 'border-[#D8D8D8] bg-white text-[#191919]'
          }`}
        >
          <button
            type="button"
            disabled={isLocked}
            onClick={() => setExpanded((prev) => !prev)}
            className={`flex w-full items-center justify-between gap-3 text-left ${
              isLocked ? 'cursor-default' : 'cursor-pointer'
            }`}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <span className="text-sm font-bold">{step.title}</span>
              {compactEvidence && (
                <span className="truncate text-xs font-medium text-[#5A5A5A] tabular-nums">
                  &middot; {compactEvidence}
                </span>
              )}
            </div>
            {isLocked ? (
              <Lock className="h-4 w-4 shrink-0 text-[#C1C1C1]" />
            ) : (
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#5A5A5A] transition-transform ${
                  expanded ? 'rotate-180' : ''
                }`}
              />
            )}
          </button>

          {expanded && !isLocked && (
            <div className="mt-2 border-t border-[#D8D8D8] pt-2 text-sm text-[#5A5A5A]">
              {step.summary}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex gap-3">
      <div className="flex flex-col items-center">
        {nodeCircle}
        {!isLast && (
          <div className={`my-1 w-px flex-1 ${isHold ? 'bg-[#852929]' : 'bg-[#D8D8D8]'}`} />
        )}
      </div>

      <div
        className={`mb-3 flex-1 rounded-[6px] border p-4 ${
          isHold ? 'border-[#852929] bg-[#F4E9E9]/45' : 'border-[#191919] bg-white'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className={`text-base font-bold ${isHold ? 'text-[#852929]' : 'text-[#191919]'}`}>
                {step.title}
              </h3>
              {isParallel && (
                <span className="inline-flex items-center gap-1 rounded-[3px] bg-[#191919] px-2 py-0.5 text-xs font-semibold text-white">
                  <GitFork className="h-3.5 w-3.5" />
                  Parallel
                </span>
              )}
            </div>
            <p className={`mt-1 text-sm ${isHold ? 'text-[#6E2020]' : 'text-[#5A5A5A]'}`}>
              {step.summary}
            </p>
          </div>

          {!step.parallelTracks && step.actions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {step.actions.map((action) => (
                <ActionButton
                  key={action.kind + action.label}
                  action={action}
                  onClick={() => onAction(action.kind)}
                />
              ))}
            </div>
          )}
        </div>

        {step.waitingHint && (
          <div className="mt-2.5 text-sm font-semibold text-[#191919]">{step.waitingHint}</div>
        )}

        {step.evidence.length > 0 && (
          <div className="mt-2.5 text-xs font-medium text-[#5A5A5A] tabular-nums">
            {step.evidence.map((ev) => `${ev.label}: ${ev.value}`).join(' · ')}
          </div>
        )}

        {step.parallelTracks && step.parallelTracks.length > 0 && (
          <div
            className={`mt-3 grid grid-cols-1 gap-3 ${
              step.parallelTracks.length >= 3 ? 'xl:grid-cols-3' : 'md:grid-cols-2'
            }`}
          >
            {step.parallelTracks.map((track) => (
              <TrackCard key={track.id} track={track} onAction={onAction} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const ConsignmentStepPipeline: React.FC<ConsignmentStepPipelineProps> = ({
  job,
  currentRole,
  thresholdKg,
  historyRefreshKey,
  canViewActivityLogs,
  canViewWeighingAudit,
  onAction,
  onRevertStep,
  onSaved,
}) => {
  const [showAuditPanels, setShowAuditPanels] = useState(false);

  const workflow = useMemo(() => analyzeJobWorkflow(job, currentRole), [job, currentRole]);
  const perms = useMemo(() => getRolePermissions(currentRole), [currentRole]);
  const revertableSteps = useMemo(() => getRevertableSteps(job), [job]);
  const steps = useMemo(
    () => buildSopProcessSteps(job, currentRole, thresholdKg),
    [job, currentRole, thresholdKg]
  );

  const deltaBreach =
    job.weightVarianceKg !== undefined && Math.abs(job.weightVarianceKg) > thresholdKg;

  return (
    <div className="rounded-[6px] border border-[#D8D8D8] bg-white">
      {/* Clean 2-line Consignment Header */}
      <div className="border-b border-[#D8D8D8] px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <CopyableRef
              value={job.jobNumber}
              className="text-xl font-bold text-[#191919] tabular-nums"
            />
            <JobStatusBadge status={job.status} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {perms.canRevertSteps && onRevertStep && revertableSteps.length > 0 && (
              <button
                type="button"
                onClick={() => onRevertStep(job)}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#852929]/50 bg-[#F4E9E9]/40 px-3 text-xs font-bold text-[#852929] transition-colors hover:bg-[#F4E9E9]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Revert Step</span>
              </button>
            )}
            <span className="text-sm font-semibold text-[#5A5A5A]">
              Owner: <strong className="text-[#191919]">{workflow.waitingOnRole}</strong>
            </span>
          </div>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#5A5A5A] tabular-nums">
          <span className="font-semibold text-[#191919]">{job.customerName}</span>
          <span>&middot;</span>
          <CopyableRef value={job.boeNumber} className="text-sm text-[#191919]" />
          <span>&middot;</span>
          <span>{job.cargoDesc}</span>
          <span>&middot;</span>
          <span>{job.packages} pkgs</span>
          <span>&middot;</span>
          <span className={deltaBreach ? 'font-semibold text-[#852929]' : 'text-[#191919]'}>
            {job.actualWeightKg != null
              ? `${formatKg(job.declaredWeightKg)} → ${formatKg(job.actualWeightKg)} (${formatSignedKg(job.weightVarianceKg)})`
              : `${formatKg(job.declaredWeightKg)} (scale pending)`}
          </span>
        </div>
      </div>

      {/* Clear Next-Step Banner for All Involved Roles */}
      {!workflow.isCompleted && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-b px-5 py-2.5 text-xs ${
            workflow.isHold
              ? 'border-[#852929]/30 bg-[#F4E9E9] text-[#852929]'
              : 'border-[#D8D8D8] bg-[#FAF9F6] text-[#191919]'
          }`}
        >
          <div className="space-y-0.5">
            <span className="font-bold uppercase tracking-wider">
              Next Step · {workflow.stageLabel} ({workflow.sopRef})
            </span>
            <p className={workflow.isHold ? 'text-[#852929]' : 'text-[#5A5A5A]'}>
              {workflow.nextStepSummary}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-[4px] border px-2.5 py-1 text-[11px] font-bold ${
              workflow.isHold
                ? 'border-[#852929] bg-white text-[#852929]'
                : 'border-[#191919] bg-white text-[#191919]'
            }`}
          >
            Action by: {workflow.waitingOnRole}
          </span>
        </div>
      )}

      {/* Step-by-Step SOP Flow */}
      <div className="p-5">
        <div>
          {steps.map((step, index) => (
            <StepRow
              key={step.id}
              step={step}
              isLast={index === steps.length - 1}
              onAction={(kind) => onAction(kind, job)}
            />
          ))}
        </div>

        <OrderDocumentsAndExpensesPanel
          job={job}
          currentRole={currentRole}
          refreshKey={historyRefreshKey}
          onSaved={onSaved}
        />

        {(canViewWeighingAudit || canViewActivityLogs) && (
          <div className="mt-2 border-t border-[#D8D8D8] pt-3">
            <button
              type="button"
              onClick={() => setShowAuditPanels((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-between rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 px-4 py-3 text-left text-sm font-semibold text-[#191919] transition-colors hover:bg-[#F2F2F2]"
            >
              <span>Audit &amp; Weighing History</span>
              {showAuditPanels ? (
                <ChevronDown className="h-4 w-4 text-[#5A5A5A]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#5A5A5A]" />
              )}
            </button>

            {showAuditPanels && (
              <div className="mt-3 space-y-4">
                {canViewWeighingAudit && (
                  <JobWeighingHistory
                    jobId={job.id}
                    refreshKey={historyRefreshKey}
                    canReviewException={
                      currentRole === 'warehouse_keeper' ||
                      currentRole === 'admin_compliance' ||
                      currentRole === 'warehouse_manager'
                    }
                    canResolveException={
                      currentRole === 'warehouse_keeper' ||
                      currentRole === 'customs_bond_officer'
                    }
                    onUpdated={onSaved}
                  />
                )}

                {canViewActivityLogs && (
                  <ActivityLogsPanel
                    compact
                    refreshKey={historyRefreshKey}
                    entityIds={[
                      job.id,
                      ...(job.receiptId ? [job.receiptId] : []),
                      ...(job.removalId ? [job.removalId] : []),
                    ]}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
