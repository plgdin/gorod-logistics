import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  CalendarClock,
  CheckCircle2,
  Download,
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
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../features/auth/AuthContext';
import {
  fetchCustomerJobs,
  fetchCustomerProfile,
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
import { SpaceCertificatePrintModal } from '../features/cbw/SpaceCertificatePrintModal';
import { GraPrintModal } from '../features/cbw/GraPrintModal';
import { OfflineSyncBar } from '../components/ui/OfflineSyncBar';
import { JobCommunicationPanel } from '../features/cbw/JobCommunicationPanel';
import {
  computeExpiringAlerts,
  fetchAssignedTeamContacts,
  fetchMyCustomerCode,
  type AssignedContactInfo,
} from '../lib/v2Api';

type PortalDialog =
  | { kind: 'booking' }
  | { kind: 'profile' }
  | { kind: 'eta'; job: DashboardJob }
  | { kind: 'removal'; job: DashboardJob }
  | { kind: 'handling'; job: DashboardJob }
  | { kind: 'space_cert'; job: DashboardJob }
  | { kind: 'gra'; job: DashboardJob }
  | null;

const formatDocCategory = (cat: string) =>
  cat.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const CustomerBoeLink: React.FC<{ jobId: string }> = ({ jobId }) => {
  const [documents, setDocuments] = useState<JobDocumentRecord[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    fileName: string;
    blobUrl: string;
    isImage: boolean;
    isPdf: boolean;
  } | null>(null);

  useEffect(() => {
    // Customer Portal restricts document visibility strictly to Space Certificate and GRA.
    setDocuments([]);
  }, [jobId]);

  const closePreview = () => {
    if (previewDoc) {
      URL.revokeObjectURL(previewDoc.blobUrl);
      setPreviewDoc(null);
    }
  };

  const openDocument = async (doc: JobDocumentRecord) => {
    setBusyId(doc.id);
    try {
      const url = await getCbwDocumentSignedUrl(doc.filePath);
      const res = await fetch(url);
      if (!res.ok) throw new Error('Could not load file.');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const lower = (doc.fileName || doc.filePath).toLowerCase();
      const isImage =
        blob.type.startsWith('image/') ||
        /\.(png|jpe?g|webp|gif|bmp|svg)$/.test(lower);
      const isPdf = blob.type === 'application/pdf' || lower.endsWith('.pdf');
      setPreviewDoc((prev) => {
        if (prev) URL.revokeObjectURL(prev.blobUrl);
        return { fileName: doc.fileName, blobUrl, isImage, isPdf };
      });
    } catch {
      // A fresh signed URL will be requested on retry.
    } finally {
      setBusyId(null);
    }
  };

  if (documents.length === 0) return null;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {documents.map((doc) => (
          <button
            key={doc.id}
            type="button"
            disabled={busyId === doc.id}
            onClick={() => void openDocument(doc)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E5E3DD] bg-[#FAF9F6] px-2 py-0.5 text-[11px] font-semibold text-[#852929] hover:border-[#852929] disabled:opacity-50"
          >
            <FileText className="h-3 w-3" />
            <span>
              {busyId === doc.id ? 'Opening…' : formatDocCategory(doc.docCategory)}
            </span>
            <ExternalLink className="h-2.5 w-2.5" />
          </button>
        ))}
      </div>

      {previewDoc && (
        <Modal open onClose={closePreview} title={previewDoc.fileName}>
          <div className="space-y-3">
            <div className="max-h-[72vh] overflow-auto rounded-xl border border-[#E5E3DD] bg-[#FAF9F6] p-2">
              {previewDoc.isImage ? (
                <img
                  src={previewDoc.blobUrl}
                  alt={previewDoc.fileName}
                  className="mx-auto max-h-[68vh] rounded-lg object-contain"
                />
              ) : previewDoc.isPdf ? (
                <iframe
                  src={previewDoc.blobUrl}
                  title={previewDoc.fileName}
                  className="h-[68vh] w-full rounded-lg border-0 bg-white"
                />
              ) : (
                <div className="py-10 text-center text-sm text-[#5A5A5A]">
                  Preview not available for this file type. Use Download below.
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <a
                href={previewDoc.blobUrl}
                download={previewDoc.fileName}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#191919] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#333333]"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
              <button
                type="button"
                onClick={closePreview}
                className="rounded-lg border border-[#D4D2CC] bg-white px-3 py-1.5 text-xs font-semibold text-[#191919] hover:bg-[#FAF9F6]"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};

const AssignedTeamStrip: React.FC<{
  job: DashboardJob;
  fallback: { ops: AssignedContactInfo; admin: AssignedContactInfo };
  chatOpen: boolean;
  onToggleChat: () => void;
}> = ({ job, fallback, chatOpen, onToggleChat }) => {
  const [team, setTeam] = useState(fallback);

  useEffect(() => {
    let active = true;
    if (!job.assignedTo) {
      setTeam(fallback);
      return;
    }
    fetchAssignedTeamContacts(job.assignedTo)
      .then((res) => {
        if (active) setTeam(res);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [job.assignedTo, fallback]);

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-[#E5E3DD] bg-[#FAF9F6] px-3 py-2 text-[11px]">
      <div className="flex flex-wrap gap-4">
        <span>
          <strong className="text-[#191919]">Ops{job.assignedToName ? ` (${job.assignedToName})` : ''}:</strong>{' '}
          {team.ops.name} · {team.ops.phone} · {team.ops.email}
        </span>
        <span>
          <strong className="text-[#191919]">Admin:</strong> {team.admin.name} ·{' '}
          {team.admin.phone} · {team.admin.email}
        </span>
      </div>
      <button
        type="button"
        onClick={onToggleChat}
        className="cursor-pointer font-semibold text-[#852929] underline"
      >
        {chatOpen ? 'Hide Messages' : 'Message Admin'}
      </button>
    </div>
  );
};

export const CustomerPortalPage: React.FC = () => {
  const { currentUser, logout } = useAuth();
  const [jobs, setJobs] = useState<DashboardJob[]>([]);
  const [profile, setProfile] = useState<CustomerProfileData | null>(null);
  const [customerCode, setCustomerCode] = useState<string>('0000');
  const [contacts, setContacts] = useState<{ ops: AssignedContactInfo; admin: AssignedContactInfo } | null>(null);
  const [portalTab, setPortalTab] = useState<'consignments' | 'inventory_services'>('consignments');
  const [openChatJobId, setOpenChatJobId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<PortalDialog>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rows, prof, code, teamContacts] = await Promise.all([
        fetchCustomerJobs(),
        fetchCustomerProfile().catch(() => null),
        fetchMyCustomerCode().catch(() => '0000'),
        fetchAssignedTeamContacts().catch(() => null),
      ]);
      setJobs(rows);
      if (prof) setProfile(prof);
      setCustomerCode(code);
      if (teamContacts) setContacts(teamContacts);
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
            <span className="rounded-[3px] border border-[#852929] bg-[#852929]/30 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
              ID: {customerCode}
            </span>
            <OfflineSyncBar />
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

        {/* Expiry Alerts */}
        {computeExpiringAlerts(jobs).length > 0 && (
          <div className="rounded-[4px] border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
            <strong>Expiry Alert:</strong>{' '}
            {computeExpiringAlerts(jobs)
              .map((a) => `BOE ${a.boeNumber} expires ${a.expiryDate} (${a.daysLeft}d left)`)
              .join(' · ')}
          </div>
        )}

        {/* Portal Tabs */}
        <div className="flex gap-2 border-b border-[#D8D8D8]">
          <button
            type="button"
            onClick={() => setPortalTab('consignments')}
            className={`cursor-pointer px-4 py-2 text-xs font-bold ${
              portalTab === 'consignments'
                ? 'border-b-2 border-[#852929] text-[#852929]'
                : 'text-[#5A5A5A]'
            }`}
          >
            Consignments ({jobs.length})
          </button>
          <button
            type="button"
            onClick={() => setPortalTab('inventory_services')}
            className={`cursor-pointer px-4 py-2 text-xs font-bold ${
              portalTab === 'inventory_services'
                ? 'border-b-2 border-[#852929] text-[#852929]'
                : 'text-[#5A5A5A]'
            }`}
          >
            Logistics Services &amp; Inventory
          </button>
        </div>

        {portalTab === 'inventory_services' && (
          <div className="space-y-4">
            <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-5">
              <h2 className="text-sm font-bold text-[#191919]">Customer Bonded Inventory Management</h2>
              <p className="mt-1 text-xs text-[#5A5A5A]">
                Live stock balance by Master Ref, BOE, Bin Location, and available packages/weight.
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#D8D8D8] bg-[#FAF9F6] text-[11px] uppercase text-[#5A5A5A]">
                      <th className="px-3 py-2">Master Ref</th>
                      <th className="px-3 py-2">BOE #</th>
                      <th className="px-3 py-2">Cargo</th>
                      <th className="px-3 py-2">Bin</th>
                      <th className="px-3 py-2">Available Stock</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobs.map((j) => (
                      <tr key={j.id} className="border-b border-[#EFEFEF]">
                        <td className="px-3 py-2 font-mono font-bold">{j.jobNumber}</td>
                        <td className="px-3 py-2 font-mono">{j.boeNumber}</td>
                        <td className="px-3 py-2">{j.cargoDesc}</td>
                        <td className="px-3 py-2 font-mono">{j.assignedBin || 'Pending'}</td>
                        <td className="px-3 py-2 font-semibold">
                          {j.availablePackageCount ?? j.packages} pkgs · {formatKg(j.availableWeightKg ?? j.declaredWeightKg)}
                        </td>
                        <td className="px-3 py-2">{j.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-[6px] border border-[#D8D8D8] bg-white p-5">
              <h2 className="text-sm font-bold text-[#191919]">Gorod Logistics Services</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs">
                {[
                  'Contract Logistics',
                  'Freight Services',
                  'Project Logistics',
                  'Cross Border Ecommerce fulfillment Services',
                  'Customs Bonded Services (Warehousing and Trucking)',
                  'Supply Chain Management',
                ].map((srv, idx) => (
                  <div key={srv} className="rounded border border-[#E5E3DD] bg-[#FAF9F6] p-3">
                    <span className="font-mono text-[10px] font-bold text-[#852929]">0{idx + 1}</span>
                    <div className="mt-0.5 font-bold text-[#191919]">{srv}</div>
                  </div>
                ))}
              </div>
            </div>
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
                      <div className="mt-1 flex flex-wrap gap-2">
                        {(job.spaceCertificateNumber ||
                          job.spaceCertificateStatus === 'approved' ||
                          job.spaceCertificateStatus === 'issued') && (
                          <button
                            type="button"
                            onClick={() => setDialog({ kind: 'space_cert', job })}
                            className="cursor-pointer text-[11px] font-semibold text-[#852929] underline"
                          >
                            View Space Cert
                          </button>
                        )}
                        {job.graNumber && (
                          <button
                            type="button"
                            onClick={() => setDialog({ kind: 'gra', job })}
                            className="cursor-pointer text-[11px] font-semibold text-emerald-700 underline"
                          >
                            View GRA
                          </button>
                        )}
                      </div>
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

                  {/* Assigned Operations & Admin Contact Details + Communication */}
                  {contacts && (
                    <AssignedTeamStrip
                      job={job}
                      fallback={contacts}
                      chatOpen={openChatJobId === job.id}
                      onToggleChat={() =>
                        setOpenChatJobId((prev) => (prev === job.id ? null : job.id))
                      }
                    />
                  )}
                  {openChatJobId === job.id && (
                    <div className="mt-3">
                      <JobCommunicationPanel jobId={job.id} jobNumber={job.jobNumber} />
                    </div>
                  )}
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
      {dialog?.kind === 'space_cert' && (
        <SpaceCertificatePrintModal
          job={dialog.job}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'gra' && (
        <GraPrintModal job={dialog.job} onClose={() => setDialog(null)} />
      )}
    </div>
  );
};

