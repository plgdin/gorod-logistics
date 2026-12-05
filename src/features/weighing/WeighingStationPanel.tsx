import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Plug,
  RefreshCw,
  Scale,
  Unplug,
} from 'lucide-react';
import { SelectDropdown, type SelectOption } from '../../components/ui/SelectDropdown';
import { formatKg, formatSignedKg } from '../../lib/format';
import {
  calculateWeightDiscrepancy,
  DEFAULT_WEIGHT_THRESHOLD_KG,
  SoftwareStabilityTracker,
} from './weightEngine';
import type { CapturedScaleReading, SimulatorScenarioId } from './types';
import { useScaleBridge } from './useScaleBridge';

export type WeightInputMode = 'manual' | 'scale';

interface WeighingStationPanelProps {
  direction: 'inward' | 'outward';
  jobNumber: string;
  boeNumber: string;
  referenceWeightKg: number;
  thresholdKg?: number;
  isAuthorized: boolean;
  isTransactionValid: boolean;
  capturedReading: CapturedScaleReading | null;
  entryMode?: WeightInputMode;
  onEntryModeChange?: (mode: WeightInputMode) => void;
  onCapture: (reading: CapturedScaleReading) => void;
  onClearCapture?: () => void;
}

const BAUD_OPTIONS: Array<SelectOption<string>> = [
  2400, 4800, 9600, 19200, 38400, 57600, 115200,
].map((b) => ({
  value: String(b),
  label: `${b}`,
  badge: b === 9600 ? 'Default' : undefined,
}));

const SOURCE_MODE_OPTIONS: Array<SelectOption<'hardware' | 'simulator'>> = [
  {
    value: 'hardware',
    label: 'Live Scale Hardware',
    description: 'Physical Bluetooth or USB scale',
  },
  {
    value: 'simulator',
    label: 'Test Simulator (Not Saved)',
    description: 'Diagnostic test mode only',
  },
];

const SIMULATOR_OPTIONS: Array<SelectOption<SimulatorScenarioId>> = [
  { value: 'heavy_1254_2', label: '1254.2 kg (Stable)' },
  { value: 'decimal_24_6', label: '24.6 kg (Stable)' },
  { value: 'small_1kg', label: '1.0 kg (Stable)' },
  { value: 'zero', label: '0.0 kg (Zero)' },
  { value: 'within_threshold_103', label: '103.0 kg (Within ±5)' },
  { value: 'exact_boundary_105', label: '105.0 kg (Exact +5)' },
  { value: 'breach_105_1', label: '105.1 kg (Discrepancy >5)' },
  { value: 'breach_94_9', label: '94.9 kg (Discrepancy <-5)' },
  { value: 'unstable', label: 'Unstable stream' },
  { value: 'software_stable_stream', label: 'Software stability stream' },
  { value: 'negative', label: 'Negative (-2.4 kg)' },
  { value: 'overload', label: 'Overload' },
  { value: 'malformed', label: 'Malformed packet' },
  { value: 'disconnect', label: 'Drop connection' },
];

export const WeighingStationPanel: React.FC<WeighingStationPanelProps> = ({
  referenceWeightKg,
  thresholdKg = DEFAULT_WEIGHT_THRESHOLD_KG,
  isAuthorized,
  isTransactionValid,
  capturedReading,
  entryMode: controlledEntryMode,
  onEntryModeChange,
  onCapture,
  onClearCapture,
}) => {
  const bridge = useScaleBridge(true);
  const [internalMode, setInternalMode] = useState<WeightInputMode>('manual');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  const entryMode = controlledEntryMode ?? internalMode;
  const setEntryMode = (next: WeightInputMode) => {
    setInternalMode(next);
    onEntryModeChange?.(next);
  };

  const isConnected =
    bridge.connectionState === 'CONNECTED' || bridge.connectionState === 'RECEIVING';

  // Auto-switch to live scale tab if the scale bridge comes online and nothing was typed manually
  const autoSwitchedRef = useRef(false);
  useEffect(() => {
    if (bridge.bridgeOnline && !autoSwitchedRef.current) {
      autoSwitchedRef.current = true;
      setEntryMode('scale');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bridge.bridgeOnline]);

  // Software stability tracker: if weight stays within 0.05 kg for 1.2s, count it as stable automatically
  const stabilityTrackerRef = useRef(new SoftwareStabilityTracker(5, 0.05, 1200));
  const lastCapturedWeightRef = useRef<number | null>(null);

  useEffect(() => {
    if (!capturedReading) {
      lastCapturedWeightRef.current = null;
    }
  }, [capturedReading]);

  useEffect(() => {
    const reading = bridge.liveReading;
    if (!isConnected || !reading || reading.overload || reading.invalid || reading.weight === null) {
      stabilityTrackerRef.current.reset();
      return;
    }
    if (reading.weight <= 0) {
      stabilityTrackerRef.current.reset();
      return;
    }

    const softwareSteady = stabilityTrackerRef.current.push(reading.weight);
    const isSteady = reading.stable || softwareSteady;

    if (
      isSteady &&
      reading.mode === 'hardware' &&
      isAuthorized &&
      isTransactionValid
    ) {
      const prev = lastCapturedWeightRef.current;
      // Auto-lock weight as soon as it becomes steady (or if cargo weight changed > 0.05 kg)
      if (prev === null || Math.abs(prev - reading.weight) > 0.05) {
        lastCapturedWeightRef.current = reading.weight;
        onCapture({
          weightKg: reading.weight,
          measuredWeight: reading.rawWeight ?? reading.weight,
          measuredUnit: reading.rawUnit || 'kg',
          rawPacket: reading.raw,
          comPort: bridge.selectedPort || 'UNKNOWN',
          stabilitySource: reading.stable ? reading.stabilitySource : 'SOFTWARE',
          isStable: true,
          isSimulated: false,
          capturedAt: new Date().toISOString(),
          deviceCode: 'GL-SCALE-01',
        });
      }
    }
  }, [
    bridge.liveReading,
    bridge.selectedPort,
    isAuthorized,
    isConnected,
    isTransactionValid,
    onCapture,
  ]);

  const portOptions = useMemo<Array<SelectOption<string>>>(() => {
    if (bridge.ports.length === 0) {
      return [{ value: '', label: 'No ports found', disabled: true }];
    }
    return bridge.ports.map((p) => ({
      value: p.port,
      label: p.port,
      description: p.description,
    }));
  }, [bridge.ports]);

  const statusText = useMemo(() => {
    if (!isConnected) return 'Scale not connected. Click Connect Scale to read weight.';
    if (!bridge.liveReading) return 'Scale connected. Waiting for weight reading…';
    if (bridge.liveReading.overload) return 'Scale overloaded. Remove excess cargo.';
    if (bridge.liveReading.invalid || bridge.liveReading.weight === null) {
      return 'Unreadable scale reading. Waiting for clear signal…';
    }
    if (bridge.liveReading.weight <= 0) return 'Place cargo on the scale to weigh.';
    if (capturedReading) {
      return `Weight stayed still — automatically locked at ${capturedReading.weightKg.toFixed(3)} kg.`;
    }
    return 'Hold cargo still… weight will lock automatically once steady.';
  }, [bridge.liveReading, capturedReading, isConnected]);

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
    <div className="space-y-3 rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/50 p-4 text-sm text-[#191919]">
      {/* Simple 2-option toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-[4px] border border-[#D8D8D8] bg-white p-1">
          <button
            type="button"
            onClick={() => setEntryMode('manual')}
            className={`h-9 cursor-pointer rounded-[3px] px-3.5 text-sm font-semibold transition-colors ${
              entryMode === 'manual'
                ? 'bg-[#191919] text-white'
                : 'text-[#5A5A5A] hover:text-[#191919]'
            }`}
          >
            Type Weight Manually
          </button>
          <button
            type="button"
            onClick={() => setEntryMode('scale')}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[3px] px-3.5 text-sm font-semibold transition-colors ${
              entryMode === 'scale'
                ? 'bg-[#191919] text-white'
                : 'text-[#5A5A5A] hover:text-[#191919]'
            }`}
          >
            <Scale className="h-4 w-4" />
            <span>Read from Digital Scale</span>
          </button>
        </div>

        <span className="text-xs font-medium text-[#5A5A5A]">
          Reference: <strong className="text-[#191919]">{formatKg(referenceWeightKg)}</strong>
        </span>
      </div>

      {entryMode === 'manual' ? (
        <p className="text-sm text-[#5A5A5A]">
          Enter the weight in the box below. Switch to <strong>Read from Digital Scale</strong> if
          your weighing scale is connected to this computer.
        </p>
      ) : (
        <div className="space-y-3">
          {!bridge.bridgeOnline ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#D8D8D8] bg-white px-4 py-3">
              <div className="text-sm text-[#5A5A5A]">
                <strong className="text-[#191919]">Digital scale not found on this computer.</strong>{' '}
                Check the scale connection and try again, or switch to{' '}
                <button
                  type="button"
                  onClick={() => setEntryMode('manual')}
                  className="cursor-pointer font-semibold text-[#852929] underline"
                >
                  Type Weight Manually
                </button>
                .
              </div>
              <button
                type="button"
                onClick={bridge.retryBridge}
                className="h-9 shrink-0 cursor-pointer rounded-[4px] border border-[#C1C1C1] bg-white px-3.5 text-sm font-semibold text-[#191919] hover:bg-[#F2F2F2]"
              >
                Try Again
              </button>
            </div>
          ) : (
            <div className="space-y-3 rounded-[6px] border border-[#191919] bg-[#191919] p-4 text-white">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-[#C1C1C1]">Live Scale Reading</div>
                  <div className="mt-1 text-3xl font-bold tracking-tight text-white tabular-nums">
                    {bridge.liveReading?.overload
                      ? 'Overload'
                      : bridge.liveReading &&
                          !bridge.liveReading.invalid &&
                          bridge.liveReading.weight !== null
                        ? `${bridge.liveReading.weight.toFixed(3)} ${bridge.liveReading.unit}`
                        : '0.000 kg'}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {!isConnected ? (
                    <button
                      type="button"
                      onClick={() => bridge.connectScale()}
                      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[4px] bg-[#852929] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6E2020]"
                    >
                      <Plug className="h-4 w-4" />
                      <span>Connect Scale</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={bridge.disconnectScale}
                      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[4px] border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/20"
                    >
                      <Unplug className="h-4 w-4" />
                      <span>Disconnect</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="text-sm text-[#C1C1C1]">{statusText}</div>

              {bridge.error && (
                <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-sm font-medium text-[#852929]">
                  {bridge.error}
                </div>
              )}
            </div>
          )}

          {capturedReading && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[#191919] bg-white px-3.5 py-2.5 text-sm text-[#191919]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#191919]" />
                <span>
                  Stable weight locked: <strong>{capturedReading.weightKg.toFixed(3)} kg</strong>
                </span>
              </div>
              {onClearCapture && (
                <button
                  type="button"
                  onClick={() => {
                    stabilityTrackerRef.current.reset();
                    lastCapturedWeightRef.current = null;
                    onClearCapture();
                  }}
                  className="cursor-pointer text-sm font-semibold text-[#852929] hover:underline"
                >
                  Clear &amp; Re-read
                </button>
              )}
            </div>
          )}

          {discrepancyPreview && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-[4px] border px-3.5 py-2.5 text-sm ${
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
                  {discrepancyPreview.exceedsThreshold
                    ? `Weight difference (${formatSignedKg(discrepancyPreview.differenceKg)}) exceeds ±${thresholdKg} kg limit`
                    : `Within ±${thresholdKg} kg limit (${formatSignedKg(discrepancyPreview.differenceKg)})`}
                </span>
              </div>
            </div>
          )}

          {/* Hidden by default: technical port/baud/diagnostics */}
          {bridge.bridgeOnline && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowAdvanced((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#5A5A5A] hover:text-[#191919]"
              >
                {showAdvanced ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
                <span>Technical Scale Settings</span>
              </button>

              {showAdvanced && (
                <div className="mt-2.5 space-y-3 rounded-[4px] border border-[#D8D8D8] bg-white p-3">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                    <div className="sm:col-span-4">
                      <SelectDropdown<'hardware' | 'simulator'>
                        size="sm"
                        label="Mode"
                        value={bridge.mode}
                        disabled={isConnected}
                        options={SOURCE_MODE_OPTIONS}
                        onChange={(val) => bridge.setMode(val)}
                      />
                    </div>

                    {bridge.mode === 'hardware' ? (
                      <>
                        <div className="sm:col-span-5">
                          <div className="flex items-end gap-1.5">
                            <div className="min-w-0 flex-1">
                              <SelectDropdown<string>
                                size="sm"
                                label="Port"
                                value={bridge.selectedPort}
                                disabled={isConnected}
                                options={portOptions}
                                placeholder="Select port…"
                                onChange={(val) => bridge.setSelectedPort(val)}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={bridge.refreshPorts}
                              disabled={isConnected}
                              title="Refresh ports"
                              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-[#C1C1C1] bg-white text-[#191919] hover:bg-[#F2F2F2] disabled:opacity-50"
                            >
                              <RefreshCw className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="sm:col-span-3">
                          <SelectDropdown<string>
                            size="sm"
                            label="Baud Rate"
                            value={String(bridge.baudRate)}
                            disabled={isConnected}
                            options={BAUD_OPTIONS}
                            onChange={(val) => bridge.setBaudRate(Number(val))}
                          />
                        </div>
                      </>
                    ) : (
                      <div className="sm:col-span-8">
                        <SelectDropdown<SimulatorScenarioId>
                          size="sm"
                          label="Test Scenario"
                          value={bridge.scenario}
                          options={SIMULATOR_OPTIONS}
                          onChange={(val) => bridge.setSimulatorScenario(val)}
                        />
                      </div>
                    )}
                  </div>

                  {bridge.mode === 'simulator' && (
                    <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs font-semibold text-[#852929]">
                      Test simulator mode active — test weights cannot be saved.
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !showDiagnostics;
                        setShowDiagnostics(next);
                        bridge.toggleDiagnostics(next);
                      }}
                      className="h-8 cursor-pointer rounded-[4px] border border-[#C1C1C1] bg-white px-3 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
                    >
                      {showDiagnostics ? 'Hide Raw Logs' : 'Show Raw Logs'}
                    </button>
                    {isConnected && (
                      <button
                        type="button"
                        onClick={bridge.reconnectScale}
                        className="h-8 cursor-pointer rounded-[4px] border border-[#C1C1C1] bg-white px-3 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
                      >
                        Reconnect
                      </button>
                    )}
                  </div>

                  {showDiagnostics && (
                    <div className="max-h-32 overflow-y-auto rounded-[4px] bg-[#191919] p-2.5 text-xs text-white">
                      {bridge.diagnosticLogs.length === 0 ? (
                        <div className="text-[#C1C1C1]">Waiting for incoming data…</div>
                      ) : (
                        bridge.diagnosticLogs.map((entry) => (
                          <div key={entry.id} className="border-b border-white/10 py-0.5">
                            {entry.ascii} ({entry.byteCount}B)
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
