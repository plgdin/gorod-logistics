import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * Live Desk simulation — DESIGN-LIVE-DESK.md §7
 *
 * `deskStateAt(t)` is a pure function of cycle time. It never reads the
 * clock and never calls Math.random, so a given `t` always produces the
 * same frame (stable screenshots, testable states).
 *
 * The rAF loop only runs while the card is on-screen and the tab is
 * visible; elapsed time is banked while paused so the cycle resumes
 * where it stopped instead of jumping.
 */

export interface DeskSnapshot {
  /** Milliseconds into the current 12 s cycle. */
  elapsedMs: number;
  /** Live weighbridge value in kg (counts up, then settles). */
  weightKg: number;
  /** Manifest reference weight in kg. */
  manifestKg: number;
  /** Settled weight in kg — constant, the target the readout lands on. */
  settledWeightKg: number;
  settled: boolean;
  /** `null` until the capture settles; then the signed variance in kg. */
  varianceKg: number | null;
  varianceWithin: boolean;
  /** Capture progress 0 → 1, drives the capture bar. */
  progress: number;
  /** Current SOP stage, 1 → 6 (see SOP_STAGES). */
  stage: number;
  ndcIssued: boolean;
  outpassIssued: boolean;
  gateCleared: boolean;
  /** Increments on each stamp event so React re-mounts the stamp node. */
  stampKey: number;
}

export const DESK_CYCLE_MS = 12_000;

/** Synthetic demonstration values — no real consignment. */
export const DEMO = {
  jobRef: 'GL-JOB-2026-0047',
  boe: '4100 4478 2261',
  bay: 'BAY B-14',
  licence: 'TRV1U001',
  gatepass: 'GL-GP-2026-0183',
  manifestKg: 1246.2,
  settledWeightKg: 1247.6,
  varianceKg: 1.4,
  thresholdKg: 5.0,
} as const;

const T = {
  settle: 1_500,
  variance: 2_500,
  stageStep: 1_125,
  ndc: 7_000,
  outpass: 8_500,
  gate: 9_500,
} as const;

/** Wrap any input into `[0, DESK_CYCLE_MS)` so the cycle is periodic. */
const wrap = (t: number): number => ((t % DESK_CYCLE_MS) + DESK_CYCLE_MS) % DESK_CYCLE_MS;

const clamp = (n: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, n));

const easeOutCubic = (p: number): number => 1 - Math.pow(1 - p, 3);

export const deskStateAt = (t: number): DeskSnapshot => {
  const time = wrap(t);

  // Weighbridge capture: ease out onto the settled value, with a decaying
  // wobble so it reads as a live scale settling rather than a counter.
  const p = clamp(time / T.settle, 0, 1);
  const eased = easeOutCubic(p);
  const wobble = Math.sin(time / 45) * 4.5 * (1 - eased);
  const weightKg = Math.max(0, DEMO.settledWeightKg * eased + wobble);

  const settled = time >= T.settle;
  const stage =
    time < T.variance
      ? 1
      : Math.min(6, 1 + Math.floor((time - T.variance) / T.stageStep));

  const ndcIssued = time >= T.ndc;
  const outpassIssued = time >= T.outpass;
  const gateCleared = time >= T.gate;

  return {
    elapsedMs: time,
    weightKg,
    manifestKg: DEMO.manifestKg,
    settledWeightKg: DEMO.settledWeightKg,
    settled,
    varianceKg: settled ? DEMO.varianceKg : null,
    varianceWithin: settled,
    progress: eased,
    stage,
    ndcIssued,
    outpassIssued,
    gateCleared,
    stampKey: (ndcIssued ? 1 : 0) + (outpassIssued ? 1 : 0) + (gateCleared ? 1 : 0),
  };
};

/** The frame rendered when motion is reduced — a complete, readable state. */
export const DESK_FINAL_FRAME: DeskSnapshot = deskStateAt(DESK_CYCLE_MS - 1);

export const usePrefersReducedMotion = (): boolean => {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (!window.matchMedia) return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return reduced;
};

export const useDeskSimulation = (
  targetRef: RefObject<HTMLElement | null>,
): DeskSnapshot => {
  const reduced = usePrefersReducedMotion();
  const [snapshot, setSnapshot] = useState<DeskSnapshot>(() =>
    reduced ? DESK_FINAL_FRAME : deskStateAt(0),
  );

  const lastT = useRef(-1);

  useEffect(() => {
    if (reduced) {
      lastT.current = -1;
      setSnapshot(DESK_FINAL_FRAME);
      return;
    }

    let raf = 0;
    let running = false;
    /** Elapsed ms banked across previous run segments. */
    let banked = 0;
    /** performance.now() at the start of the current run segment. */
    let segmentStart = 0;
    let inView = true;
    let pageVisible = typeof document === 'undefined' || document.visibilityState === 'visible';

    const step = (now: number) => {
      raf = requestAnimationFrame(step);

      const shouldRun = inView && pageVisible;
      if (shouldRun && !running) {
        running = true;
        segmentStart = now;
      } else if (!shouldRun && running) {
        banked += now - segmentStart;
        running = false;
      }
      if (!running) return;

      const elapsed = banked + (now - segmentStart);
      const t = elapsed % DESK_CYCLE_MS;
      if (Math.abs(t - lastT.current) < 0.5) return;
      lastT.current = t;
      setSnapshot(deskStateAt(t));
    };

    const element = targetRef.current;
    let observer: IntersectionObserver | null = null;

    if (element && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          inView = entries.some((entry) => entry.isIntersecting);
        },
        { threshold: 0.15 },
      );
      observer.observe(element);
    }

    const onVisibility = () => {
      pageVisible = document.visibilityState === 'visible';
    };
    document.addEventListener('visibilitychange', onVisibility);

    raf = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reduced, targetRef]);

  return snapshot;
};

/** `1,247.600` — grouped, three decimals, tabular (readout tier, DESIGN-LIVE-DESK.md §4). */
export const formatWeight = (kg: number): string =>
  kg.toLocaleString('en-IN', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

/** `T+00:04.2` — cycle timecode. */
export const formatTimecode = (elapsedMs: number): string => {
  const totalSeconds = elapsedMs / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const tenths = Math.floor((totalSeconds * 10) % 10);
  return `T+${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
};
