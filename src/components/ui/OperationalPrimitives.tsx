import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import type { JobStatus } from '../../lib/jobsApi';

export type StampVariant = 'hold' | 'stamp' | 'compliant' | 'pending';

interface CustomsStampBadgeProps {
  label: string;
  variant?: StampVariant;
  icon?: React.ReactNode;
}

export const CustomsStampBadge: React.FC<CustomsStampBadgeProps> = ({
  label,
  variant = 'pending',
  icon,
}) => {
  const styles: Record<StampVariant, string> = {
    hold: 'border-[#852929] bg-[#F4E9E9] text-[#852929]',
    stamp: 'border-[#852929] bg-white text-[#852929]',
    compliant: 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]',
    pending: 'border-[#C1C1C1] bg-[#F2F2F2] text-[#5A5A5A]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[2px] border px-2 py-[3px] text-[10px] font-bold uppercase tracking-[0.12em] ${styles[variant]}`}
    >
      {icon}
      <span>{label}</span>
    </span>
  );
};

export const JobStatusBadge: React.FC<{ status: JobStatus }> = ({ status }) => {
  if (status === 'Weight Escalated') {
    return (
      <CustomsStampBadge
        variant="hold"
        label="HOLD · SOP 4.1.8"
        icon={<AlertTriangle className="h-3 w-3 shrink-0" />}
      />
    );
  }
  if (status === 'Gate Out Closed') {
    return (
      <CustomsStampBadge
        variant="compliant"
        label="GATE CLEARED"
        icon={<CheckCircle2 className="h-3 w-3 shrink-0 text-[#191919]" />}
      />
    );
  }
  if (status === 'Outpass Issued') {
    return (
      <CustomsStampBadge
        variant="stamp"
        label="OUTPASS ISSUED"
        icon={<FileCheck2 className="h-3 w-3 shrink-0" />}
      />
    );
  }
  if (status === 'NDC Cleared') {
    return (
      <CustomsStampBadge
        variant="stamp"
        label="NDC ISSUED"
        icon={<CheckCircle2 className="h-3 w-3 shrink-0" />}
      />
    );
  }
  if (status === 'Removal Requested') {
    return (
      <CustomsStampBadge
        variant="pending"
        label="REMOVAL QUEUED"
        icon={<Clock className="h-3 w-3 shrink-0" />}
      />
    );
  }
  if (status === 'Binned & GRA Issued' || status === 'Inspection Passed') {
    return (
      <CustomsStampBadge
        variant="compliant"
        label="IN BOND"
        icon={<CheckCircle2 className="h-3 w-3 shrink-0 text-[#191919]" />}
      />
    );
  }
  if (status === 'Vehicle Arrived' || status === 'Space Cert Issued') {
    return (
      <CustomsStampBadge
        variant="pending"
        label={status.toUpperCase()}
        icon={<Clock className="h-3 w-3 shrink-0" />}
      />
    );
  }

  return (
    <CustomsStampBadge
      variant="pending"
      label="AWAITING WEIGHMENT"
      icon={<Clock className="h-3 w-3 shrink-0" />}
    />
  );
};

export const CopyableRef: React.FC<{
  value: string;
  className?: string;
  label?: string;
}> = ({ value, className = '', label }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!value || value === '—') return;
    void navigator.clipboard?.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap font-mono tabular-nums ${className}`}>
      <span>{label || value}</span>
      {value && value !== '—' && (
        <button
          type="button"
          onClick={handleCopy}
          title={`Copy ${value}`}
          aria-label={`Copy ${value}`}
          className="inline-flex h-4 w-4 items-center justify-center rounded-[2px] text-[#5A5A5A] opacity-60 transition-opacity hover:bg-[#F2F2F2] hover:text-[#191919] hover:opacity-100 focus:opacity-100 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#191919]"
        >
          {copied ? <Check className="h-2.5 w-2.5 text-[#191919]" /> : <Copy className="h-2.5 w-2.5" />}
        </button>
      )}
    </span>
  );
};

export interface SopStageDefinition {
  step: number;
  shortTitle: string;
  title: string;
  sopRef: string;
  owner: string;
  description: string;
}

export const SOP_STAGES: SopStageDefinition[] = [
  {
    step: 1,
    shortTitle: 'BOE Intake',
    title: 'Inward BOE Registration',
    sopRef: 'SOP 4.1.1',
    owner: 'Admin / Keeper',
    description: '1:1 Into-Bond Bill of Entry mapped to unique Job Reference.',
  },
  {
    step: 2,
    shortTitle: 'Weighbridge',
    title: '9-Point Check & Weighment',
    sopRef: 'SOP 4.1.7–4.1.8',
    owner: 'Ops / Manager',
    description: 'OTL seal check, 9-point tally, live scale capture (±5 kg rule).',
  },
  {
    step: 3,
    shortTitle: 'Custody / Hold',
    title: 'Bonded Storage & Hold Clearance',
    sopRef: 'SOP 4.1.8–4.1.10',
    owner: 'Keeper / Customs',
    description: 'Clean custody & GRA, or Customs Bond Officer hold disposition.',
  },
  {
    step: 4,
    shortTitle: 'Removal Docs',
    title: 'Ex-Bond Removal Request',
    sopRef: 'SOP 4.2.1–4.2.5',
    owner: 'Admin / Ops',
    description: 'Sec 67/68/69 documents filed + delivery-zone scale verification.',
  },
  {
    step: 5,
    shortTitle: 'Accounts NDC',
    title: 'Invoice & No-Due Certificate',
    sopRef: 'SOP 4.2.6',
    owner: 'Accounts Team',
    description: 'Storage & handling tariff settled; NDC unlocks gate pass.',
  },
  {
    step: 6,
    shortTitle: 'Outpass & Gate',
    title: 'Outpass & Security Gate-Out',
    sopRef: 'SOP 4.2.8–4.2.9',
    owner: 'Admin & Security',
    description: 'Authorized Outpass issued; vehicle, OTL & signatures logged.',
  },
];

interface SopStageStepperProps {
  currentStage: number;
  hasHold: boolean;
  compact?: boolean;
  onSelectStage?: (step: number) => void;
}

export const SopStageStepper: React.FC<SopStageStepperProps> = ({
  currentStage,
  hasHold,
  compact = false,
  onSelectStage,
}) => {
  if (compact) {
    return (
      <div
        className="flex items-center gap-1"
        title={`Stage ${currentStage} of 6: ${SOP_STAGES[currentStage - 1]?.title || ''}${
          hasHold ? ' (Statutory Hold Active)' : ''
        }`}
      >
        {SOP_STAGES.map((stage) => {
          const isComplete = stage.step < currentStage || (stage.step === 6 && currentStage > 6);
          const isCurrent = stage.step === currentStage;
          const isHoldStep = hasHold && stage.step === 3;

          return (
            <span
              key={stage.step}
              className={`h-1.5 w-4 rounded-[2px] ${
                isHoldStep
                  ? 'bg-[#852929]'
                  : isComplete
                    ? 'bg-[#191919]'
                    : isCurrent
                      ? 'bg-[#852929]'
                      : 'bg-[#D8D8D8]'
              }`}
            />
          );
        })}
        <span className="ml-1 font-mono text-[10px] tabular-nums text-[#5A5A5A]">
          {Math.min(currentStage, 6)}/6
        </span>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {SOP_STAGES.map((stage) => {
        const isDone = currentStage > stage.step;
        const isActive = currentStage === stage.step;
        const isHoldHere = hasHold && stage.step === 3;
        const InteractiveTag = onSelectStage ? 'button' : 'div';

        return (
          <InteractiveTag
            key={stage.step}
            type={onSelectStage ? 'button' : undefined}
            onClick={onSelectStage ? () => onSelectStage(stage.step) : undefined}
            className={`flex flex-col justify-between rounded-[4px] border p-2.5 text-left transition-colors ${
              isHoldHere
                ? 'border-[#852929] bg-[#F4E9E9]'
                : isActive
                  ? 'border-[#191919] bg-[#191919] text-white'
                  : isDone
                    ? 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]'
                    : 'border-[#D8D8D8] bg-white text-[#5A5A5A]'
            } ${onSelectStage ? 'cursor-pointer hover:border-[#191919]' : ''}`}
          >
            <div className="flex items-center justify-between gap-1">
              <span
                className={`font-mono text-[10px] font-bold ${
                  isHoldHere
                    ? 'text-[#852929]'
                    : isActive
                      ? 'text-[#C1C1C1]'
                      : 'text-[#5A5A5A]'
                }`}
              >
                0{stage.step} · {stage.sopRef}
              </span>
              {isHoldHere ? (
                <ShieldAlert className="h-3.5 w-3.5 text-[#852929]" />
              ) : isDone ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-[#191919]" />
              ) : isActive ? (
                <span className="h-2 w-2 rounded-full bg-[#852929]" />
              ) : (
                <Lock className="h-3 w-3 text-[#C1C1C1]" />
              )}
            </div>

            <div className="mt-1.5">
              <div
                className={`text-xs font-bold leading-tight ${
                  isHoldHere
                    ? 'text-[#852929]'
                    : isActive
                      ? 'text-white'
                      : isDone
                        ? 'text-[#191919]'
                        : 'text-[#191919]'
                }`}
              >
                {stage.shortTitle}
              </div>
              <div
                className={`mt-0.5 text-[10px] ${
                  isHoldHere
                    ? 'text-[#6E2020]'
                    : isActive
                      ? 'text-[#C1C1C1]'
                      : 'text-[#5A5A5A]'
                }`}
              >
                {stage.owner}
              </div>
            </div>
          </InteractiveTag>
        );
      })}
    </div>
  );
};
