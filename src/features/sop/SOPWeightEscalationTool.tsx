import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  Mail,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import { CBW_DETAILS } from './sopData';
import { CustomsStampBadge } from '../../components/ui/OperationalPrimitives';

export const SOPWeightEscalationTool: React.FC = () => {
  const [declaredWeight, setDeclaredWeight] = useState<string>('1000');
  const [actualWeight, setActualWeight] = useState<string>('1008');

  const declared = parseFloat(declaredWeight) || 0;
  const actual = parseFloat(actualWeight) || 0;
  const variance = actual - declared;
  const absVariance = Math.abs(variance);
  const exceedsThreshold = absVariance > CBW_DETAILS.weightThresholdKg;

  return (
    <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-6 text-[#191919] sm:p-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#D8D8D8] pb-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-[#852929]" />
            <h2 className="text-lg font-bold tracking-tight text-[#191919]">
              Weight Discrepancy Escalation Simulator (SOP 4.1.8)
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#5A5A5A]">
            Test manifest vs scale gross weight to verify Gorod Logistics&apos; mandatory internal
            escalation trigger.
          </p>
        </div>

        <div className="shrink-0 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2] px-4 py-2.5 text-right">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5A5A]">
            Internal Threshold
          </div>
          <div className="font-mono text-lg font-bold tabular-nums text-[#852929]">
            &plusmn;{CBW_DETAILS.weightThresholdKg} kg
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        <div>
          <label
            htmlFor="sim-declared"
            className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5A5A]"
          >
            Declared Reference Weight (BOE / Manifest)
          </label>
          <div className="relative">
            <input
              id="sim-declared"
              type="number"
              value={declaredWeight}
              onChange={(e) => setDeclaredWeight(e.target.value)}
              className="h-11 w-full rounded-[4px] border border-[#C1C1C1] bg-white px-3.5 pr-12 font-mono text-base font-bold tabular-nums text-[#191919] focus:border-[#191919] focus:outline-none focus:ring-2 focus:ring-[#191919]"
              placeholder="e.g. 1000"
            />
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold uppercase text-[#5A5A5A]">
              kg
            </span>
          </div>
        </div>

        <div>
          <label
            htmlFor="sim-actual"
            className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5A5A]"
          >
            Actual Scale Weight (Warehouse Certified Scale)
          </label>
          <div className="relative">
            <input
              id="sim-actual"
              type="number"
              value={actualWeight}
              onChange={(e) => setActualWeight(e.target.value)}
              className="h-11 w-full rounded-[4px] border border-[#C1C1C1] bg-white px-3.5 pr-12 font-mono text-base font-bold tabular-nums text-[#191919] focus:border-[#191919] focus:outline-none focus:ring-2 focus:ring-[#191919]"
              placeholder="e.g. 1008"
            />
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold uppercase text-[#5A5A5A]">
              kg
            </span>
          </div>
        </div>
      </div>

      {/* Variance Display Bar */}
      <div
        className={`mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[4px] border p-4 ${
          exceedsThreshold
            ? 'border-[#852929] bg-[#F4E9E9]'
            : 'border-[#D8D8D8] bg-[#F2F2F2]'
        }`}
      >
        <div className="flex items-center gap-3">
          {exceedsThreshold ? (
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#852929]" />
          ) : (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#191919]" />
          )}
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5A5A]">
              Computed Scale Delta
            </div>
            <div className="font-mono text-lg font-bold tabular-nums text-[#191919]">
              {variance > 0 ? `+${variance.toFixed(2)}` : variance.toFixed(2)} kg{' '}
              <span className="text-xs font-normal text-[#5A5A5A]">
                ({absVariance.toFixed(2)} kg absolute delta)
              </span>
            </div>
          </div>
        </div>

        <CustomsStampBadge
          variant={exceedsThreshold ? 'hold' : 'compliant'}
          icon={
            exceedsThreshold ? (
              <ShieldAlert className="h-3.5 w-3.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )
          }
          label={exceedsThreshold ? 'ESCALATION MANDATORY' : 'WITHIN TOLERANCE'}
        />
      </div>

      {/* Action Protocol Feedback */}
      <div className="mt-5">
        {exceedsThreshold ? (
          <div className="space-y-4 rounded-[6px] border border-[#852929] bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#852929]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Statutory Hold Protocol Activated: Discrepancy Exceeds &plusmn;5 kg</span>
            </div>

            <p className="text-xs leading-relaxed text-[#5A5A5A]">
              Measured difference of{' '}
              <strong className="font-mono text-[#191919]">{absVariance.toFixed(2)} kg</strong>{' '}
              triggers mandatory escalation under SOP Section 4.1.8:
            </p>

            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: FileSpreadsheet,
                  title: '1. ERP Logging',
                  body: 'Operations records actual weight, declared weight, and variance against the Job Number.',
                },
                {
                  icon: ArrowRight,
                  title: '2. Internal Alert',
                  body: 'Warehouse Manager immediately alerts Admin Compliance and the Warehouse Keeper.',
                },
                {
                  icon: Mail,
                  title: '3. Customs Email',
                  body: 'Admin notifies Customs Bond Officer with Job Number, weight delta, and evidence.',
                },
                {
                  icon: Camera,
                  title: '4. Onsite Hold',
                  body: 'Consignment remains frozen in acceptance zone pending Bond Officer disposition.',
                },
              ].map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.title}
                    className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-3"
                  >
                    <div className="mb-1 flex items-center gap-1.5 font-bold text-[#852929]">
                      <Icon className="h-3.5 w-3.5" />
                      <span>{step.title}</span>
                    </div>
                    <p className="text-xs leading-snug text-[#5A5A5A]">{step.body}</p>
                  </div>
                );
              })}
            </div>

            <div className="rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2] p-3 text-xs text-[#5A5A5A]">
              <strong className="text-[#191919]">Statutory Note:</strong> The &plusmn;5 kg trigger
              is Gorod Logistics&apos; internal tolerance. Stricter Customs orders or package-count
              shortages/excesses take immediate precedence.
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4 text-xs text-[#191919]">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#191919]" />
            <div>
              <strong>Standard Intake Flow:</strong> Variance of{' '}
              <span className="font-mono font-bold">{absVariance.toFixed(2)} kg</span> is within
              tolerance (&le; &plusmn;5 kg). Cargo proceeds directly to 360&deg; photography,
              barcode generation, and bay storage without escalation.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
