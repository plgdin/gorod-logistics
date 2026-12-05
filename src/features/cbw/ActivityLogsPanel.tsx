import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, RefreshCw, Search, User } from 'lucide-react';
import { fetchAuditLogs, type AuditLogEntry } from '../../lib/jobsApi';
import { formatDateTime } from '../../lib/format';

interface ActivityLogsPanelProps {
  entityIds?: string[];
  compact?: boolean;
  refreshKey?: number;
}

const ACTION_LABELS: Record<string, { label: string; tone: string }> = {
  INWARD_JOB_CREATED: {
    label: 'Job Registered',
    tone: 'border-slate-300 bg-slate-100 text-slate-800',
  },
  WEIGHMENT_RECORDED: {
    label: 'Inward Weighed',
    tone: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  },
  WEIGHT_BREACH_ESCALATED: {
    label: 'Weight Hold (>±5 kg)',
    tone: 'border-red-300 bg-red-50 text-red-800',
  },
  INWARD_REWEIGH_RECORDED: {
    label: 'Reweighed',
    tone: 'border-sky-300 bg-sky-50 text-sky-800',
  },
  CUSTOMS_ESCALATION_NOTIFIED: {
    label: 'Customs Notified',
    tone: 'border-amber-300 bg-amber-50 text-amber-800',
  },
  WEIGHT_ESCALATION_RESOLVED: {
    label: 'Hold Resolved',
    tone: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  },
  REMOVAL_REQUESTED: {
    label: 'Removal Requested',
    tone: 'border-indigo-300 bg-indigo-50 text-indigo-800',
  },
  OUTWARD_WEIGHMENT_RECORDED: {
    label: 'Delivery Weighed',
    tone: 'border-sky-300 bg-sky-50 text-sky-800',
  },
  NDC_ISSUED: {
    label: 'NDC Cleared',
    tone: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  },
  OUTPASS_ISSUED: {
    label: 'Outpass Issued',
    tone: 'border-blue-300 bg-blue-50 text-blue-800',
  },
  GATE_OUT_RECORDED: {
    label: 'Gate-Out Closed',
    tone: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  },
  THRESHOLD_UPDATED: {
    label: 'Threshold Updated',
    tone: 'border-amber-300 bg-amber-50 text-amber-900',
  },
  STAFF_ACCOUNT_APPROVED: {
    label: 'Staff Approved',
    tone: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  },
  STAFF_ROLE_UPDATED: {
    label: 'Role Updated',
    tone: 'border-sky-300 bg-sky-50 text-sky-900',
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Activity className="h-4 w-4 text-[#0c323b]" />
              <span>Staff Work &amp; Admin Audit Logs</span>
            </h2>
            <p className="mt-0.5 text-slate-500">
              Every action recorded in Supabase with staff name, badge, role, and timestamp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search staff, action, BOE..."
                className="rounded border border-slate-300 bg-white py-1 pl-8 pr-3 text-xs text-slate-900"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900"
            >
              <option value="all">All Roles</option>
              <option value="warehouse_keeper">Warehouse Keeper</option>
              <option value="admin_compliance">Admin Compliance</option>
              <option value="warehouse_manager">Warehouse Manager</option>
              <option value="accounts_team">Accounts Team</option>
              <option value="security_team">Security Team</option>
              <option value="customs_bond_officer">Customs Bond Officer</option>
            </select>

            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-[11px] text-red-900">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded border border-slate-200 bg-slate-50 p-4 text-center text-[11px] text-slate-500">
          Loading staff activity logs…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded border border-slate-200 bg-slate-50 p-4 text-center text-[11px] text-slate-500">
          No activity logs recorded yet.
        </div>
      ) : compact ? (
        <div className="divide-y divide-slate-200 rounded-md border border-slate-200 bg-white">
          {filtered.map((entry) => {
            const meta = ACTION_LABELS[entry.action] || {
              label: entry.action,
              tone: 'border-slate-300 bg-slate-100 text-slate-700',
            };
            return (
              <div key={entry.id} className="space-y-1 p-2.5 text-[11px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded border px-1.5 py-0.2 font-mono text-[10px] font-semibold ${meta.tone}`}>
                    {meta.label}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {formatDateTime(entry.timestamp)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-700">
                  <User className="h-3 w-3 text-slate-400" />
                  <span className="font-semibold text-slate-900">{entry.performedByName}</span>
                  <span className="font-mono text-[10px] text-slate-500">
                    ({entry.performedByBadge} · {entry.performedByRole.replace(/_/g, ' ')})
                  </span>
                </div>
                <div className="font-mono text-[10px] text-slate-600">
                  {summarizeDetails(entry.details)}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-3 py-2">Timestamp</th>
                <th className="px-3 py-2">Staff Member</th>
                <th className="px-3 py-2">Role &amp; Badge</th>
                <th className="px-3 py-2">Action</th>
                <th className="px-3 py-2">Work Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.map((entry) => {
                const meta = ACTION_LABELS[entry.action] || {
                  label: entry.action,
                  tone: 'border-slate-300 bg-slate-100 text-slate-700',
                };
                return (
                  <tr key={entry.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                      {formatDateTime(entry.timestamp)}
                    </td>
                    <td className="px-3 py-2 font-semibold text-slate-900">
                      {entry.performedByName}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                      {entry.performedByRole.replace(/_/g, ' ')} ({entry.performedByBadge})
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${meta.tone}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-700">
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

