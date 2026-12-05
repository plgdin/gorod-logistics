import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, ShieldAlert, Users } from 'lucide-react';
import {
  fetchStaffProfiles,
  updateStaffAccount,
  type StaffAccountRecord,
} from '../../lib/jobsApi';
import type { UserRole } from '../auth/AuthContext';
import { formatDateTime } from '../../lib/format';

interface StaffManagementPanelProps {
  currentUserId: string | undefined;
  canManageRoles: boolean;
  onUpdated: (message: string) => void;
}

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'warehouse_keeper', label: 'Warehouse Keeper (Admin)' },
  { value: 'admin_compliance', label: 'Admin Team — Compliance' },
  { value: 'warehouse_manager', label: 'Warehouse Manager — Ops' },
  { value: 'accounts_team', label: 'Accounts Team — Finance' },
  { value: 'security_team', label: 'Security Team — Main Gate' },
  { value: 'customs_bond_officer', label: 'Customs Bond Officer' },
];

export const StaffManagementPanel: React.FC<StaffManagementPanelProps> = ({
  currentUserId,
  canManageRoles,
  onUpdated,
}) => {
  const [staff, setStaff] = useState<StaffAccountRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [drafts, setDrafts] = useState<
    Record<string, { role: UserRole; isActive: boolean; badge: string; dept: string }>
  >({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchStaffProfiles();
      setStaff(rows);
      const nextDrafts: Record<
        string,
        { role: UserRole; isActive: boolean; badge: string; dept: string }
      > = {};
      for (const row of rows) {
        nextDrafts[row.id] = {
          role: row.role,
          isActive: row.isActive,
          badge: row.badgeNumber === '—' ? '' : row.badgeNumber,
          dept: row.department === 'Unassigned' ? '' : row.department,
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load staff accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (person: StaffAccountRecord, overrideActive?: boolean) => {
    const draft = drafts[person.id];
    if (!draft) return;

    const nextActive = overrideActive ?? draft.isActive;
    setBusyId(person.id);
    setError(null);
    try {
      await updateStaffAccount({
        userId: person.id,
        role: draft.role,
        isActive: nextActive,
        badgeNumber: draft.badge,
        department: draft.dept,
      });
      await load();
      onUpdated(
        !person.isActive && nextActive
          ? `Approved ${person.fullName} as ${draft.role.replace(/_/g, ' ')}.`
          : `Updated role and status for ${person.fullName}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update staff account.');
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = staff.filter((s) => !s.isActive).length;

  return (
    <div className="space-y-4 p-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Users className="h-4 w-4 text-[#0c323b]" />
            <span>Staff Accounts &amp; Role Assignment</span>
          </h2>
          <p className="mt-0.5 text-slate-500">
            New self-registered staff start pending until the Warehouse Keeper approves them and
            assigns their SOP role.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {!canManageRoles && (
        <div className="flex items-center gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            View-only mode: only the <strong>Warehouse Keeper</strong> can approve pending accounts
            or change staff roles.
          </span>
        </div>
      )}

      {pendingCount > 0 && (
        <div className="flex items-center gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-950">
          <Clock className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            {pendingCount} staff account{pendingCount === 1 ? '' : 's'} waiting for role assignment
            and approval.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-[11px] text-red-900">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <th className="px-3 py-2">Staff Member</th>
              <th className="px-3 py-2">SOP Role</th>
              <th className="px-3 py-2">Badge / Dept</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Loading staff profiles…
                </td>
              </tr>
            ) : staff.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  No staff profiles found.
                </td>
              </tr>
            ) : (
              staff.map((person) => {
                const draft = drafts[person.id] || {
                  role: person.role,
                  isActive: person.isActive,
                  badge: person.badgeNumber,
                  dept: person.department,
                };
                const isSelf = person.id === currentUserId;
                const isBusy = busyId === person.id;

                return (
                  <tr key={person.id} className={!person.isActive ? 'bg-amber-50/40' : ''}>
                    <td className="px-3 py-2.5 align-top">
                      <div className="font-semibold text-slate-900">
                        {person.fullName}{' '}
                        {isSelf && (
                          <span className="ml-1 rounded bg-slate-200 px-1.5 py-0.2 font-mono text-[10px] text-slate-700">
                            You
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">{person.email}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        Joined {formatDateTime(person.createdAt)}
                      </div>
                    </td>

                    <td className="px-3 py-2.5 align-top">
                      <select
                        disabled={!canManageRoles || isSelf || isBusy}
                        value={draft.role}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [person.id]: { ...draft, role: e.target.value as UserRole },
                          }))
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 disabled:bg-slate-100"
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="px-3 py-2.5 align-top">
                      <div className="flex flex-col gap-1">
                        <input
                          type="text"
                          disabled={!canManageRoles || isBusy}
                          value={draft.badge}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [person.id]: { ...draft, badge: e.target.value },
                            }))
                          }
                          placeholder="Badge ID"
                          className="w-32 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[11px] text-slate-900 disabled:bg-slate-100"
                        />
                        <input
                          type="text"
                          disabled={!canManageRoles || isBusy}
                          value={draft.dept}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [person.id]: { ...draft, dept: e.target.value },
                            }))
                          }
                          placeholder="Department"
                          className="w-40 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-900 disabled:bg-slate-100"
                        />
                      </div>
                    </td>

                    <td className="px-3 py-2.5 align-top">
                      {person.isActive ? (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                          <Clock className="h-3 w-3" />
                          Pending Approval
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-2.5 text-right align-top">
                      {canManageRoles ? (
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {!person.isActive ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSave(person, true)}
                              className="rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                            >
                              {isBusy ? 'Saving…' : 'Approve & Assign'}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSave(person, true)}
                                className="rounded bg-[#0c323b] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#154652] disabled:opacity-60"
                              >
                                {isBusy ? 'Saving…' : 'Save Role'}
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleSave(person, false)}
                                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                                >
                                  Deactivate
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Read only</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

