import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, ShieldAlert, Trash2, Users } from 'lucide-react';
import {
  deleteStaffAccount,
  fetchStaffProfiles,
  updateStaffAccount,
  type StaffAccountRecord,
} from '../../lib/jobsApi';
import type { UserRole } from '../auth/AuthContext';
import { formatDateTime } from '../../lib/format';
import { Modal } from '../../components/ui/Modal';
import { SelectDropdown, type SelectOption } from '../../components/ui/SelectDropdown';
import { setCustomsBondOfficer } from '../../lib/emailApi';

interface StaffManagementPanelProps {
  currentUserId: string | undefined;
  canManageRoles: boolean;
  onUpdated: (message: string) => void;
}

const ROLE_OPTIONS: Array<SelectOption<UserRole>> = [
  { value: 'customer', label: 'Customer (Portal Access)' },
  { value: 'warehouse_keeper', label: 'Warehouse Keeper (Main Admin)' },
  { value: 'admin_compliance', label: 'Admin Team' },
  { value: 'warehouse_manager', label: 'Warehouse Manager (Ops)' },
  { value: 'accounts_team', label: 'Accounts Team' },
  { value: 'security_team', label: 'Security Team (Gate)' },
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
  const [deleteTarget, setDeleteTarget] = useState<StaffAccountRecord | null>(null);
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [officerEmail, setOfficerEmail] = useState('');
  const [officerName, setOfficerName] = useState('');
  const [savingOfficer, setSavingOfficer] = useState(false);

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
      const activeOfficer = rows.find(
        (r) => r.role === 'customs_bond_officer' && r.isActive
      );
      if (activeOfficer) {
        setOfficerEmail(activeOfficer.email);
        setOfficerName(activeOfficer.fullName);
      }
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

  const openDeleteConfirm = (person: StaffAccountRecord) => {
    setDeleteTarget(person);
    setDeleteStep(1);
    setDeleteConfirmText('');
    setError(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteStep === 1) {
      setDeleteStep(2);
      return;
    }
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;

    setBusyId(deleteTarget.id);
    setError(null);
    try {
      await deleteStaffAccount(deleteTarget.id);
      const removedName = deleteTarget.fullName;
      setDeleteTarget(null);
      await load();
      onUpdated(`Permanently deleted user account for ${removedName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user account.');
      setDeleteTarget(null);
    } finally {
      setBusyId(null);
    }
  };

  const activeOfficer = staff.find(
    (s) => s.role === 'customs_bond_officer' && s.isActive
  );

  const handleSaveBondOfficer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!officerEmail.trim()) return;
    setSavingOfficer(true);
    setError(null);
    try {
      const updated = await setCustomsBondOfficer({
        email: officerEmail,
        fullName: officerName,
      });
      await load();
      onUpdated(`Customs Bond Officer updated to ${updated.fullName} (${updated.email}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update Bond Officer.');
    } finally {
      setSavingOfficer(false);
    }
  };

  const pendingCount = staff.filter((s) => !s.isActive).length;

  return (
    <div className="space-y-4 p-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8D8D8] pb-3.5">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#191919]">
            <Users className="h-5 w-5 text-[#852929]" />
            <span>Staff Accounts &amp; Roles</span>
          </h2>
          <p className="mt-0.5 text-sm text-[#5A5A5A]">
            New signups start as Customer accounts. Reassign any account to Customer or a staff team role here.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[4px] border border-[#D8D8D8] bg-white px-4 text-sm font-semibold text-[#191919] hover:bg-[#F2F2F2]"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Refresh</span>
        </button>
      </div>

      {!canManageRoles && (
        <div className="flex items-center gap-2 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3.5 py-2.5 text-sm text-[#852929]">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>Only the Warehouse Keeper can approve accounts or change staff roles.</span>
        </div>
      )}

      {pendingCount > 0 && (
        <div className="flex items-center gap-2 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3.5 py-2.5 text-sm font-semibold text-[#852929]">
          <Clock className="h-4 w-4 shrink-0" />
          <span>
            {pendingCount} staff account{pendingCount === 1 ? '' : 's'} waiting for approval.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3.5 py-2.5 text-sm text-[#852929]">
          {error}
        </div>
      )}

      {canManageRoles && (
        <form
          onSubmit={handleSaveBondOfficer}
          className="flex flex-wrap items-end gap-3 rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4"
        >
          <div className="min-w-[220px] flex-1">
            <div className="text-xs font-bold uppercase tracking-wider text-[#5A5A5A]">
              Designated Customs Bond Officer (Discrepancy Recipient)
            </div>
            <div className="mt-0.5 text-xs text-[#5A5A5A]">
              Active:{' '}
              <strong className="text-[#191919]">
                {activeOfficer
                  ? `${activeOfficer.fullName} (${activeOfficer.email})`
                  : 'Default fallback (bond.officer@customs.gov.in)'}
              </strong>
            </div>
          </div>
          <div>
            <label htmlFor="bond-officer-name" className="mb-1 block text-xs font-semibold text-[#5A5A5A]">
              Officer Name
            </label>
            <input
              id="bond-officer-name"
              type="text"
              value={officerName}
              onChange={(e) => setOfficerName(e.target.value)}
              placeholder="Superintendent Name"
              className="h-9 w-48 rounded-[4px] border border-[#C1C1C1] bg-white px-3 text-sm text-[#191919] focus:border-[#191919] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="bond-officer-email" className="mb-1 block text-xs font-semibold text-[#5A5A5A]">
              Officer Email <span className="text-[#852929]">*</span>
            </label>
            <input
              id="bond-officer-email"
              type="email"
              required
              value={officerEmail}
              onChange={(e) => setOfficerEmail(e.target.value)}
              placeholder="officer@customs.gov.in"
              className="h-9 w-64 rounded-[4px] border border-[#C1C1C1] bg-white px-3 text-sm text-[#191919] focus:border-[#191919] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={savingOfficer}
            className="h-9 cursor-pointer rounded-[4px] bg-[#852929] px-4 text-xs font-bold text-white hover:bg-[#6E2020] disabled:opacity-55"
          >
            {savingOfficer ? 'Saving…' : 'Change Bond Officer'}
          </button>
        </form>
      )}

      <div className="overflow-x-auto rounded-[6px] border border-[#D8D8D8]">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#D8D8D8] bg-[#F2F2F2] text-xs font-semibold text-[#5A5A5A]">
              <th className="px-4 py-3">Staff Member</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Badge &amp; Department</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D8D8D8] bg-white">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#5A5A5A]">
                  Loading staff accounts…
                </td>
              </tr>
            ) : staff.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#5A5A5A]">
                  No staff accounts found.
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
                    <td className="px-4 py-3 align-top">
                      <div className="font-semibold text-[#191919]">
                        {person.fullName}{' '}
                        {isSelf && (
                          <span className="ml-1 rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2] px-2 py-0.5 text-xs text-[#5A5A5A]">
                            You
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#5A5A5A]">{person.email}</div>
                      <div className="mt-0.5 text-xs text-[#7A7A7A]">
                        Joined {formatDateTime(person.createdAt)}
                      </div>
                    </td>

                    <td className="w-64 px-4 py-3 align-top">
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

                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-col gap-2">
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
                          className="h-9 w-40 rounded-[4px] border border-[#C1C1C1] bg-white px-3 text-sm text-[#191919] focus:border-[#191919] focus:outline-none disabled:bg-[#F2F2F2]"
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
                          className="h-9 w-48 rounded-[4px] border border-[#C1C1C1] bg-white px-3 text-sm text-[#191919] focus:border-[#191919] focus:outline-none disabled:bg-[#F2F2F2]"
                        />
                      </div>
                    </td>

                    <td className="px-4 py-3 align-top">
                      {person.isActive ? (
                        <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#191919] bg-white px-2.5 py-1 text-xs font-semibold text-[#191919]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-2.5 py-1 text-xs font-semibold text-[#852929]">
                          <Clock className="h-3.5 w-3.5" />
                          Pending
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right align-top">
                      {canManageRoles ? (
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {!person.isActive ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSave(person, true)}
                              className="h-9 cursor-pointer rounded-[4px] bg-[#852929] px-3.5 text-sm font-semibold text-white hover:bg-[#6E2020] disabled:opacity-60"
                            >
                              {isBusy ? 'Saving…' : 'Approve & Assign'}
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSave(person, true)}
                                className="h-9 cursor-pointer rounded-[4px] bg-[#191919] px-3.5 text-sm font-semibold text-white hover:bg-[#333333] disabled:opacity-60"
                              >
                                {isBusy ? 'Saving…' : 'Save Role'}
                              </button>
                              {!isSelf && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleSave(person, false)}
                                    className="h-9 cursor-pointer rounded-[4px] border border-[#D8D8D8] bg-white px-3.5 text-sm font-semibold text-[#191919] hover:bg-[#F2F2F2] disabled:opacity-60"
                                  >
                                    Deactivate
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => openDeleteConfirm(person)}
                                    className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-3 text-sm font-semibold text-[#852929] hover:bg-[#852929] hover:text-white disabled:opacity-60"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>Delete</span>
                                  </button>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      ) : (
                        <span className="text-sm text-[#7A7A7A]">Read only</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {deleteTarget && (
        <Modal
          open
          onClose={() => setDeleteTarget(null)}
          title={
            deleteStep === 1
              ? 'Delete User Account (Step 1 of 2)'
              : 'Final Confirmation — Permanent Deletion (Step 2 of 2)'
          }
          description="Only the Main Admin (Warehouse Keeper) can permanently remove accounts."
        >
          <div className="space-y-4 text-sm">
            <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] p-3 text-xs text-[#852929]">
              <div>
                <strong>User:</strong> {deleteTarget.fullName} ({deleteTarget.email})
              </div>
              <div>
                <strong>Role:</strong> {deleteTarget.role.replace(/_/g, ' ')}
              </div>
              <div className="mt-1">
                {deleteStep === 1
                  ? 'This will permanently revoke login access and remove this user profile.'
                  : 'This action cannot be undone. Type DELETE below to permanently delete this account.'}
              </div>
            </div>

            {deleteStep === 2 && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#191919]">
                  Type <span className="font-mono text-[#852929]">DELETE</span> to confirm
                </label>
                <input
                  type="text"
                  autoFocus
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="h-10 w-full rounded-[4px] border border-[#C1C1C1] px-3 font-mono text-sm focus:border-[#852929] focus:outline-none"
                />
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 cursor-pointer rounded-[4px] border border-[#D8D8D8] px-4 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  busyId === deleteTarget.id ||
                  (deleteStep === 2 && deleteConfirmText.trim().toUpperCase() !== 'DELETE')
                }
                onClick={() => void handleConfirmDelete()}
                className="h-9 cursor-pointer rounded-[4px] bg-[#852929] px-4 text-xs font-bold text-white hover:bg-[#6E2020] disabled:opacity-50"
              >
                {busyId === deleteTarget.id
                  ? 'Deleting…'
                  : deleteStep === 1
                    ? 'Continue to Final Confirmation'
                    : 'Permanently Delete User'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
