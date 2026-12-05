import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, RefreshCw, Search, User } from 'lucide-react';
import { fetchAuditLogs, type AuditLogEntry } from '../../lib/jobsApi';
import { formatDateTime } from '../../lib/format';
import { SelectDropdown, type SelectOption } from '../../components/ui/SelectDropdown';

interface ActivityLogsPanelProps {
  entityIds?: string[];
  compact?: boolean;
  refreshKey?: number;
}

const ROLE_FILTER_OPTIONS: Array<SelectOption<string>> = [
  { value: 'all', label: 'All Staff Roles' },
  { value: 'warehouse_keeper', label: 'Warehouse Keeper' },
  { value: 'admin_compliance', label: 'Admin Compliance' },
  { value: 'warehouse_manager', label: 'Warehouse Manager' },
  { value: 'accounts_team', label: 'Accounts Team' },
  { value: 'security_team', label: 'Security Team' },
  { value: 'customs_bond_officer', label: 'Customs Bond Officer' },
];

const ACTION_LABELS: Record<string, { label: string; tone: string }> = {
  INWARD_JOB_CREATED: {
    label: 'Job Registered',
    tone: 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]',
  },
  WEIGHMENT_RECORDED: {
    label: 'Inward Weighed',
    tone: 'border-[#191919] bg-white text-[#191919]',
  },
  WEIGHT_BREACH_ESCALATED: {
    label: 'Weight Hold (>±5 kg)',
    tone: 'border-[#852929] bg-[#F4E9E9] text-[#852929]',
  },
  INWARD_REWEIGH_RECORDED: {
    label: 'Reweighed',
    tone: 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]',
  },
  CUSTOMS_ESCALATION_NOTIFIED: {
    label: 'Customs Notified',
    tone: 'border-[#852929] bg-[#F4E9E9] text-[#852929]',
  },
  WEIGHT_ESCALATION_RESOLVED: {
    label: 'Hold Resolved',
    tone: 'border-[#191919] bg-[#191919] text-white',
  },
  REMOVAL_REQUESTED: {
    label: 'Removal Requested',
    tone: 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]',
  },
  OUTWARD_WEIGHMENT_RECORDED: {
    label: 'Delivery Weighed',
    tone: 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]',
  },
  NDC_ISSUED: {
    label: 'NDC Cleared',
    tone: 'border-[#191919] bg-white text-[#191919]',
  },
  OUTPASS_ISSUED: {
    label: 'Outpass Issued',
    tone: 'border-[#191919] bg-[#191919] text-white',
  },
  GATE_OUT_RECORDED: {
    label: 'Gate-Out Closed',
    tone: 'border-[#191919] bg-[#191919] text-white',
  },
  THRESHOLD_UPDATED: {
    label: 'Threshold Updated',
    tone: 'border-[#852929] bg-[#F4E9E9] text-[#852929]',
  },
  STAFF_ACCOUNT_APPROVED: {
    label: 'Staff Approved',
    tone: 'border-[#191919] bg-[#191919] text-white',
  },
  STAFF_ROLE_UPDATED: {
    label: 'Role Updated',
    tone: 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]',
  },
};

function summarizeDetails(details: Record<string, unknown>): string {
  const parts: string[] = [];
  if (details.boe_number) parts.push(`BOE ${String(details.boe_number)}`);
  if (details.actual_weight_kg != null) parts.push(`Actual ${String(details.actual_weight_kg)} kg`);
  if (details.picked_actual_weight_kg != null)
    parts.push(`Picked ${String(details.picked_actual_weight_kg)} kg`);
  if (details.variance_kg != null) parts.push(`Var ${String(details.variance_kg)} kg`);
  if (details.type) parts.push(String(details.type).replace(/_/g, ' '));
  if (details.invoice_number) parts.push(`Inv ${String(details.invoice_number)}`);
  if (details.outpass_number) parts.push(`Outpass ${String(details.outpass_number)}`);
  if (details.vehicle_number) parts.push(`Veh ${String(details.vehicle_number)}`);
  if (details.vehicle_registration) parts.push(`Veh ${String(details.vehicle_registration)}`);
  if (details.reference) parts.push(`Ref ${String(details.reference)}`);
  if (details.resolution_reference) parts.push(`Res ${String(details.resolution_reference)}`);
  if (details.email) parts.push(String(details.email));
  if (details.new_role) parts.push(`Role -> ${String(details.new_role).replace(/_/g, ' ')}`);
  if (details.reason) parts.push(String(details.reason));
  return parts.join(' · ') || 'Recorded';
}

export const ActivityLogsPanel: React.FC<ActivityLogsPanelProps> = ({
  entityIds,
  compact = false,
  refreshKey = 0,
}) => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const entityKey = entityIds?.join(',') ?? '';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchAuditLogs(compact ? 40 : 150, entityIds);
      setLogs(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load activity logs.');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compact, entityKey]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const filtered = useMemo(() => {
    return logs.filter((entry) => {
      if (roleFilter !== 'all' && entry.performedByRole !== roleFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = [
          entry.performedByName,
          entry.performedByRole,
          entry.performedByBadge,
          entry.action,
          summarizeDetails(entry.details),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, roleFilter, search]);

  return (
    <div className={compact ? 'space-y-2' : 'space-y-4 p-5 text-xs'}>
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8D8D8] pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#191919]">
              <Activity className="h-4 w-4 text-[#852929]" />
              <span>Staff Work &amp; Admin Audit Logs</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#5A5A5A]">
              Immutable audit trail showing staff member, badge, SOP role, action, and timestamp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#5A5A5A]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search staff, action, BOE…"
                className="h-9 w-full rounded-[4px] border border-[#C1C1C1] bg-white pl-8 pr-3 text-xs text-[#191919] placeholder:text-[#7A7A7A] focus:border-[#191919] focus:outline-none"
              />
            </div>

            <div className="w-48">
              <SelectDropdown
                value={roleFilter}
                onChange={setRoleFilter}
                options={ROLE_FILTER_OPTIONS}
                ariaLabel="Filter logs by role"
                size="sm"
              />
            </div>

            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#D8D8D8] bg-white px-3 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs text-[#852929]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4 text-center text-xs text-[#5A5A5A]">
          Loading staff activity logs…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4 text-center text-xs text-[#5A5A5A]">
          No activity logs recorded yet.
        </div>
      ) : compact ? (
        <div className="divide-y divide-[#D8D8D8] rounded-[6px] border border-[#D8D8D8] bg-white">
          {filtered.map((entry) => {
            const meta = ACTION_LABELS[entry.action] || {
              label: entry.action,
              tone: 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]',
            };
            return (
              <div key={entry.id} className="space-y-1 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${meta.tone}`}
                  >
                    {meta.label}
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-[#5A5A5A]">
                    {formatDateTime(entry.timestamp)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[#191919]">
                  <User className="h-3 w-3 text-[#5A5A5A]" />
                  <span className="font-semibold">{entry.performedByName}</span>
                  <span className="font-mono text-[10px] text-[#5A5A5A]">
                    ({entry.performedByBadge} · {entry.performedByRole.replace(/_/g, ' ')})
                  </span>
                </div>
                <div className="font-mono text-[11px] text-[#5A5A5A]">
                  {summarizeDetails(entry.details)}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[6px] border border-[#D8D8D8]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#D8D8D8] bg-[#F2F2F2] text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5A5A]">
                <th className="px-3.5 py-2.5">Timestamp</th>
                <th className="px-3.5 py-2.5">Staff Member</th>
                <th className="px-3.5 py-2.5">Role &amp; Badge</th>
                <th className="px-3.5 py-2.5">Action</th>
                <th className="px-3.5 py-2.5">Work Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8D8D8] bg-white">
              {filtered.map((entry) => {
                const meta = ACTION_LABELS[entry.action] || {
                  label: entry.action,
                  tone: 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]',
                };
                return (
                  <tr key={entry.id} className="hover:bg-[#F2F2F2]/60">
                    <td className="px-3.5 py-2.5 font-mono text-[11px] tabular-nums text-[#5A5A5A]">
                      {formatDateTime(entry.timestamp)}
                    </td>
                    <td className="px-3.5 py-2.5 font-semibold text-[#191919]">
                      {entry.performedByName}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#5A5A5A]">
                      {entry.performedByRole.replace(/_/g, ' ')} ({entry.performedByBadge})
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`inline-block rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${meta.tone}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#191919]">
                      {summarizeDetails(entry.details)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
