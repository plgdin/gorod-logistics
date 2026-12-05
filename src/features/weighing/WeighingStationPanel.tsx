import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bluetooth,
  CheckCircle2,
  Plug,
  PlugZap,
  RefreshCw,
  Scale,
  Terminal,
  Unplug,
  WifiOff,
} from 'lucide-react';
import { SelectDropdown, type SelectOption } from '../../components/ui/SelectDropdown';
import { formatDateTime, formatKg, formatSignedKg } from '../../lib/format';
import { calculateWeightDiscrepancy, DEFAULT_WEIGHT_THRESHOLD_KG } from './weightEngine';
import type {
  CapturedScaleReading,
  SimulatorScenarioId,
} from './types';
import { useScaleBridge } from './useScaleBridge';

interface WeighingStationPanelProps {
  direction: 'inward' | 'outward';
  jobNumber: string;
  boeNumber: string;
  referenceWeightKg: number;
  thresholdKg?: number;
  isAuthorized: boolean;
  isTransactionValid: boolean;
  capturedReading: CapturedScaleReading | null;
  onCapture: (reading: CapturedScaleReading) => void;
  onClearCapture?: () => void;
}

const BAUD_OPTIONS: Array<SelectOption<string>> = [
  2400, 4800, 9600, 19200, 38400, 57600, 115200,
].map((b) => ({
  value: String(b),
  label: `${b}`,
  badge: b === 9600 ? 'Default' : undefined,
  mono: true,
}));

const SOURCE_MODE_OPTIONS: Array<SelectOption<'hardware' | 'simulator'>> = [
  {
    value: 'hardware',
    label: 'Hardware (HC-05 SPP)',
    badge: 'LIVE',
    description: 'Production serial/Bluetooth weighbridge bridge',
  },
  {
    value: 'simulator',
    label: 'QA Simulator (Non-Prod)',
    badge: 'QA ONLY',
    description: 'Diagnostic test packets — blocked from production save',
  },
];

const SIMULATOR_OPTIONS: Array<SelectOption<SimulatorScenarioId>> = [
  { value: 'heavy_1254_2', label: '1254.2 kg (Stable)', badge: 'PASS', mono: true },
  { value: 'decimal_24_6', label: '24.6 kg (Stable)', badge: 'PASS', mono: true },
  { value: 'small_1kg', label: '1.0 kg (Stable)', badge: 'PASS', mono: true },
  { value: 'zero', label: '0.0 kg (Zero)', badge: 'ZERO', mono: true },
  { value: 'within_threshold_103', label: '103.0 kg (Within ±5)', badge: 'OK', mono: true },
  { value: 'exact_boundary_105', label: '105.0 kg (Exact +5)', badge: 'EDGE', mono: true },
  { value: 'breach_105_1', label: '105.1 kg (Discrepancy >5)', badge: 'HOLD', mono: true },
  { value: 'breach_94_9', label: '94.9 kg (Discrepancy <-5)', badge: 'HOLD', mono: true },
  { value: 'unstable', label: 'Unstable stream', badge: 'WAIT' },
  { value: 'software_stable_stream', label: 'Software stability stream', badge: 'SW' },
  { value: 'negative', label: 'Negative (-2.4 kg)', badge: 'ERR' },
  { value: 'overload', label: 'Overload (OL)', badge: 'OL' },
  { value: 'malformed', label: 'Malformed packet', badge: 'ERR' },
  { value: 'disconnect', label: 'Drop connection', badge: 'DROP' },
];

export const WeighingStationPanel: React.FC<WeighingStationPanelProps> = ({
  direction,
  jobNumber,
  boeNumber,
  referenceWeightKg,
  thresholdKg = DEFAULT_WEIGHT_THRESHOLD_KG,
  isAuthorized,
  isTransactionValid,
  capturedReading,
  onCapture,
  onClearCapture,
}) => {
  const bridge = useScaleBridge(true);
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  const isConnected =
    bridge.connectionState === 'CONNECTED' || bridge.connectionState === 'RECEIVING';

  const portOptions = useMemo<Array<SelectOption<string>>>(() => {
    if (bridge.ports.length === 0) {
      return [{ value: '', label: 'No COM ports discovered', disabled: true }];
    }
    return bridge.ports.map((p) => ({
      value: p.port,
      label: p.port,
      badge: p.isBluetooth ? 'BT SPP' : 'SERIAL',
      description: p.description,
      mono: true,
    }));
  }, [bridge.ports]);

  const readingStatus = useMemo(() => {
    if (!isConnected) {
      return {
        label: 'NO DEVICE CONNECTED',
        isAlert: false,
        detail: 'Connect the HC-05 Bluetooth scale via the local bridge.',
      };
    }
    if (!bridge.liveReading) {
      return {
        label: 'CONNECTED · NO DATA',
        isAlert: false,
        detail:
          'Serial port is open, but the indicator has not transmitted weight bytes yet.',
      };
    }
    if (bridge.liveReading.overload) {
      return {
        label: 'OVERLOAD',
        isAlert: true,
        detail: 'Scale reports overload condition. Remove excess load before weighing.',
      };
    }
    if (bridge.liveReading.invalid || bridge.liveReading.weight === null) {
      return {
        label: 'INVALID PACKET',
        isAlert: true,
        detail: bridge.liveReading.error || 'Unrecognized serial packet.',
      };
    }
    if (bridge.liveReading.weight <= 0) {
      return {
        label: 'ZERO / NON-POSITIVE',
        isAlert: false,
        detail: 'Place cargo on scale platform to capture a positive net cargo weight.',
      };
    }
    if (!bridge.liveReading.stable) {
      return {
        label: 'RECEIVING · UNSTABLE',
        isAlert: false,
        detail: 'Waiting for scale reading to stabilize before capture.',
      };
    }
    return {
      label:
        bridge.liveReading.stabilitySource === 'DEVICE'
          ? 'STABLE · DEVICE CONFIRMED'
          : 'STABLE · SOFTWARE ESTIMATED',
      isAlert: false,
      detail:
        bridge.liveReading.stabilitySource === 'DEVICE'
          ? 'Hardware indicator confirmed stable reading.'
          : 'Software window confirmed stability (indicator did not send stability flag).',
    };
  }, [bridge.liveReading, isConnected]);

  const canCaptureLive = Boolean(
    bridge.bridgeOnline &&
      isConnected &&
      bridge.liveReading &&
      !bridge.liveReading.invalid &&
      !bridge.liveReading.overload &&
      bridge.liveReading.weight !== null &&
      bridge.liveReading.weight > 0 &&
      bridge.liveReading.stable &&
      bridge.liveReading.mode === 'hardware' &&
      isAuthorized &&
      isTransactionValid
  );

  const previewWeight =
    capturedReading?.weightKg ??
    (bridge.liveReading && !bridge.liveReading.invalid && bridge.liveReading.weight !== null
      ? bridge.liveReading.weight
      : null);

  const discrepancyPreview = useMemo(() => {
    if (previewWeight === null || previewWeight <= 0) return null;
    return calculateWeightDiscrepancy(previewWeight, referenceWeightKg, thresholdKg);
  }, [previewWeight, referenceWeightKg, thresholdKg]);

  return (
    <div className="space-y-3 rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4 text-xs text-[#191919]">
      {/* Station Context Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8D8D8] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-[4px] bg-[#191919] text-white">
            <Scale className="h-4 w-4" />
          </div>
          <div>
            <div className="font-bold text-[#191919]">
              Electronic Weighing Station (
              {direction === 'inward' ? 'SOP 4.1.8 Acceptance' : 'SOP 4.2.5 Delivery'})
            </div>
            <div className="font-mono text-[10px] tabular-nums text-[#5A5A5A]">
              Job {jobNumber} &middot; BOE {boeNumber} &middot; Ref{' '}
              {formatKg(referenceWeightKg)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
              bridge.bridgeOnline
                ? 'border-[#D8D8D8] bg-white text-[#191919]'
                : 'border-[#852929] bg-[#F4E9E9] text-[#852929]'
            }`}
          >
            {bridge.bridgeOnline ? (
              <PlugZap className="h-3 w-3" />
            ) : (
              <WifiOff className="h-3 w-3" />
            )}
            <span>{bridge.bridgeOnline ? 'Bridge Online' : 'Bridge Offline'}</span>
          </span>

          {!bridge.bridgeOnline && (
            <button
              type="button"
              onClick={bridge.retryBridge}
              className="h-7 cursor-pointer rounded-[4px] border border-[#C1C1C1] bg-white px-2.5 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
            >
              Retry
            </button>
          )}
        </div>
      </div>

      {/* Bridge Offline Message */}
      {!bridge.bridgeOnline && (
        <div className="rounded-[4px] border border-[#D8D8D8] bg-white px-3 py-2 text-xs leading-relaxed text-[#5A5A5A]">
          <strong className="text-[#191919]">Local Scale Bridge offline</strong> ({bridge.bridgeUrl}
          ). Start{' '}
          <code className="rounded-[2px] bg-[#F2F2F2] px-1 font-mono text-[#191919]">
            hardware-bridge/scripts/start-bridge.ps1
          </code>{' '}
          or{' '}
          <code className="rounded-[2px] bg-[#F2F2F2] px-1 font-mono text-[#191919]">
            start-bridge.sh
          </code>{' '}
          on the workstation paired to the HC-05 scale, or use Manual Scale Entry below if
          authorized.
        </div>
      )}

      {/* Simulator Mode Banner */}
      {bridge.mode === 'simulator' && (
        <div className="flex items-center gap-2 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs font-semibold text-[#852929]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>
            SIMULATOR MODE ACTIVE (QA ONLY) — Simulated weights are displayed for diagnostics and
            cannot be saved to production records.
          </span>
        </div>
      )}

      {/* Device Controls using modern SelectDropdown */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <div className="sm:col-span-4">
          <SelectDropdown<'hardware' | 'simulator'>
            size="sm"
            label="Source Mode"
            value={bridge.mode}
            disabled={isConnected}
            options={SOURCE_MODE_OPTIONS}
            onChange={(val) => bridge.setMode(val)}
          />
        </div>

        {bridge.mode === 'hardware' ? (
          <>
            <div className="sm:col-span-4">
              <div className="flex items-end gap-1.5">
                <div className="min-w-0 flex-1">
                  <SelectDropdown<string>
                    size="sm"
                    label="COM / Serial Port"
                    value={bridge.selectedPort}
                    disabled={!bridge.bridgeOnline || isConnected}
                    options={portOptions}
                    placeholder="Select port…"
                    onChange={(val) => bridge.setSelectedPort(val)}
                  />
                </div>
                <button
                  type="button"
                  onClick={bridge.refreshPorts}
                  disabled={!bridge.bridgeOnline || isConnected}
                  title="Refresh COM ports"
                  aria-label="Refresh COM ports"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-[#C1C1C1] bg-white text-[#191919] hover:bg-[#F2F2F2] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="sm:col-span-2">
              <SelectDropdown<string>
                size="sm"
                label="Baud"
                value={String(bridge.baudRate)}
                disabled={!bridge.bridgeOnline || isConnected}
                options={BAUD_OPTIONS}
                onChange={(val) => bridge.setBaudRate(Number(val))}
              />
            </div>
          </>
        ) : (
          <div className="sm:col-span-6">
            <SelectDropdown<SimulatorScenarioId>
              size="sm"
              label="Simulator Scenario"
              value={bridge.scenario}
              options={SIMULATOR_OPTIONS}
              onChange={(val) => bridge.setSimulatorScenario(val)}
            />
          </div>
        )}

        <div className="flex items-end sm:col-span-2">
          {!isConnected ? (
            <button
              type="button"
              onClick={() => bridge.connectScale()}
              disabled={!bridge.bridgeOnline}
              className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[4px] bg-[#191919] px-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#333333] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plug className="h-3.5 w-3.5" />
              <span>Connect</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={bridge.disconnectScale}
              className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[4px] border border-[#C1C1C1] bg-white px-3 text-xs font-bold uppercase tracking-wider text-[#191919] hover:bg-[#F2F2F2]"
            >
              <Unplug className="h-3.5 w-3.5" />
              <span>Disconnect</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Weight Readout (Dock Black industrial instrument) */}
      <div className="rounded-[4px] border border-[#191919] bg-[#191919] p-4 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#C1C1C1]">
            <Bluetooth className="h-3.5 w-3.5 text-white" />
            <span className="font-semibold text-white">{bridge.deviceName}</span>
            {bridge.selectedPort && bridge.mode === 'hardware' && (
              <span className="rounded-[2px] border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px]">
                {bridge.selectedPort} @ {bridge.baudRate}
              </span>
            )}
            <span className="rounded-[2px] border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px]">
              {bridge.connectionState}
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
              readingStatus.isAlert
                ? 'border-[#852929] bg-[#852929] text-white'
                : 'border-white/20 bg-white/10 text-white'
            }`}
          >
            <Activity className="h-3 w-3" />
            <span>{readingStatus.label}</span>
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#C1C1C1]">
              Live Weighbridge Readout
            </div>
            <div className="mt-0.5 font-mono text-3xl font-bold tracking-tight text-white tabular-nums sm:text-4xl">
              {bridge.liveReading?.overload
                ? 'OVERLOAD'
                : bridge.liveReading &&
                    !bridge.liveReading.invalid &&
                    bridge.liveReading.weight !== null
                  ? `${bridge.liveReading.weight.toFixed(3)} ${bridge.liveReading.unit}`
                  : '---.--- kg'}
            </div>
            <div className="mt-1 text-xs text-[#C1C1C1]">{readingStatus.detail}</div>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <button
              type="button"
              disabled={!canCaptureLive}
              onClick={() => {
                if (!canCaptureLive || !bridge.liveReading || bridge.liveReading.weight === null) {
                  return;
                }
                onCapture({
                  weightKg: bridge.liveReading.weight,
                  measuredWeight: bridge.liveReading.rawWeight ?? bridge.liveReading.weight,
                  measuredUnit: bridge.liveReading.rawUnit || 'kg',
                  rawPacket: bridge.liveReading.raw,
                  comPort: bridge.selectedPort || 'UNKNOWN',
                  stabilitySource: bridge.liveReading.stabilitySource,
                  isStable: bridge.liveReading.stable,
                  isSimulated: bridge.liveReading.mode === 'simulator',
                  capturedAt: new Date().toISOString(),
                  deviceCode: 'GL-SCALE-01',
                });
              }}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#852929] px-4 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#6E2020] disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-[#C1C1C1]"
            >
              <Scale className="h-3.5 w-3.5" />
              <span>Capture Stable Weight</span>
            </button>
            <div className="font-mono text-[10px] text-[#C1C1C1]">
              Last packet: {bridge.lastReadingAt ? formatDateTime(bridge.lastReadingAt) : 'None'}
            </div>
          </div>
        </div>

        {bridge.error && (
          <div className="mt-2.5 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-1.5 text-xs font-medium text-[#852929]">
            {bridge.error}
          </div>
        )}
      </div>

      {/* Captured Confirmation + Discrepancy Preview */}
      {capturedReading && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[#191919] bg-white px-3 py-2 text-xs text-[#191919]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#191919]" />
            <div>
              <strong>Captured from scale:</strong>{' '}
              <span className="font-mono font-bold tabular-nums">
                {capturedReading.weightKg.toFixed(3)} kg
              </span>{' '}
              <span className="font-mono text-[10px] text-[#5A5A5A]">
                ({capturedReading.stabilitySource} &middot; {capturedReading.comPort} &middot; Raw:{' '}
                <code>{capturedReading.rawPacket}</code>)
              </span>
            </div>
          </div>
          {onClearCapture && (
            <button
              type="button"
              onClick={onClearCapture}
              className="cursor-pointer rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2] px-2.5 py-1 text-[10px] font-bold uppercase text-[#191919] hover:bg-[#D8D8D8]"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {discrepancyPreview && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-[4px] border px-3 py-2 text-xs ${
            discrepancyPreview.exceedsThreshold
              ? 'border-[#852929] bg-[#F4E9E9] text-[#852929]'
              : 'border-[#D8D8D8] bg-white text-[#191919]'
          }`}
        >
          <div className="flex items-center gap-2">
            {discrepancyPreview.exceedsThreshold ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#852929]" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#191919]" />
            )}
            <span>
              <strong>
                {discrepancyPreview.exceedsThreshold
                  ? `STATUTORY DISCREPANCY (> ±${thresholdKg} kg):`
                  : `Within ±${thresholdKg} kg tolerance:`}
              </strong>{' '}
              Variance{' '}
              <span className="font-mono font-bold tabular-nums">
                {formatSignedKg(discrepancyPreview.differenceKg)}
              </span>{' '}
              vs reference {formatKg(referenceWeightKg)}
            </span>
          </div>
          <span className="font-mono text-[10px] font-bold uppercase">
            {discrepancyPreview.status}
          </span>
        </div>
      )}

      {/* Diagnostics Toggle & Live Stream */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !showDiagnostics;
              setShowDiagnostics(next);
              if (bridge.bridgeOnline) bridge.toggleDiagnostics(next);
            }}
            className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#C1C1C1] bg-white px-2.5 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
          >
            <Terminal className="h-3 w-3" />
            <span>{showDiagnostics ? 'Hide Serial Diagnostics' : 'Serial Diagnostics'}</span>
          </button>

          {isConnected && (
            <button
              type="button"
              onClick={bridge.reconnectScale}
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#C1C1C1] bg-white px-2.5 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Reconnect</span>
            </button>
          )}
        </div>

        <span className="text-[10px] text-[#5A5A5A]">
          Live telemetry is never auto-saved; click Capture to lock weight.
        </span>
      </div>

      {showDiagnostics && (
        <div className="rounded-[4px] border border-[#191919] bg-[#191919] p-3 font-mono text-[10px] text-white">
          <div className="mb-1.5 flex items-center justify-between border-b border-white/15 pb-1">
            <span className="font-semibold text-[#C1C1C1]">
              Raw Serial Stream (ASCII / HEX / Byte Count)
            </span>
            <button
              type="button"
              onClick={bridge.clearDiagnostics}
              className="cursor-pointer text-[#C1C1C1] hover:text-white"
            >
              Clear
            </button>
          </div>
          {bridge.diagnosticLogs.length === 0 ? (
            <div className="py-2 text-[#C1C1C1]">
              Waiting for incoming bytes… (Check scale TX mode or RS232-to-TTL level conversion.)
            </div>
          ) : (
            <div className="max-h-32 space-y-1 overflow-y-auto">
              {bridge.diagnosticLogs.map((entry) => (
                <div key={entry.id} className="border-b border-white/10 pb-0.5">
                  <span className="text-[#C1C1C1]">[{entry.timestamp.slice(11, 23)}]</span>{' '}
                  <span>
                    {entry.byteCount}B (tot {entry.totalBytes}B)
                  </span>{' '}
                  <span className="text-white">ASCII=&quot;{entry.ascii}&quot;</span>{' '}
                  <span className="text-[#C1C1C1]">HEX={entry.hex}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
