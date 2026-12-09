import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileText,
  LogOut,
  PackagePlus,
  RefreshCw,
  Search,
  Truck,
  UserCog,
  Wrench,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import {
  fetchCustomerJobs,
  fetchCustomerProfile,
  fetchJobDocuments,
  type CustomerProfileData,
  type DashboardJob,
} from '../lib/jobsApi';
import { getCbwDocumentSignedUrl } from '../lib/documentsApi';
import type { JobDocumentRecord } from '../lib/jobsApi';
import { JobStatusBadge } from '../components/ui/OperationalPrimitives';
import { SEO } from '../components/ui/SEO';
import { formatDate, formatDateTime, formatKg } from '../lib/format';
import {
  CustomerBookingDialog,
  CustomerEtaDialog,
  CustomerHandlingDialog,
  CustomerProfileDialog,
  CustomerRemovalDialog,
} from '../features/portal/CustomerPortalDialogs';

type PortalDialog =
  | { kind: 'booking' }
  | { kind: 'profile' }
  | { kind: 'eta'; job: DashboardJob }
  | { kind: 'removal'; job: DashboardJob }
  | { kind: 'handling'; job: DashboardJob }
  | null;

const CustomerBoeLink: React.FC<{ jobId: string }> = ({ jobId }) => {
  const [document, setDocument] = useState<JobDocumentRecord | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchJobDocuments(jobId)
      .then((rows) => {
        if (active) setDocument(rows.find((row) => row.docCategory === 'boe_pdf') || null);
      })
      .catch(() => {
        if (active) setDocument(null);
      });
    return () => {
      active = false;
    };
  }, [jobId]);

  const openDocument = async () => {
    if (!document) return;
    setBusy(true);
    try {
      const url = await getCbwDocumentSignedUrl(document.filePath);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      // The document list remains visible; a fresh signed URL will be requested on retry.
    } finally {
      setBusy(false);
    }
  };

  if (!document) return null;

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void openDocument()}
      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#852929] underline disabled:opacity-50"
    >
      <FileText className="h-3 w-3" />
      <span>{busy ? 'Opening…' : 'View uploaded BOE'}</span>
      <ExternalLink className="h-3 w-3" />
    </button>
  );
};

export const CustomerPortalPage: React.FC = () => {
  const { currentUser, logout } = useAuth();
  const [jobs, setJobs] = useState<DashboardJob[]>([]);
  const [profile, setProfile] = useState<CustomerProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<PortalDialog>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rows, prof] = await Promise.all([
        fetchCustomerJobs(),
        fetchCustomerProfile().catch(() => null),
      ]);
      setJobs(rows);
      if (prof) setProfile(prof);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your consignments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const handleSaved = (msg: string) => {
    setDialog(null);
    setNotice(msg);
    void loadJobs();
  };

  const filtered = jobs.filter((j) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      j.jobNumber.toLowerCase().includes(q) ||
      j.boeNumber.toLowerCase().includes(q) ||
      j.cargoDesc.toLowerCase().includes(q)
    );
  });

  const inStorageCount = jobs.filter((j) => j.status === 'Binned & GRA Issued').length;
  const holdCount = jobs.filter((j) => j.status === 'Weight Escalated').length;
  const closedCount = jobs.filter((j) => j.status === 'Gate Out Closed').length;

  return (
    <div className="min-h-screen bg-[#F2F2F2] font-sans text-[#191919]">
      <SEO
        title="Customer Portal | Gorod Logistics"
        description="Track bonded cargo status, submit BOE storage requests, update ETA, and request removals."
      />

      <header className="border-t-2 border-[#852929] bg-[#191919] text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2.5">
              <img src="/logo-tint.png" alt="Gorod Logistics" className="h-7 w-auto" />
            </Link>
            <span className="rounded-[3px] border border-white/15 bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-[#F2F2F2]">
              Customer Portal
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div className="text-right">
              <div className="font-semibold text-white">{currentUser?.full_name}</div>
              <div className="text-[#C1C1C1]">{currentUser?.email}</div>
            </div>
            {currentUser?.role !== 'customer' && (
              <Link
                to="/admin"
                className="rounded-[4px] border border-white/20 px-3 py-1.5 font-semibold text-white hover:bg-white/10"
              >
                Operations Desk
              </Link>
            )}
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/20 px-3 py-1.5 font-semibold text-white hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-5 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#191919]">My Bonded Consignments</h1>
            <p className="text-xs text-[#5A5A5A]">
              Book inward storage, update arrival ETA, track custody status, and request removals or handling.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDialog({ kind: 'profile' })}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#D8D8D8] bg-white px-3.5 text-xs font-semibold hover:bg-[#F2F2F2]"
            >
              <UserCog className="h-3.5 w-3.5" />
              <span>My Profile</span>
            </button>
            <button
              type="button"
              onClick={() => void loadJobs()}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#D8D8D8] bg-white px-3.5 text-xs font-semibold hover:bg-[#F2F2F2]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setDialog({ kind: 'booking' })}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[4px] bg-[#852929] px-4 text-xs font-bold text-white hover:bg-[#6E2020]"
            >
              <PackagePlus className="h-4 w-4" />
              <span>Request Cargo Storage (BOE)</span>
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-4">
            <div className="text-xs text-[#5A5A5A]">Total Consignments</div>
            <div className="mt-1 font-mono text-2xl font-bold">{jobs.length}</div>
          </div>
          <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-4">
            <div className="text-xs text-[#5A5A5A]">In Bonded Storage</div>
            <div className="mt-1 font-mono text-2xl font-bold">{inStorageCount}</div>
          </div>
          <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-4">
            <div className="text-xs text-[#5A5A5A]">Customs / Weight Holds</div>
            <div className="mt-1 font-mono text-2xl font-bold text-[#852929]">{holdCount}</div>
          </div>
          <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-4">
            <div className="text-xs text-[#5A5A5A]">Removed / Closed</div>
            <div className="mt-1 font-mono text-2xl font-bold">{closedCount}</div>
          </div>
        </div>

        {notice && (
          <div className="flex items-center gap-2 rounded-[4px] border border-[#191919] bg-white px-4 py-2.5 text-xs font-semibold text-[#191919]">
            <CheckCircle2 className="h-4 w-4 text-[#191919]" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className="rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-4 py-2.5 text-xs text-[#852929]">
            {error}
          </div>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A5A5A]" />
          <input
            type="text"
            placeholder="Search by Job #, BOE #, or cargo description…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded-[4px] border border-[#C1C1C1] bg-white pl-9 pr-3 text-sm focus:border-[#191919] focus:outline-none"
          />
        </div>

        {loading ? (
          <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-10 text-center text-sm text-[#5A5A5A]">
            Loading your consignments…
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-10 text-center">
            <Box className="mx-auto h-8 w-8 text-[#C1C1C1]" />
            <div className="mt-2 text-sm font-bold text-[#191919]">No consignments yet</div>
            <p className="mt-1 text-xs text-[#5A5A5A]">
              Click &ldquo;Request Cargo Storage (BOE)&rdquo; to submit your first shipment.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((job) => {
              const isClosed = job.status === 'Gate Out Closed';
              const isHold = job.status === 'Weight Escalated';
              const availPkgs = job.availablePackageCount ?? job.actualPackageCount ?? job.packages;
              const availWt = job.availableWeightKg ?? job.actualWeightKg ?? job.declaredWeightKg;
              const canRemove =
                !isClosed &&
                !isHold &&
                availPkgs > 0 &&
                ['Binned & GRA Issued', 'Inspection Passed', 'Removal Requested'].includes(job.status);

              return (
                <div
                  key={job.id}
                  className="rounded-[6px] border border-[#D8D8D8] bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#191919]">
                          {job.jobNumber}
                        </span>
                        <span className="font-mono text-xs text-[#5A5A5A]">
                          BOE {job.boeNumber} ({formatDate(job.boeDate)})
                        </span>
                        <CustomerBoeLink jobId={job.id} />
                        <JobStatusBadge status={job.status} />
                      </div>
                      <p className="mt-1 text-sm font-medium text-[#191919]">{job.cargoDesc}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isClosed && (
                        <button
                          type="button"
                          onClick={() => setDialog({ kind: 'eta', job })}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#D8D8D8] bg-white px-3 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
                        >
                          <CalendarClock className="h-3.5 w-3.5" />
                          <span>Set ETA</span>
                        </button>
                      )}
                      {canRemove && (
                        <button
                          type="button"
                          onClick={() => setDialog({ kind: 'removal', job })}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#852929] px-3 text-xs font-bold text-white hover:bg-[#6E2020]"
                        >
                          <Truck className="h-3.5 w-3.5" />
                          <span>Request Removal</span>
                        </button>
                      )}
                      {!isClosed && (
                        <button
                          type="button"
                          onClick={() => setDialog({ kind: 'handling', job })}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#191919] px-3 text-xs font-bold text-white hover:bg-[#333333]"
                        >
                          <Wrench className="h-3.5 w-3.5" />
                          <span>Request Handling</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#F2F2F2] pt-3 text-xs text-[#5A5A5A] sm:grid-cols-5">
                    <div>
                      <span className="block text-[10px] uppercase">Balance</span>
                      <span className="font-mono font-semibold text-[#191919]">
                        {availPkgs} pkgs · {formatKg(availWt)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase">Storage Bin</span>
                      <span className="font-mono font-semibold text-[#191919]">
                        {job.assignedBin || 'Pending'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase">Space Cert / GRA</span>
                      <span className="font-mono font-semibold text-[#191919]">
                        {job.spaceCertificateNumber || '—'} / {job.graNumber || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase">NDC / Outpass</span>
                      <span className="font-mono font-semibold text-[#191919]">
                        {job.ndcNumber || '—'} / {job.outpassNumber || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase">Inward ETA</span>
                      <span className="font-mono font-semibold text-[#191919]">
                        {job.inwardEta ? formatDateTime(job.inwardEta) : 'Not set'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {dialog?.kind === 'booking' && (
        <CustomerBookingDialog
          open
          defaultName={profile?.fullName || currentUser?.full_name || ''}
          defaultEmail={profile?.contactEmail || profile?.email || currentUser?.email || ''}
          defaultPhone={profile?.phone || ''}
          defaultCompany={profile?.companyName || ''}
          defaultIec={profile?.iecCode || ''}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'profile' && (
        <CustomerProfileDialog
          open
          profile={
            profile ?? {
              fullName: currentUser?.full_name || '',
              email: currentUser?.email || '',
              contactEmail: currentUser?.email || '',
              phone: '',
              companyName: '',
              iecCode: '',
            }
          }
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'eta' && (
        <CustomerEtaDialog
          open
          job={dialog.job}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'removal' && (
        <CustomerRemovalDialog
          open
          job={dialog.job}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'handling' && (
        <CustomerHandlingDialog
          open
          job={dialog.job}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
};

