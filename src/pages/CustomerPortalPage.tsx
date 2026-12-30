import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  Boxes,
  CalendarClock,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  PackagePlus,
  PanelLeftClose,
  PanelLeftOpen,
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
  const [portalTab, setPortalTab] = useState<
    'overview' | 'consignments' | 'inventory_services'
  >('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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
  const activeCount = Math.max(jobs.length - closedCount, 0);
  const otherActiveCount = Math.max(
    jobs.length - inStorageCount - holdCount - closedCount,
    0
  );

  const firstName = (currentUser?.full_name || 'Customer').split(' ')[0];
  const userInitials = (currentUser?.full_name || 'CU')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  const monthlySeries = useMemo(() => {
    const now = new Date();
    const buckets: Array<{ key: string; label: string; count: number; weightKg: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      buckets.push({
        key,
        label: d.toLocaleString('en-US', { month: 'short' }),
        count: 0,
        weightKg: 0,
      });
    }
    const byKey = new Map(buckets.map((b) => [b.key, b]));
    for (const job of jobs) {
      const key = (job.boeDate || '').slice(0, 7);
      const match = byKey.get(key);
      if (match) {
        match.count += 1;
        match.weightKg += Number(job.declaredWeightKg) || 0;
      }
    }
    const maxWeight = Math.max(...buckets.map((b) => b.weightKg), 100);
    return { buckets, maxWeight };
  }, [jobs]);

  const donutSegments = useMemo(() => {
    const items = [
      { id: 'storage', label: 'In Storage', value: inStorageCount, color: '#191919' },
      { id: 'hold', label: 'Weight Holds', value: holdCount, color: '#852929' },
      { id: 'active', label: 'In Progress', value: otherActiveCount, color: '#5A5A5A' },
      { id: 'closed', label: 'Closed', value: closedCount, color: '#B8B8B8' },
    ];
    const total = Math.max(jobs.length, 1);
    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return items.map((item) => {
      const fraction = jobs.length > 0 ? item.value / total : 0;
      const dash = fraction * circumference;
      const seg = {
        ...item,
        dashArray: `${dash} ${circumference - dash}`,
        dashOffset: -offset,
      };
      offset += dash;
      return seg;
    });
  }, [jobs.length, inStorageCount, holdCount, otherActiveCount, closedCount]);

  const navItems: Array<{
    id: 'overview' | 'consignments' | 'inventory_services';
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'consignments',
      label: 'Consignments',
      icon: <Boxes className="h-4 w-4 shrink-0" />,
      count: jobs.length,
    },
    {
      id: 'inventory_services',
      label: 'Inventory & Services',
      icon: <Layers className="h-4 w-4 shrink-0" />,
    },
  ];

  const renderSidebar = (collapsed: boolean) => (
    <div className="flex h-full flex-col bg-[#191919] text-white">
      <div
        className={`flex h-16 items-center border-b border-white/10 ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {collapsed ? (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-[#852929]/85 text-white shadow-sm transition-colors hover:bg-[#9E3232]"
            title="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        ) : (
          <>
            <Link to="/" className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#852929]/85 text-xs font-bold tracking-wider text-white shadow-sm">
                GL
              </div>
              <div className="min-w-0 leading-tight">
                <div className="truncate text-sm font-bold text-white">Gorod Logistics</div>
                <div className="truncate font-mono text-[10px] font-medium uppercase tracking-wider text-white/60">
                  ID: {customerCode}
                </div>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className="hidden h-7 w-7 cursor-pointer items-center justify-center rounded-md text-white/65 transition-colors hover:bg-white/10 hover:text-white lg:inline-flex"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        <div>
          {!collapsed && (
            <div className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
              Main
            </div>
          )}
          <div className="space-y-1">
            {navItems.map((item) => {
              const isSelected = portalTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPortalTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  title={collapsed ? item.label : undefined}
                  className={`flex w-full cursor-pointer items-center rounded-xl py-2.5 text-sm font-medium backdrop-blur-xl transition-all duration-200 ${
                    collapsed ? 'justify-center px-0' : 'justify-between gap-2 px-3'
                  } ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#852929]/90 via-[#7A2323]/80 to-[#631B1B]/75 text-white shadow-[0_8px_22px_rgba(133,41,41,0.4)]'
                      : 'text-white/75 hover:bg-gradient-to-r hover:from-white/20 hover:via-white/12 hover:to-white/5 hover:text-white hover:shadow-[0_8px_20px_rgba(0,0,0,0.32)]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {item.icon}
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && item.count !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-white/10 text-white/80'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          {!collapsed && (
            <div className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
              Account
            </div>
          )}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setDialog({ kind: 'profile' });
                setMobileMenuOpen(false);
              }}
              title={collapsed ? 'My Profile' : undefined}
              className={`flex w-full cursor-pointer items-center rounded-xl py-2.5 text-sm font-medium text-white/75 backdrop-blur-xl transition-all duration-200 hover:bg-gradient-to-r hover:from-white/20 hover:via-white/12 hover:to-white/5 hover:text-white hover:shadow-[0_8px_20px_rgba(0,0,0,0.32)] ${
                collapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
              }`}
            >
              <UserCog className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">My Profile</span>}
            </button>
            {currentUser?.role !== 'customer' && (
              <Link
                to="/admin"
                title={collapsed ? 'Operations Desk' : undefined}
                className={`flex w-full items-center rounded-xl py-2.5 text-sm font-medium text-white/75 backdrop-blur-xl transition-all duration-200 hover:bg-gradient-to-r hover:from-white/20 hover:via-white/12 hover:to-white/5 hover:text-white hover:shadow-[0_8px_20px_rgba(0,0,0,0.32)] ${
                  collapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
                }`}
              >
                <ExternalLink className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">Operations Desk</span>}
              </Link>
            )}
          </div>
        </div>
      </nav>

      <div className="border-t border-white/10 p-3">
        <div
          className={`flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/10 p-2 backdrop-blur-md ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#A13636] to-[#631B1B] text-xs font-bold text-white">
            {userInitials || 'CU'}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-xs font-semibold text-white">
                {currentUser?.full_name || 'Customer'}
              </div>
              <div className="truncate text-[10px] text-white/60">
                {currentUser?.email}
              </div>
            </div>
          )}
          {!collapsed && (
            <button
              type="button"
              onClick={() => void logout()}
              title="Sign out"
              className="cursor-pointer rounded-md p-1.5 text-white/70 transition-colors hover:bg-white/15 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const renderConsignmentCard = (job: DashboardJob) => {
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
        className="rounded-2xl border border-[#E2E2E2] bg-[#F2F2F2]/75 p-5 shadow-[0_6px_24px_rgba(0,0,0,0.05)] backdrop-blur-xl transition-all hover:bg-[#ECECEC]/85 hover:shadow-[0_10px_30px_rgba(0,0,0,0.08)]"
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
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#D8D8D8] bg-white px-3 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
              >
                <CalendarClock className="h-3.5 w-3.5" />
                <span>Set ETA</span>
              </button>
            )}
            {canRemove && (
              <button
                type="button"
                onClick={() => setDialog({ kind: 'removal', job })}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#852929] px-3.5 text-xs font-bold text-white hover:bg-[#6E2020]"
              >
                <Truck className="h-3.5 w-3.5" />
                <span>Request Removal</span>
              </button>
            )}
            {!isClosed && (
              <button
                type="button"
                onClick={() => setDialog({ kind: 'handling', job })}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#191919] px-3.5 text-xs font-bold text-white hover:bg-[#333333]"
              >
                <Wrench className="h-3.5 w-3.5" />
                <span>Request Handling</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#F0F0F0] pt-3 text-xs text-[#5A5A5A] sm:grid-cols-5">
          <div>
            <span className="block text-[10px] font-semibold uppercase tracking-wider">Balance</span>
            <span className="font-mono font-semibold text-[#191919]">
              {availPkgs} pkgs · {formatKg(availWt)}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-semibold uppercase tracking-wider">Storage Bin</span>
            <span className="font-mono font-semibold text-[#191919]">
              {job.assignedBin || 'Pending'}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-semibold uppercase tracking-wider">Space Cert / GRA</span>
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
            <span className="block text-[10px] font-semibold uppercase tracking-wider">NDC / Outpass</span>
            <span className="font-mono font-semibold text-[#191919]">
              {job.ndcNumber || '—'} / {job.outpassNumber || '—'}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-semibold uppercase tracking-wider">Inward ETA</span>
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
  };

  return (
    <div className="flex min-h-screen bg-white font-sans text-[#191919]">
      <SEO
        title="Customer Portal | Gorod Logistics"
        description="Track bonded cargo status, submit BOE storage requests, update ETA, and request removals."
      />

      {/* Desktop Fixed Dark-Charcoal Sidebar */}
      <aside
        className={`relative z-20 hidden shrink-0 transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-screen ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        {renderSidebar(sidebarCollapsed)}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#191919]/50 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-[256px] max-w-[82vw] shadow-2xl">
            {renderSidebar(false)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Sticky Light Top Bar */}
        <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#D8D8D8] bg-white text-[#191919] lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="relative hidden w-full max-w-md sm:block">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A5A5A]" />
                <input
                  type="text"
                  placeholder="Search by Job #, BOE #, or cargo description…"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    if (portalTab === 'overview' && e.target.value.trim()) {
                      setPortalTab('consignments');
                    }
                  }}
                  className="h-10 w-full rounded-full border border-[#E5E5E5] bg-[#F5F5F5] pl-10 pr-4 text-sm text-[#191919] placeholder:text-[#7A7A7A] focus:border-[#852929] focus:bg-white focus:outline-none"
                />
              </div>
              <span className="truncate text-base font-bold text-[#191919] sm:hidden">
                Customer Portal
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => void loadJobs()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#D8D8D8] bg-white px-3.5 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => setDialog({ kind: 'booking' })}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#852929] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#6E2020]"
              >
                <PackagePlus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Request Cargo Storage (BOE)</span>
                <span className="sm:hidden">New BOE</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <OfflineSyncBar />
            {computeExpiringAlerts(jobs).length > 0 && (
              <div className="rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1 text-xs text-amber-900">
                <strong>Expiry Alert:</strong>{' '}
                {computeExpiringAlerts(jobs)
                  .map((a) => `BOE ${a.boeNumber} expires ${a.expiryDate} (${a.daysLeft}d left)`)
                  .join(' · ')}
              </div>
            )}
          </div>

          {notice && (
            <div className="flex items-center gap-2 rounded-xl border border-[#191919] bg-white px-4 py-2.5 text-xs font-semibold text-[#191919] shadow-sm">
              <CheckCircle2 className="h-4 w-4 text-[#191919]" />
              <span>{notice}</span>
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-[#852929] bg-[#F4E9E9] px-4 py-2.5 text-xs text-[#852929]">
              {error}
            </div>
          )}

          {/* OVERVIEW TAB (Bento Layout) */}
          {portalTab === 'overview' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#191919]">
                    {greeting}, {firstName}
                  </h1>
                  <p className="mt-0.5 text-sm text-[#5A5A5A]">
                    Customer ID <span className="font-mono font-semibold">{customerCode}</span> ·{' '}
                    {activeCount} active consignment{activeCount === 1 ? '' : 's'} in bonded custody.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPortalTab('consignments')}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#191919] px-5 text-sm font-semibold text-white shadow-md hover:bg-[#333333]"
                >
                  <span>View All Consignments</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {/* Analytics Row: 2/3 Bar Chart + 1/3 Donut */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <section className="rounded-2xl border border-[#E2E2E2] bg-[#F2F2F2]/75 p-5 shadow-[0_8px_28px_rgba(0,0,0,0.06)] backdrop-blur-xl lg:col-span-8">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-[#191919]">My Cargo Volume</h2>
                      <p className="text-xs text-[#5A5A5A]">
                        Declared weight (kg) across the last 6 months
                      </p>
                    </div>
                    <span className="rounded-full border border-white/75 bg-white/55 px-3 py-1 text-xs font-semibold text-[#191919] tabular-nums backdrop-blur-md">
                      {jobs.length} Total
                    </span>
                  </div>
                  <div className="mt-6 grid h-48 grid-cols-6 items-end gap-3 px-1">
                    {monthlySeries.buckets.map((bucket) => {
                      const heightPct =
                        bucket.weightKg > 0
                          ? Math.max(12, Math.round((bucket.weightKg / monthlySeries.maxWeight) * 100))
                          : 4;
                      return (
                        <div
                          key={bucket.key}
                          className="group flex h-full flex-col items-center justify-end gap-2"
                        >
                          <div className="text-[11px] font-semibold text-[#5A5A5A] tabular-nums">
                            {bucket.weightKg > 0 ? formatKg(bucket.weightKg) : '—'}
                          </div>
                          <div className="flex w-full flex-1 items-end">
                            <div
                              style={{ height: `${heightPct}%` }}
                              className={`w-full rounded-t-lg transition-all ${
                                bucket.weightKg > 0
                                  ? 'bg-gradient-to-t from-[#191919] to-[#852929] shadow-[0_4px_12px_rgba(133,41,41,0.22)]'
                                  : 'bg-[#DCDCDC]'
                              }`}
                            />
                          </div>
                          <div className="text-xs font-medium text-[#5A5A5A]">{bucket.label}</div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="rounded-2xl border border-[#E2E2E2] bg-[#F2F2F2]/75 p-5 shadow-[0_8px_28px_rgba(0,0,0,0.06)] backdrop-blur-xl lg:col-span-4">
                  <h2 className="text-sm font-bold text-[#191919]">Status Breakdown</h2>
                  <p className="text-xs text-[#5A5A5A]">Live consignment summary</p>
                  <div className="mt-4 flex items-center justify-center">
                    <div className="relative h-36 w-36">
                      <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                        <circle
                          cx="70"
                          cy="70"
                          r="58"
                          fill="none"
                          stroke="rgba(255,255,255,0.5)"
                          strokeWidth="16"
                        />
                        {donutSegments.map((seg) =>
                          seg.value > 0 ? (
                            <circle
                              key={seg.id}
                              cx="70"
                              cy="70"
                              r="58"
                              fill="none"
                              stroke={seg.color}
                              strokeWidth="16"
                              strokeDasharray={seg.dashArray}
                              strokeDashoffset={seg.dashOffset}
                            />
                          ) : null
                        )}
                      </svg>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-2xl font-bold text-[#191919] tabular-nums">
                          {jobs.length}
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#5A5A5A]">
                          Jobs
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                    {donutSegments.map((seg) => (
                      <div key={seg.id} className="flex items-center justify-between px-1 py-0.5">
                        <span className="flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: seg.color }}
                          />
                          <span className="text-[#5A5A5A]">{seg.label}</span>
                        </span>
                        <span className="font-bold text-[#191919] tabular-nums">{seg.value}</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* KPI Strip (Exact Same 4 KPIs) */}
              <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                <div className="rounded-2xl border border-[#E2E2E2] bg-[#F2F2F2]/75 p-4 shadow-[0_6px_24px_rgba(0,0,0,0.05)] backdrop-blur-xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#5A5A5A]">Total Consignments</span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/85">
                      <Box className="h-4 w-4 text-[#191919]" />
                    </span>
                  </div>
                  <div className="mt-3 text-3xl font-bold text-[#191919] tabular-nums">{jobs.length}</div>
                </div>
                <div className="rounded-2xl border border-[#E2E2E2] bg-[#F2F2F2]/75 p-4 shadow-[0_6px_24px_rgba(0,0,0,0.05)] backdrop-blur-xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#5A5A5A]">In Bonded Storage</span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/85">
                      <Boxes className="h-4 w-4 text-[#191919]" />
                    </span>
                  </div>
                  <div className="mt-3 text-3xl font-bold text-[#191919] tabular-nums">{inStorageCount}</div>
                </div>
                <div className="rounded-2xl border border-[#E2E2E2] bg-[#F2F2F2]/75 p-4 shadow-[0_6px_24px_rgba(0,0,0,0.05)] backdrop-blur-xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#5A5A5A]">Customs / Weight Holds</span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F4E9E9]">
                      <AlertTriangle className="h-4 w-4 text-[#852929]" />
                    </span>
                  </div>
                  <div className="mt-3 text-3xl font-bold text-[#852929] tabular-nums">{holdCount}</div>
                </div>
                <div className="rounded-2xl border border-[#E2E2E2] bg-[#F2F2F2]/75 p-4 shadow-[0_6px_24px_rgba(0,0,0,0.05)] backdrop-blur-xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#5A5A5A]">Removed / Closed</span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/85">
                      <CheckCircle2 className="h-4 w-4 text-[#191919]" />
                    </span>
                  </div>
                  <div className="mt-3 text-3xl font-bold text-[#191919] tabular-nums">{closedCount}</div>
                </div>
              </div>

              {/* Recent Consignments Preview */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#191919]">Your Consignments</h2>
                  {jobs.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setPortalTab('consignments')}
                      className="cursor-pointer text-xs font-semibold text-[#852929] hover:underline"
                    >
                      View all ({jobs.length}) →
                    </button>
                  )}
                </div>
                {loading ? (
                  <div className="rounded-2xl border border-[#E5E5E5] bg-white p-10 text-center text-sm text-[#5A5A5A] shadow-sm">
                    Loading your consignments…
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="rounded-2xl border border-[#E5E5E5] bg-white p-10 text-center shadow-sm">
                    <Box className="mx-auto h-8 w-8 text-[#C1C1C1]" />
                    <div className="mt-2 text-sm font-bold text-[#191919]">No consignments yet</div>
                    <p className="mt-1 text-xs text-[#5A5A5A]">
                      Click &ldquo;Request Cargo Storage (BOE)&rdquo; to submit your first shipment.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filtered.slice(0, 3).map(renderConsignmentCard)}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CONSIGNMENTS TAB (Exact Same Information & Controls) */}
          {portalTab === 'consignments' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#191919]">
                  My Bonded Consignments
                </h1>
                <p className="mt-0.5 text-sm text-[#5A5A5A]">
                  Book inward storage, update arrival ETA, track custody status, and request removals or handling.
                </p>
              </div>

              {loading ? (
                <div className="rounded-2xl border border-[#E5E5E5] bg-white p-10 text-center text-sm text-[#5A5A5A] shadow-sm">
                  Loading your consignments…
                </div>
              ) : filtered.length === 0 ? (
                <div className="rounded-2xl border border-[#E5E5E5] bg-white p-10 text-center shadow-sm">
                  <Box className="mx-auto h-8 w-8 text-[#C1C1C1]" />
                  <div className="mt-2 text-sm font-bold text-[#191919]">No consignments yet</div>
                  <p className="mt-1 text-xs text-[#5A5A5A]">
                    Click &ldquo;Request Cargo Storage (BOE)&rdquo; to submit your first shipment.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filtered.map(renderConsignmentCard)}
                </div>
              )}
            </div>
          )}

          {/* INVENTORY & SERVICES TAB (Exact Same Table & Services) */}
          {portalTab === 'inventory_services' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#E2E2E2] bg-[#F2F2F2]/75 p-5 shadow-[0_8px_28px_rgba(0,0,0,0.06)] backdrop-blur-xl">
                <h2 className="text-sm font-bold text-[#191919]">Customer Bonded Inventory Management</h2>
                <p className="mt-1 text-xs text-[#5A5A5A]">
                  Live stock balance by Master Ref, BOE, Bin Location, and available packages/weight.
                </p>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E5E5] bg-[#FAF9F6] text-[11px] uppercase text-[#5A5A5A]">
                        <th className="px-3 py-2.5">Master Ref</th>
                        <th className="px-3 py-2.5">BOE #</th>
                        <th className="px-3 py-2.5">Cargo</th>
                        <th className="px-3 py-2.5">Bin</th>
                        <th className="px-3 py-2.5">Available Stock</th>
                        <th className="px-3 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {jobs.map((j) => (
                        <tr key={j.id} className="border-b border-[#F0F0F0] hover:bg-[#F8F8F8]">
                          <td className="px-3 py-2.5 font-mono font-bold">{j.jobNumber}</td>
                          <td className="px-3 py-2.5 font-mono">{j.boeNumber}</td>
                          <td className="px-3 py-2.5">{j.cargoDesc}</td>
                          <td className="px-3 py-2.5 font-mono">{j.assignedBin || 'Pending'}</td>
                          <td className="px-3 py-2.5 font-semibold">
                            {j.availablePackageCount ?? j.packages} pkgs · {formatKg(j.availableWeightKg ?? j.declaredWeightKg)}
                          </td>
                          <td className="px-3 py-2.5">
                            <JobStatusBadge status={j.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E2E2E2] bg-[#F2F2F2]/75 p-5 shadow-[0_8px_28px_rgba(0,0,0,0.06)] backdrop-blur-xl">
                <h2 className="text-sm font-bold text-[#191919]">Gorod Logistics Services</h2>
                <div className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
                  {[
                    'Contract Logistics',
                    'Freight Services',
                    'Project Logistics',
                    'Cross Border Ecommerce fulfillment Services',
                    'Customs Bonded Services (Warehousing and Trucking)',
                    'Supply Chain Management',
                  ].map((srv, idx) => (
                    <div key={srv} className="rounded-xl border border-[#E5E5E5] bg-[#FAF9F6] p-3.5">
                      <span className="font-mono text-[10px] font-bold text-[#852929]">0{idx + 1}</span>
                      <div className="mt-0.5 font-bold text-[#191919]">{srv}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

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

