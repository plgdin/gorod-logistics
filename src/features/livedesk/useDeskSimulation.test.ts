import { describe, expect, it } from 'vitest';
import {
  DESK_CYCLE_MS,
  DESK_FINAL_FRAME,
  DEMO,
  deskStateAt,
  formatTimecode,
  formatWeight,
} from './useDeskSimulation';

describe('deskStateAt', () => {
  it('is deterministic — the same t always produces the same frame', () => {
    for (const t of [0, 420, 1499, 2500, 5000, 7000, 9500, 11999]) {
      expect(deskStateAt(t)).toEqual(deskStateAt(t));
    }
  });

  it('starts at zero weight with no variance and stage 1', () => {
    const frame = deskStateAt(0);
    expect(frame.weightKg).toBe(0);
    expect(frame.varianceKg).toBeNull();
    expect(frame.stage).toBe(1);
    expect(frame.stampKey).toBe(0);
  });

  it('settles exactly on the manifest variance and stays monotonic in state', () => {
    const settled = deskStateAt(1500);
    expect(settled.weightKg).toBeCloseTo(DEMO.settledWeightKg, 6);
    expect(settled.settled).toBe(true);
    expect(settled.varianceKg).toBe(DEMO.varianceKg);
    expect(settled.varianceWithin).toBe(true);
    expect(settled.progress).toBe(1);
  });

  it('never reports a negative weight while counting up', () => {
    for (let t = 0; t <= 1500; t += 25) {
      expect(deskStateAt(t).weightKg).toBeGreaterThanOrEqual(0);
    }
  });

  it('advances the SOP stages 1 → 6 across the cycle', () => {
    expect(deskStateAt(2499).stage).toBe(1);
    expect(deskStateAt(3625).stage).toBe(2);
    expect(deskStateAt(7000).stage).toBe(5);
    expect(deskStateAt(8500).stage).toBe(6);
    expect(deskStateAt(11999).stage).toBe(6);
  });

  it('unlocks the clearance chain in order', () => {
    const before = deskStateAt(6999);
    expect(before.ndcIssued).toBe(false);
    expect(before.outpassIssued).toBe(false);
    expect(before.gateCleared).toBe(false);

    const atNdc = deskStateAt(7000);
    expect(atNdc.ndcIssued).toBe(true);
    expect(atNdc.outpassIssued).toBe(false);
    expect(atNdc.stampKey).toBe(1);

    const atOutpass = deskStateAt(8500);
    expect(atOutpass.outpassIssued).toBe(true);
    expect(atOutpass.gateCleared).toBe(false);
    expect(atOutpass.stampKey).toBe(2);

    const atGate = deskStateAt(9500);
    expect(atGate.gateCleared).toBe(true);
    expect(atGate.stampKey).toBe(3);
  });

  it('wraps cleanly at the cycle boundary', () => {
    expect(deskStateAt(DESK_CYCLE_MS)).toEqual(deskStateAt(0));
    expect(deskStateAt(-500)).toEqual(deskStateAt(DESK_CYCLE_MS - 500));
    expect(deskStateAt(DESK_CYCLE_MS + 999)).toEqual(deskStateAt(999));
  });

  it('ships a complete, readable final frame for reduced motion', () => {
    expect(DESK_FINAL_FRAME.settled).toBe(true);
    expect(DESK_FINAL_FRAME.stage).toBe(6);
    expect(DESK_FINAL_FRAME.gateCleared).toBe(true);
    expect(DESK_FINAL_FRAME.stampKey).toBe(3);
    expect(DESK_FINAL_FRAME.weightKg).toBeCloseTo(DEMO.settledWeightKg, 6);
  });
});

describe('readout formatters', () => {
  it('formats the weighbridge readout to three decimals', () => {
    expect(formatWeight(1247.6)).toBe('1,247.600');
    expect(formatWeight(0)).toBe('0.000');
  });

  it('formats the cycle timecode', () => {
    expect(formatTimecode(0)).toBe('T+00:00.0');
    expect(formatTimecode(4200)).toBe('T+00:04.2');
    expect(formatTimecode(61_500)).toBe('T+01:01.5');
  });
});
