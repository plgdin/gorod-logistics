import React, { useRef } from 'react';
import { Check, Clock, Lock } from 'lucide-react';
import { CustomsStampBadge, SOP_STAGES } from '../../components/ui/OperationalPrimitives';
import './livedesk.css';
import { formatSignedKg } from '../../lib/format';
import {
  DEMO,
  formatTimecode,
  formatWeight,
  useDeskSimulation,
} from './useDeskSimulation';

/**
 * Live Desk — the hero console.
 * Page spec: DESIGN-LIVE-DESK.md §6
 *
 * Every status label is rendered through `CustomsStampBadge` and every stage
 * through `SOP_STAGES`, so the marketing page speaks the same vocabulary as
 * the operational desk. All figures are synthetic demonstration data.
 */

const stampFor = (s: ReturnType<typeof useDeskSimulation>) => {
  if (s.gateCleared) return { label: 'GATE CLEARED', variant: 'compliant' as const };
  if (s.outpassIssued) return { label: 'OUTPASS ISSUED', variant: 'stamp' as const };
  if (s.ndcIssued) return { label: 'NDC ISSUED', variant: 'stamp' as const };
  return { label: 'IN BOND', variant: 'compliant' as const };
};

interface ChainChipProps {
  label: string;
  open: boolean;
  fresh: boolean;
}

const ChainChip: React.FC<ChainChipProps> = ({ label, open, fresh }) => (
  <span className={`ld-chip${open ? ' is-open' : ''}${open && fresh ? ' is-fresh' : ''}`}>
    {open ? <Check className="h-3 w-3 shrink-0" /> : <Lock className="h-3 w-3 shrink-0" />}
    <span>{label}</span>
  </span>
);

export const LiveDeskCard: React.FC = () => {
  const cardRef = useRef<HTMLDivElement>(null);
  const s = useDeskSimulation(cardRef);
  const stamp = stampFor(s);

  const capture = s.progress;

  return (
    <div
      ref={cardRef}
      className="ld-card w-full"
      aria-hidden="true"
      data-testid="live-desk-card"
    >
      {/* top bar */}
      <div className="ld-topbar">
        <span className="ld-live">
          <span className="ld-dot" />
          CBW desk · live view
        </span>
        <span className="ld-timecode">{formatTimecode(s.elapsedMs)}</span>
      </div>

      {/* identity */}
      <div className="ld-identity">
        <div className="min-w-0">
          <div className="ld-jobref">{DEMO.jobRef}</div>
          <div className="ld-metaline">
            BOE {DEMO.boe} · {DEMO.bay} · {DEMO.licence}
          </div>
        </div>
        <span key={s.stampKey} className="ld-stamp is-fresh shrink-0">
          <CustomsStampBadge label={stamp.label} variant={stamp.variant} />
        </span>
      </div>

      {/* weighbridge */}
      <div className="ld-weigh">
        <div className="ld-label">
          <span>Weighbridge · capture 03</span>
          <span>{s.settled ? 'stable' : 'receiving'}</span>
        </div>

        <div className="ld-readout">
          <span className="ld-readout__value">{formatWeight(s.weightKg)}</span>
          <span className="ld-readout__unit">KG</span>
          <span className="ld-readout__manifest">
            manifest {formatWeight(s.manifestKg)} kg
          </span>
        </div>

        <div className="ld-capture">
          <span
            className={`ld-capture__fill${s.settled ? ' is-settled' : ''}`}
            style={{ transform: `scaleX(${capture.toFixed(4)})` }}
          />
        </div>

        <div className="ld-variance">
          <span>variance</span>
          <span className="ld-variance__value">{formatSignedKg(s.varianceKg)}</span>
          <span>·</span>
          <span>limit ±{DEMO.thresholdKg.toFixed(1)} kg</span>
          <span className="ml-auto">
            {s.settled ? (
              <CustomsStampBadge label="WITHIN THRESHOLD" variant="compliant" icon={<Check className="h-3 w-3" />} />
            ) : (
              <CustomsStampBadge label="AWAITING WEIGHMENT" variant="pending" icon={<Clock className="h-3 w-3" />} />
            )}
          </span>
        </div>
      </div>

      {/* statutory pipeline */}
      <ol className="ld-stages" aria-hidden="true">
        {SOP_STAGES.map((stage) => {
          const done = stage.step < s.stage;
          const active = stage.step === s.stage;
          return (
            <li
              key={stage.step}
              className={`ld-stage${active ? ' is-active' : done ? ' is-done' : ''}`}
            >
              <span className="ld-stage__num">{String(stage.step).padStart(2, '0')}</span>
              <span className="ld-stage__name">{stage.shortTitle}</span>
            </li>
          );
        })}
      </ol>

      {/* clearance chain */}
      <div className="ld-gate">
        <div className="ld-label">
          <span>Clearance chain</span>
          <span>SOP 4.2.6</span>
        </div>

        <div className="ld-chain">
          <ChainChip label="NDC" open={s.ndcIssued} fresh={s.stampKey === 1} />
          <ChainChip label="Outpass" open={s.outpassIssued} fresh={s.stampKey === 2} />
          <ChainChip label="Gate" open={s.gateCleared} fresh={s.stampKey === 3} />
        </div>

        <div className="ld-gatepass">
          <span className={`ld-gatepass__ref${s.outpassIssued ? ' is-open' : ''}`}>
            {DEMO.gatepass}
          </span>
          <span className={`ld-gatepass__state${s.gateCleared ? ' is-open' : ''}`}>
            {s.gateCleared ? (
              <>
                <Check className="h-3 w-3" /> cleared
              </>
            ) : s.outpassIssued ? (
              <>
                <Check className="h-3 w-3" /> authorised
              </>
            ) : (
              <>
                <Lock className="h-3 w-3" /> locked
              </>
            )}
          </span>
        </div>
      </div>

      {/* disclosure */}
      <div className="ld-footnote">
        <span>demonstration record · not a live consignment</span>
        <span>CBW {DEMO.licence}</span>
      </div>
    </div>
  );
};

/** Screen-reader summary — the card itself is `aria-hidden` (decorative demo). */
export const LiveDeskSummary: React.FC = () => (
  <p className="sr-only">
    Demonstration of the Gorod Logistics bonded workflow: a bill of entry is registered
    against a single job reference, the weighbridge captures 1,247.600 kg against a
    manifest of 1,246.200 kg, the variance stays inside the 5 kg statutory limit, the
    consignment moves through custody and removal, accounts issue the no-dues
    certificate, and the gatepass is cleared for gate-out.
  </p>
);
