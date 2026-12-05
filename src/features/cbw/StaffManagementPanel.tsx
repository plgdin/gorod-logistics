import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, ShieldAlert, Users } from 'lucide-react';
import {
  fetchStaffProfiles,
  updateStaffAccount,
  type StaffAccountRecord,
} from '../../lib/jobsApi';
import type { UserRole } from '../auth/AuthContext';
import { formatDateTime } from '../../lib/format';
import { SelectDropdown, type SelectOption } from '../../components/ui/SelectDropdown';

interface StaffManagementPanelProps {
  currentUserId: string | undefined;
  canManageRoles: boolean;
  onUpdated: (message: string) => void;
}

const ROLE_OPTIONS: Array<SelectOption<UserRole>> = [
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8D8D8] pb-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#191919]">
            <Users className="h-4 w-4 text-[#852929]" />
            <span>Staff Accounts &amp; Role Assignment</span>
          </h2>
          <p className="mt-0.5 text-xs text-[#5A5A5A]">
            Self-registered staff start pending until the Warehouse Keeper approves them and
            assigns their SOP role.
          </p>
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

      {!canManageRoles && (
        <div className="flex items-center gap-2 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs text-[#852929]">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>
            Restricted: only the <strong>Warehouse Keeper</strong> can approve pending accounts or
            assign staff roles.
          </span>
        </div>
      )}

      {pendingCount > 0 && (
        <div className="flex items-center gap-2 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs font-semibold text-[#852929]">
          <Clock className="h-4 w-4 shrink-0" />
          <span>
            {pendingCount} staff account{pendingCount === 1 ? '' : 's'} waiting for role assignment
            and approval.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 py-2 text-xs text-[#852929]">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-[6px] border border-[#D8D8D8]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#D8D8D8] bg-[#F2F2F2] text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5A5A]">
              <th className="px-3.5 py-2.5">Staff Member</th>
              <th className="px-3.5 py-2.5">SOP Role</th>
              <th className="px-3.5 py-2.5">Badge / Dept</th>
              <th className="px-3.5 py-2.5">Status</th>
              <th className="px-3.5 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D8D8D8] bg-white">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#5A5A5A]">
                  Loading staff profiles…
                </td>
              </tr>
            ) : staff.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#5A5A5A]">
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
                  <tr key={person.id} className={!person.isActive ? 'bg-[#F4E9E9]/40' : ''}>
                    <td className="px-3.5 py-3 align-top">
                      <div className="font-semibold text-[#191919]">
                        {person.fullName}{' '}
                        {isSelf && (
                          <span className="ml-1 rounded-[2px] border border-[#D8D8D8] bg-[#F2F2F2] px-1.5 py-0.5 font-mono text-[10px] text-[#5A5A5A]">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-[#5A5A5A]">{person.email}</div>
                      <div className="mt-0.5 text-[10px] text-[#7A7A7A]">
                        Joined {formatDateTime(person.createdAt)}
                      </div>
                    </td>

                    <td className="w-60 px-3.5 py-3 align-top">
                      <SelectDropdown
                        value={draft.role}
                        disabled={!canManageRoles || isSelf || isBusy}
                        onChange={(nextRole) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [person.id]: { ...draft, role: nextRole },
                          }))
                        }
                        options={ROLE_OPTIONS}
                        ariaLabel={`Role for ${person.fullName}`}
                        size="sm"
                      />
                    </td>

                    <td className="px-3.5 py-3 align-top">
                      <div className="flex flex-col gap-1.5">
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
                          className="h-8 w-36 rounded-[4px] border border-[#C1C1C1] bg-white px-2.5 font-mono text-[11px] text-[#191919] focus:border-[#191919] focus:outline-none disabled:bg-[#F2F2F2]"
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
                          className="h-8 w-44 rounded-[4px] border border-[#C1C1C1] bg-white px-2.5 text-[11px] text-[#191919] focus:border-[#191919] focus:outline-none disabled:bg-[#F2F2F2]"
                        />
                      </div>
                    </td>

                    <td className="px-3.5 py-3 align-top">
                      {person.isActive ? (
                        <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#191919] bg-white px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#191919]">
                          <CheckCircle2 className="h-3 w-3" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#852929] bg-[#F4E9E9] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#852929]">
                          <Clock className="h-3 w-3" />
                          Pending
                        </span>
                      )}
                    </td>

                    <td className="px-3.5 py-3 text-right align-top">
                      {canManageRoles ? (
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {!person.isActive ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSave(person, true)}
                              className="h-8 cursor-pointer rounded-[4px] bg-[#852929] px-3 text-xs font-bold text-white hover:bg-[#6E2020] disabled:opacity-60"
                            >
                              {isBusy ? 'Saving…' : 'Approve & Assign'}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSave(person, true)}
                                className="h-8 cursor-pointer rounded-[4px] bg-[#191919] px-3 text-xs font-bold text-white hover:bg-[#333333] disabled:opacity-60"
                              >
                                {isBusy ? 'Saving…' : 'Save Role'}
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleSave(person, false)}
                                  className="h-8 cursor-pointer rounded-[4px] border border-[#D8D8D8] bg-white px-3 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2] disabled:opacity-60"
                                >
                                  Deactivate
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-[#7A7A7A]">Read only</span>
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
