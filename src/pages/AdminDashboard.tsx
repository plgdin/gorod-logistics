import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { CBW_DETAILS, SOP_ROLES, type SOPRole } from '../features/sop/sopData';
import { SEO } from '../components/ui/SEO';
import { StationHeader } from '../components/layout/StationHeader';
import { SelectDropdown, type SelectOption } from '../components/ui/SelectDropdown';
import {
  CopyableRef,
  CustomsStampBadge,
  JobStatusBadge,
  SopStageStepper,
} from '../components/ui/OperationalPrimitives';
import {
  analyzeJobWorkflow,
  getRolePermissions,
  ROLE_WORKSPACE_GUIDE,
  type JobActionKind,
  type RoleAction,
} from '../features/cbw/workflow';
import {
  fetchDashboardJobs,
  fetchStaffProfiles,
  fetchWeighingThresholdKg,
  type DashboardJob,
} from '../lib/jobsApi';
import { checkSupabaseHealth, type DbHealth } from '../lib/supabase';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatKg,
  formatSignedKg,
} from '../lib/format';
import {
  CustomsNoticeDialog,
  GateOutDialog,
  NdcDialog,
  NewJobDialog,
  OutpassDialog,
  OutwardWeighmentDialog,
  RemovalDialog,
  ResolveHoldDialog,
  ReweighDialog,
  WeighmentDialog,
} from '../features/cbw/CBWDialogs';
import { ActivityLogsPanel } from '../features/cbw/ActivityLogsPanel';
import { StaffManagementPanel } from '../features/cbw/StaffManagementPanel';
import { JobWeighingHistory } from '../features/weighing/JobWeighingHistory';
import { WeighingReportsTab } from '../features/weighing/WeighingReportsTab';

type ActiveTab =
  | 'my_queue'
  | 'all_jobs'
  | 'awaiting'
  | 'holds'
  | 'removals'
  | 'outpass'
  | 'activity_logs'
  | 'weighing_reports'
  | 'staff_roles'
  | 'roles';

type StageFilter = 'all' | '1' | '2' | '3' | '4' | '5' | '6';
type SortOption = 'priority' | 'newest' | 'job_asc' | 'variance_desc';

type DialogState =
  | { kind: 'new_job' }
  | { kind: 'weighment'; job: DashboardJob }
  | { kind: 'reweigh'; job: DashboardJob }
  | { kind: 'outward_weigh'; job: DashboardJob }
  | { kind: 'removal'; job: DashboardJob }
  | { kind: 'ndc'; job: DashboardJob }
  | { kind: 'outpass'; job: DashboardJob }
  | { kind: 'gate_out'; job: DashboardJob }
  | { kind: 'customs_notice'; job: DashboardJob }
  | { kind: 'resolve_hold'; job: DashboardJob };

const STAGE_FILTER_OPTIONS: Array<SelectOption<StageFilter>> = [
  { value: 'all', label: 'All SOP Stages', description: 'Show consignments across full lifecycle' },
  { value: '2', label: '02 · Awaiting Weighbridge', badge: '4.1.8', description: 'Gate arrival & 9-point scale check' },
  { value: '3', label: '03 · Statutory Hold', badge: '±5 kg', description: 'Discrepancy frozen for Customs' },
  { value: '4', label: '04 · In Bonded Custody', badge: '4.1.10', description: 'Weighed & stored, ready for removal' },
  { value: '5', label: '05 · Removal & Accounts NDC', badge: '4.2.6', description: 'Ex-bond filed, pending delivery/NDC' },
  { value: '6', label: '06 · Outpass & Gate Out', badge: '4.2.9', description: 'NDC cleared, outpass or gate exited' },
];

const SORT_OPTIONS: Array<SelectOption<SortOption>> = [
  { value: 'priority', label: 'Action Priority', description: 'My queue & holds surfaced first' },
  { value: 'newest', label: 'Newest Registered', description: 'Most recent inward BOE order' },
  { value: 'job_asc', label: 'Job Reference (A–Z)', description: 'Alphabetical by GL-JOB ID' },
  { value: 'variance_desc', label: 'Highest Weight Delta', description: 'Largest absolute kg variance first' },
];

export const AdminDashboard: React.FC = () => {
  const { currentUser, currentRole, authMode, session, isSupabaseConfigured } = useAuth();

  const isLive = authMode === 'supabase' && Boolean(session) && isSupabaseConfigured;

  const [jobs, setJobs] = useState<DashboardJob[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<ActiveTab>('my_queue');
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('priority');
  const [showLifecycleBar, setShowLifecycleBar] = useState(true);

  const [loadingJobs, setLoadingJobs] = useState<boolean>(isLive);
  const [dbHealth, setDbHealth] = useState<DbHealth | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedJob, setSelectedJob] = useState<DashboardJob | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [thresholdKg, setThresholdKg] = useState<number>(CBW_DETAILS.weightThresholdKg);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [pendingStaffCount, setPendingStaffCount] = useState(0);

  const loadLiveJobs = useCallback(async () => {
    if (!isLive) {
      setJobs([]);
      setLoadingJobs(false);
      return;
    }

    setLoadingJobs(true);
    setSyncError(null);
    try {
      const [rows, health, configuredThreshold, staffRows] = await Promise.all([
        fetchDashboardJobs(),
        checkSupabaseHealth(),
        fetchWeighingThresholdKg(),
        currentRole === 'warehouse_keeper'
          ? fetchStaffProfiles().catch(() => [])
          : Promise.resolve([]),
      ]);
      setJobs(rows);
      setDbHealth(health);
      setThresholdKg(configuredThreshold);
      setPendingStaffCount(staffRows.filter((s) => !s.isActive).length);
      setHistoryRefreshKey((k) => k + 1);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Could not sync with Supabase.');
    } finally {
      setLoadingJobs(false);
    }
  }, [currentRole, isLive]);

  useEffect(() => {
    void loadLiveJobs();
  }, [loadLiveJobs]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!selectedJob) return;
    const fresh = jobs.find((job) => job.id === selectedJob.id);
    if (fresh) setSelectedJob(fresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs]);

  useEffect(() => {
    if (!selectedJob) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedJob(null);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedJob]);

  const handleSaved = useCallback(
    async (message: string) => {
      setDialog(null);
      setNotice(message);
      await loadLiveJobs();
    },
    [loadLiveJobs]
  );

  const perms = useMemo(() => getRolePermissions(currentRole), [currentRole]);

  const roleMeta: SOPRole | undefined =
    SOP_ROLES.find((role) => role.id === currentRole) ||
    SOP_ROLES.find((role) => role.id === 'warehouse_keeper');

  const roleGuide =
    (currentRole && ROLE_WORKSPACE_GUIDE[currentRole]) ||
    ROLE_WORKSPACE_GUIDE.warehouse_keeper;

  const openActionDialog = useCallback((kind: JobActionKind, job: DashboardJob) => {
    setDialog({ kind, job });
  }, []);

  const enrichedJobs = useMemo(
    () =>
      jobs.map((job) => ({
        job,
        workflow: analyzeJobWorkflow(job, currentRole),
      })),
    [jobs, currentRole]
  );

  const counts = useMemo(() => {
    const myQueue = enrichedJobs.filter((item) => item.workflow.needsMyAction).length;
    const awaiting = jobs.filter((job) => job.actualWeightKg == null).length;
    const holds = jobs.filter(
      (job) => job.escalationTriggered && !job.escalationResolved
    ).length;
    const removals = jobs.filter(
      (job) =>
        job.actualWeightKg != null &&
        !(job.escalationTriggered && !job.escalationResolved) &&
        !job.ndcNumber &&
        !job.outpassNumber
    ).length;
    const outpass = jobs.filter(
      (job) => Boolean(job.ndcNumber) || Boolean(job.outpassNumber)
    ).length;
    return { myQueue, awaiting, holds, removals, outpass };
  }, [enrichedJobs, jobs]);

  const activeEscalationJob = useMemo(
    () => jobs.find((job) => job.escalationTriggered && !job.escalationResolved) || null,
    [jobs]
  );

  const activeStageForMap = useMemo(() => {
    if (stageFilter !== 'all') return Number(stageFilter);
    if (activeTab === 'awaiting') return 2;
    if (activeTab === 'holds') return 3;
    if (activeTab === 'removals') return 5;
    if (activeTab === 'outpass') return 6;
    return 1;
  }, [activeTab, stageFilter]);

  const filteredJobs = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    const list = enrichedJobs.filter(({ job, workflow }) => {
      if (query) {
        const matches =
          job.jobNumber.toLowerCase().includes(query) ||
          job.boeNumber.toLowerCase().includes(query) ||
          job.customerName.toLowerCase().includes(query) ||
          job.cargoDesc.toLowerCase().includes(query) ||
          (job.assignedBin || '').toLowerCase().includes(query) ||
          (job.removalNumber || '').toLowerCase().includes(query) ||
          (job.outpassNumber || '').toLowerCase().includes(query);
        if (!matches) return false;
      }

      if (stageFilter !== 'all' && String(workflow.stage) !== stageFilter) {
        return false;
      }

      if (activeTab === 'my_queue') return workflow.needsMyAction;
      if (activeTab === 'awaiting') return job.actualWeightKg == null;
      if (activeTab === 'holds') return job.escalationTriggered && !job.escalationResolved;
      if (activeTab === 'removals') {
        return (
          job.actualWeightKg != null &&
          !(job.escalationTriggered && !job.escalationResolved) &&
          !job.ndcNumber &&
          !job.outpassNumber
        );
      }
      if (activeTab === 'outpass') {
        return Boolean(job.ndcNumber) || Boolean(job.outpassNumber);
      }
      return true;
    });

    if (sortBy === 'newest') return list;
    return [...list].sort((a, b) => {
      if (sortBy === 'job_asc') {
        return a.job.jobNumber.localeCompare(b.job.jobNumber);
      }
      if (sortBy === 'variance_desc') {
        const va = Math.abs(a.job.weightVarianceKg ?? -1);
        const vb = Math.abs(b.job.weightVarianceKg ?? -1);
        return vb - va;
      }
      // priority: hold first, then needsMyAction, then incomplete before closed
      if (a.workflow.isHold !== b.workflow.isHold) return a.workflow.isHold ? -1 : 1;
      if (a.workflow.needsMyAction !== b.workflow.needsMyAction) {
        return a.workflow.needsMyAction ? -1 : 1;
      }
      if (a.workflow.isCompleted !== b.workflow.isCompleted) {
        return a.workflow.isCompleted ? 1 : -1;
      }
      return 0;
    });
  }, [activeTab, enrichedJobs, searchTerm, sortBy, stageFilter]);

  const selectedWorkflow = useMemo(
    () => (selectedJob ? analyzeJobWorkflow(selectedJob, currentRole) : null),
    [selectedJob, currentRole]
  );

  const canViewActivityLogs =
    currentRole === 'warehouse_keeper' || currentRole === 'admin_compliance';
  const canViewWeighingAudit =
    currentRole === 'warehouse_keeper' ||
    currentRole === 'admin_compliance' ||
    currentRole === 'warehouse_manager' ||
    currentRole === 'customs_bond_officer';
  const canManageStaffRoles = currentRole === 'warehouse_keeper';

  const tabs: Array<{
    id: ActiveTab;
    label: string;
    count?: number;
    holdBadge?: boolean;
  }> = [
    { id: 'my_queue', label: 'My Action Queue', count: counts.myQueue },
    { id: 'all_jobs', label: 'All Consignments', count: jobs.length },
    { id: 'awaiting', label: 'Awaiting Weighment', count: counts.awaiting },
    { id: 'holds', label: 'Weight Holds', count: counts.holds, holdBadge: counts.holds > 0 },
    { id: 'removals', label: 'Removal & NDC', count: counts.removals },
    { id: 'outpass', label: 'Outpass & Gate', count: counts.outpass },
    ...(canViewActivityLogs ? [{ id: 'activity_logs' as const, label: 'Activity Logs' }] : []),
    ...(canViewWeighingAudit ? [{ id: 'weighing_reports' as const, label: 'Weighing Audit' }] : []),
    ...(canManageStaffRoles
      ? [
          {
            id: 'staff_roles' as const,
            label: 'Staff & Roles',
            count: pendingStaffCount > 0 ? pendingStaffCount : undefined,
          },
        ]
      : []),
    { id: 'roles', label: 'Role Matrix (SOP 3)' },
  ];

  const resolvedActiveTab: ActiveTab = tabs.some((t) => t.id === activeTab)
    ? activeTab
    : 'my_queue';

  const handleLifecycleStageClick = (step: number) => {
    if (activeTab === 'weighing_reports' || activeTab === 'roles') {
      setActiveTab('all_jobs');
    }
    if (step === 1) {
      setStageFilter('all');
      setActiveTab('all_jobs');
      return;
    }
    const next = String(step) as StageFilter;
    setStageFilter((prev) => (prev === next ? 'all' : next));
    if (activeTab === 'my_queue') {
      setActiveTab('all_jobs');
    }
  };

  const renderActionButton = (action: RoleAction, job: DashboardJob) => {
    const isUrgent =
      action.kind === 'customs_notice' ||
      action.kind === 'outpass' ||
      action.kind === 'resolve_hold';

    const classes = action.primary
      ? isUrgent
        ? 'bg-[#852929] text-white hover:bg-[#6E2020]'
        : 'bg-[#191919] text-white hover:bg-[#333333]'
      : 'border border-[#D8D8D8] bg-white text-[#191919] hover:bg-[#F2F2F2]';

    return (
      <button
        key={action.kind + action.label}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          openActionDialog(action.kind, job);
        }}
        className={`inline-flex h-8 cursor-pointer items-center whitespace-nowrap rounded-[4px] px-3 text-xs font-bold tracking-wide transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#191919] focus-visible:ring-offset-1 ${classes}`}
      >
        {action.label}
      </button>
    );
  };

  const hasActiveFilters = Boolean(searchTerm.trim()) || stageFilter !== 'all';

  return (
    <div className="desk-surface min-h-screen bg-[#F2F2F2] font-sans text-[#191919]">
      <SEO
        title="Consignment Operations Desk | Gorod Logistics CBW TRV1U001"
        description="Statutory Customs Bonded Warehouse operations desk and compliance ledger under the Indian Customs Act 1962."
      />

      <StationHeader dbHealth={dbHealth} />

      {/* Station Authority Sub-Header */}
      <div className="border-b border-[#D8D8D8] bg-white">
        <div className="mx-auto flex max-w-[1600px] flex-col justify-between gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-[-0.02em] text-[#191919] sm:text-2xl">
                Consignment Operations Desk
              </h1>
              <CustomsStampBadge
                variant="compliant"
                label={roleMeta?.title || 'Unassigned'}
              />
            </div>
            <p className="mt-1 text-xs text-[#5A5A5A]">
              {roleGuide.sopScope} &middot; Indian Customs Act 1962 (Sec 57 &middot; 58) &middot;
              Tolerance{' '}
              <span className="font-mono font-semibold text-[#191919]">
                ±{thresholdKg} kg
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadLiveJobs()}
              disabled={loadingJobs}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[4px] border border-[#D8D8D8] bg-white px-4 text-xs font-bold uppercase tracking-[0.14em] text-[#191919] transition-colors hover:bg-[#F2F2F2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#191919] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingJobs ? 'animate-spin' : ''}`} />
              <span>Sync Ledger</span>
            </button>

            <Link
              to="/sop"
              className="inline-flex h-10 items-center gap-2 rounded-[4px] border border-[#D8D8D8] bg-white px-4 text-xs font-bold uppercase tracking-[0.14em] text-[#191919] transition-colors hover:bg-[#F2F2F2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#191919]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>SOP Manual</span>
            </Link>

            {perms.canRegister && (
              <button
                type="button"
                onClick={() => setDialog({ kind: 'new_job' })}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[4px] bg-[#852929] px-5 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#6E2020] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#191919] focus-visible:ring-offset-2"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>Register Inward BOE</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-[1600px] space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        {!isSupabaseConfigured && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-4 py-3 text-xs text-[#852929]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Authentication and database are not configured.</strong> Set{' '}
              <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in the environment before
              recording consignments.
            </div>
          </div>
        )}

        {syncError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-4 py-2.5 text-xs text-[#852929]"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="font-medium">{syncError}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadLiveJobs()}
              className="rounded-[4px] border border-[#852929] bg-white px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#852929] hover:bg-[#852929] hover:text-white"
            >
              Retry
            </button>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-[4px] border border-[#191919] bg-white px-4 py-2.5 text-xs text-[#191919]"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#191919]" />
              <span className="font-medium">{notice}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="rounded-[2px] p-1 text-[#5A5A5A] hover:bg-[#F2F2F2] hover:text-[#191919]"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Statutory Hold Banner (DESIGN.md Signature Component) */}
        {counts.holds > 0 && activeEscalationJob && (
          <div className="flex flex-col justify-between gap-3 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-4 py-3 md:flex-row md:items-center">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#852929]" />
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#852929]">
                  <span>
                    {counts.holds} STATUTORY HOLD{counts.holds === 1 ? '' : 'S'} ACTIVE
                  </span>
                  <span className="font-mono">
                    &middot; {activeEscalationJob.jobNumber} &middot;{' '}
                    {formatSignedKg(activeEscalationJob.weightVarianceKg)}
                  </span>
                  <span className="rounded-[2px] border border-[#852929] bg-white px-1.5 py-0.5 font-mono text-[10px] uppercase">
                    SOP 4.1.8
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#6E2020]">
                  Scale variance exceeds ±{thresholdKg} kg tolerance. Cargo custody is frozen
                  until Customs notice is logged and the Customs Bond Officer records disposition.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedJob(activeEscalationJob)}
                className="h-8 cursor-pointer rounded-[4px] border border-[#852929] bg-white px-3 text-xs font-bold text-[#852929] transition-colors hover:bg-[#852929] hover:text-white"
              >
                Inspect Hold
              </button>
              {perms.canNotify && !activeEscalationJob.escalationNotifiedAt && (
                <button
                  type="button"
                  onClick={() =>
                    setDialog({ kind: 'customs_notice', job: activeEscalationJob })
                  }
                  className="h-8 cursor-pointer rounded-[4px] bg-[#852929] px-3 text-xs font-bold text-white transition-colors hover:bg-[#6E2020]"
                >
                  Log Customs Notice
                </button>
              )}
              {perms.canResolve && (
                <button
                  type="button"
                  onClick={() =>
                    setDialog({ kind: 'resolve_hold', job: activeEscalationJob })
                  }
                  className="h-8 cursor-pointer rounded-[4px] bg-[#191919] px-3 text-xs font-bold text-white transition-colors hover:bg-[#333333]"
                >
                  Resolve Hold
                </button>
              )}
            </div>
          </div>
        )}

        {/* Horizontal Metrics Ribbon (DESIGN.md: 1px dividers, no floating stat cards) */}
        <section
          aria-label="Operational ledger summary"
          className="overflow-hidden rounded-[6px] border border-[#D8D8D8] bg-white"
        >
          <div className="grid grid-cols-2 divide-y divide-[#D8D8D8] sm:grid-cols-5 sm:divide-x sm:divide-y-0">
            {[
              {
                tab: 'my_queue' as ActiveTab,
                label: 'My Action Queue',
                value: counts.myQueue,
                sub: 'Waiting on your post',
                alert: false,
              },
              {
                tab: 'awaiting' as ActiveTab,
                label: 'Awaiting Weighbridge',
                value: counts.awaiting,
                sub: 'SOP 4.1.7–4.1.8',
                alert: false,
              },
              {
                tab: 'holds' as ActiveTab,
                label: 'Statutory Holds',
                value: counts.holds,
                sub: `Delta > ±${thresholdKg} kg`,
                alert: counts.holds > 0,
              },
              {
                tab: 'removals' as ActiveTab,
                label: 'Removal / Pending NDC',
                value: counts.removals,
                sub: 'SOP 4.2.1–4.2.6',
                alert: false,
              },
              {
                tab: 'outpass' as ActiveTab,
                label: 'Outpass / Gate Cleared',
                value: counts.outpass,
                sub: 'SOP 4.2.8–4.2.9',
                alert: false,
              },
            ].map((metric) => {
              const selected = activeTab === metric.tab;
              return (
                <button
                  key={metric.tab}
                  type="button"
                  onClick={() => {
                    setActiveTab(metric.tab);
                    setStageFilter('all');
                  }}
                  className={`flex cursor-pointer flex-col justify-between px-4 py-3 text-left transition-colors ${
                    selected ? 'bg-[#F2F2F2]' : 'bg-white hover:bg-[#F2F2F2]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-[0.14em] ${
                        metric.alert ? 'text-[#852929]' : 'text-[#5A5A5A]'
                      }`}
                    >
                      {metric.label}
                    </span>
                    {selected && <span className="h-1.5 w-1.5 rounded-full bg-[#852929]" />}
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span
                      className={`font-mono text-2xl font-bold tabular-nums ${
                        metric.alert ? 'text-[#852929]' : 'text-[#191919]'
                      }`}
                    >
                      {metric.value}
                    </span>
                    <span className="text-[10px] text-[#5A5A5A]">{metric.sub}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Interactive 6-Stage SOP Workflow Map */}
        <section
          aria-label="SOP workflow stages"
          className="rounded-[6px] border border-[#D8D8D8] bg-white px-4 py-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#191919]">
                SOP GL-BWH-SOP-01 Consignment Lifecycle
              </h2>
              {stageFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setStageFilter('all')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-[2px] border border-[#852929] bg-[#F4E9E9] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#852929] hover:bg-[#852929] hover:text-white"
                >
                  <span>Stage 0{stageFilter} Filtered</span>
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowLifecycleBar((prev) => !prev)}
              className="cursor-pointer text-xs font-semibold text-[#5A5A5A] underline decoration-[#C1C1C1] underline-offset-4 hover:text-[#191919]"
            >
              {showLifecycleBar ? 'Hide workflow map' : 'Show workflow map'}
            </button>
          </div>

          {showLifecycleBar && (
            <div className="mt-3">
              <SopStageStepper
                currentStage={activeStageForMap}
                hasHold={counts.holds > 0}
                onSelectStage={handleLifecycleStageClick}
              />
            </div>
          )}
        </section>

        {/* Master Operational Workbench */}
        <section className="overflow-hidden rounded-[6px] border border-[#D8D8D8] bg-white">
          {/* Tab Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8D8D8] bg-[#F2F2F2]/70 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1" role="tablist">
              {tabs.map((tab) => {
                const isSelected = resolvedActiveTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[4px] px-3 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#191919] ${
                      isSelected
                        ? 'bg-[#191919] text-white'
                        : 'bg-transparent text-[#5A5A5A] hover:bg-[#D8D8D8]/50 hover:text-[#191919]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== undefined && (
                      <span
                        className={`rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                          tab.holdBadge
                            ? 'bg-[#852929] text-white'
                            : isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-[#D8D8D8]/70 text-[#191919]'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Role Queue Guidance Strip */}
          {resolvedActiveTab === 'my_queue' && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8D8D8] bg-[#F2F2F2]/40 px-4 py-2.5 text-xs">
              <div>
                <span className="font-bold text-[#191919]">{roleGuide.queueHeadline}: </span>
                <span className="text-[#5A5A5A]">{roleGuide.queueSubtitle}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('all_jobs')}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[#191919] underline decoration-[#C1C1C1] underline-offset-4 hover:text-[#852929]"
              >
                <span>Open full ledger ({jobs.length})</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          )}

          {/* Search & Modern Dropdown Filter Toolbar */}
          {resolvedActiveTab !== 'roles' &&
            resolvedActiveTab !== 'weighing_reports' &&
            resolvedActiveTab !== 'activity_logs' &&
            resolvedActiveTab !== 'staff_roles' && (
            <div className="flex flex-col gap-2.5 border-b border-[#D8D8D8] bg-white px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 lg:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5A5A5A]" />
                <input
                  type="text"
                  placeholder="Search job #, BOE, consignee, bay, outpass…"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  className="h-9 w-full rounded-[4px] border border-[#C1C1C1] bg-white pl-9 pr-8 text-xs text-[#191919] placeholder:text-[#5A5A5A] focus:border-[#191919] focus:outline-none focus:ring-2 focus:ring-[#191919] focus:ring-offset-1"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[2px] p-1 text-[#5A5A5A] hover:bg-[#F2F2F2] hover:text-[#191919]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="w-56">
                  <SelectDropdown<StageFilter>
                    size="sm"
                    ariaLabel="Filter by SOP stage"
                    value={stageFilter}
                    options={STAGE_FILTER_OPTIONS}
                    onChange={(next) => {
                      setStageFilter(next);
                      if (next !== 'all' && activeTab === 'my_queue') {
                        setActiveTab('all_jobs');
                      }
                    }}
                  />
                </div>

                <div className="w-48">
                  <SelectDropdown<SortOption>
                    size="sm"
                    ariaLabel="Sort consignments"
                    value={sortBy}
                    options={SORT_OPTIONS}
                    onChange={setSortBy}
                  />
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setStageFilter('all');
                    }}
                    className="h-9 cursor-pointer rounded-[4px] border border-[#D8D8D8] bg-white px-3 text-xs font-semibold text-[#5A5A5A] hover:bg-[#F2F2F2] hover:text-[#191919]"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Consignment Table */}
          {resolvedActiveTab !== 'roles' &&
            resolvedActiveTab !== 'weighing_reports' &&
            resolvedActiveTab !== 'activity_logs' &&
            resolvedActiveTab !== 'staff_roles' && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D8D8D8] bg-[#F2F2F2] text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5A5A]">
                    <th className="px-4 py-2.5">Job / Bond</th>
                    <th className="px-4 py-2.5">BOE &amp; Consignee</th>
                    <th className="hidden px-4 py-2.5 xl:table-cell">Cargo &amp; Bay</th>
                    <th className="px-4 py-2.5">Weighbridge Delta</th>
                    <th className="px-4 py-2.5">SOP Stage &amp; Next Step</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#D8D8D8]">
                  {loadingJobs && (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-xs text-[#5A5A5A]">
                        <div className="inline-flex items-center gap-2 font-mono">
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          <span>SYNCING BONDED LEDGER…</span>
                        </div>
                      </td>
                    </tr>
                  )}

                  {!loadingJobs && jobs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center">
                        <div className="mx-auto max-w-md space-y-2">
                          <div className="text-sm font-bold text-[#191919]">
                            No consignments registered in TRV1U001
                          </div>
                          <p className="text-xs text-[#5A5A5A]">
                            Every Into-Bond Bill of Entry maps 1:1 to a unique Job Reference under
                            SOP 4.1.1.
                          </p>
                          {perms.canRegister && (
                            <button
                              type="button"
                              onClick={() => setDialog({ kind: 'new_job' })}
                              className="mt-2 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#852929] px-4 text-[10px] font-bold uppercase tracking-[0.16em] text-white hover:bg-[#6E2020]"
                            >
                              <PlusCircle className="h-3.5 w-3.5" />
                              <span>Register First Inward BOE</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}

                  {!loadingJobs && jobs.length > 0 && filteredJobs.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center">
                        <div className="mx-auto max-w-md space-y-2">
                          <div className="text-sm font-bold text-[#191919]">
                            {activeTab === 'my_queue' && !hasActiveFilters
                              ? roleGuide.emptyQueueHint
                              : 'No consignments match current filters'}
                          </div>
                          <p className="text-xs text-[#5A5A5A]">
                            {activeTab === 'my_queue' && !hasActiveFilters
                              ? 'Switch to All Consignments to inspect cargo owned by other warehouse posts.'
                              : 'Clear search terms or switch the SOP stage filter.'}
                          </p>
                          <div className="flex items-center justify-center gap-2 pt-1">
                            {hasActiveFilters && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSearchTerm('');
                                  setStageFilter('all');
                                }}
                                className="h-8 cursor-pointer rounded-[4px] border border-[#D8D8D8] bg-white px-3 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
                              >
                                Reset filters
                              </button>
                            )}
                            {activeTab === 'my_queue' && (
                              <button
                                type="button"
                                onClick={() => setActiveTab('all_jobs')}
                                className="h-8 cursor-pointer rounded-[4px] bg-[#191919] px-3 text-xs font-semibold text-white hover:bg-[#333333]"
                              >
                                View All Consignments ({jobs.length})
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}

                  {filteredJobs.map(({ job, workflow }) => {
                    const isSelected = selectedJob?.id === job.id;
                    const deltaBreach =
                      job.weightVarianceKg !== undefined &&
                      Math.abs(job.weightVarianceKg) > thresholdKg;
                    const primaryActions = workflow.availableActions.filter((a) => a.primary);

                    return (
                      <tr
                        key={job.id}
                        tabIndex={0}
                        onClick={() => setSelectedJob(job)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            setSelectedJob(job);
                          }
                        }}
                        className={`group cursor-pointer transition-colors focus:outline-none ${
                          isSelected
                            ? 'border-l-[3px] border-l-[#852929] bg-[#F4E9E9]/35'
                            : 'bg-white hover:bg-[#F2F2F2]/75 focus:bg-[#F2F2F2]'
                        }`}
                      >
                        <td className="px-4 py-3 align-top">
                          <div className="flex items-center gap-1 font-semibold text-[#191919]">
                            <CopyableRef
                              value={job.jobNumber}
                              className="text-xs font-bold text-[#191919]"
                            />
                            <ChevronRight className="h-3.5 w-3.5 text-[#5A5A5A] opacity-0 transition-opacity group-hover:opacity-100" />
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[#5A5A5A]">
                            Bond {job.bondNumber} &middot; {CBW_DETAILS.warehouseCode}
                          </div>
                        </td>

                        <td className="px-4 py-3 align-top">
                          <CopyableRef
                            value={job.boeNumber}
                            className="text-xs font-semibold text-[#191919]"
                          />
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#5A5A5A]">
                            <span className="max-w-[170px] truncate font-medium text-[#191919]">
                              {job.customerName}
                            </span>
                            <span>&middot;</span>
                            <span className="font-mono text-[10px] tabular-nums">
                              {formatDate(job.boeDate)}
                            </span>
                          </div>
                        </td>

                        <td className="hidden px-4 py-3 align-top xl:table-cell">
                          <div
                            className="max-w-[210px] truncate font-medium text-[#191919]"
                            title={job.cargoDesc}
                          >
                            {job.cargoDesc}
                          </div>
                          <div className="mt-0.5 text-xs text-[#5A5A5A]">
                            <span className="font-mono tabular-nums">{job.packages}</span> pkgs
                            &middot; Bay:{' '}
                            <span className="font-mono font-semibold text-[#191919]">
                              {job.assignedBin || 'Pending'}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3 align-top">
                          <div className="font-mono text-xs tabular-nums text-[#5A5A5A]">
                            Decl:{' '}
                            <span className="font-semibold text-[#191919]">
                              {formatKg(job.declaredWeightKg)}
                            </span>
                          </div>
                          {job.actualWeightKg != null ? (
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-xs tabular-nums">
                              <span className="text-[#191919]">
                                Scale: <strong>{formatKg(job.actualWeightKg)}</strong>
                              </span>
                              <span
                                className={`inline-flex items-center rounded-[2px] border px-1.5 py-[1px] text-[10px] font-bold ${
                                  deltaBreach
                                    ? 'border-[#852929] bg-[#F4E9E9] text-[#852929]'
                                    : 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]'
                                }`}
                              >
                                {formatSignedKg(job.weightVarianceKg)}
                                {deltaBreach ? ' BREACH' : ' OK'}
                              </span>
                            </div>
                          ) : (
                            <div className="mt-0.5 inline-flex items-center gap-1 rounded-[2px] border border-[#C1C1C1] bg-[#F2F2F2] px-1.5 py-[1px] text-[10px] font-semibold text-[#5A5A5A]">
                              <Clock className="h-2.5 w-2.5" />
                              <span>Scale pending</span>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top">
                          <div className="flex flex-wrap items-center gap-2">
                            <JobStatusBadge status={job.status} />
                            <SopStageStepper
                              compact
                              currentStage={workflow.stage}
                              hasHold={workflow.isHold}
                            />
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-[#5A5A5A]">
                            <span className="font-mono text-[10px] font-semibold text-[#191919]">
                              {workflow.sopRef}
                            </span>
                            <span>&middot;</span>
                            <span className="max-w-[230px] truncate">
                              {job.outpassNumber
                                ? `Outpass ${job.outpassNumber}`
                                : job.removalNumber
                                  ? `${job.removalNumber} · ${workflow.waitingOnRole}`
                                  : `Next: ${workflow.waitingOnRole}`}
                            </span>
                          </div>
                        </td>

                        <td
                          className="px-4 py-3 text-right align-top"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {primaryActions.map((action) => renderActionButton(action, job))}
                            <button
                              type="button"
                              onClick={() => setSelectedJob(job)}
                              className="h-8 cursor-pointer rounded-[4px] border border-[#D8D8D8] bg-white px-3 text-xs font-semibold text-[#191919] transition-colors hover:bg-[#F2F2F2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#191919]"
                            >
                              Inspect
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Activity Logs Tab (Warehouse Keeper & Admin Compliance) */}
          {resolvedActiveTab === 'activity_logs' && canViewActivityLogs && (
            <ActivityLogsPanel refreshKey={historyRefreshKey} />
          )}

          {/* Weighing Audit Tab */}
          {resolvedActiveTab === 'weighing_reports' && canViewWeighingAudit && (
            <WeighingReportsTab
              jobs={jobs}
              thresholdKg={thresholdKg}
              canConfigureThreshold={perms.canConfigureThreshold}
              onThresholdUpdated={(next) => {
                setThresholdKg(next);
                setNotice(`Weighing discrepancy threshold updated to ±${next} kg.`);
              }}
            />
          )}

          {/* Staff & Roles Management Tab (Warehouse Keeper Only) */}
          {resolvedActiveTab === 'staff_roles' && canManageStaffRoles && (
            <StaffManagementPanel
              currentUserId={currentUser?.id}
              canManageRoles={canManageStaffRoles}
              onUpdated={(message) => {
                void handleSaved(message);
              }}
            />
          )}

          {/* Role Authority Matrix Tab */}
          {resolvedActiveTab === 'roles' && (
            <div className="space-y-4 p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#D8D8D8] pb-3">
                <div>
                  <h2 className="text-base font-bold text-[#191919]">
                    Role Authority &amp; Escalation Matrix (SOP Section 3)
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5A5A5A]">
                    Statutory organogram governing custody, weighbridge tolerance, NDC lock, and
                    Customs escalation.
                  </p>
                </div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                  6 Authorized Posts
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {SOP_ROLES.map((role) => {
                  const isCurrentRole = role.id === currentRole;
                  return (
                    <div
                      key={role.id}
                      className={`flex flex-col justify-between space-y-3 rounded-[6px] border p-4 ${
                        isCurrentRole
                          ? 'border-[#191919] bg-[#F2F2F2]/70'
                          : 'border-[#D8D8D8] bg-white'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-[2px] border border-[#D8D8D8] bg-[#F2F2F2] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#5A5A5A]">
                            SOP Sec 3 {role.isExternal ? '· External' : ''}
                          </span>
                          {isCurrentRole && (
                            <CustomsStampBadge variant="stamp" label="YOUR POST" />
                          )}
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-[#191919]">{role.title}</h3>
                          <div className="text-xs font-medium text-[#5A5A5A]">
                            {role.department}
                          </div>
                        </div>
                        <p className="text-xs leading-relaxed text-[#5A5A5A]">{role.summary}</p>
                        <div className="border-t border-[#D8D8D8] pt-2.5">
                          <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-[#191919]">
                            Mandatory Duties
                          </span>
                          <ul className="space-y-1 text-xs text-[#5A5A5A]">
                            {role.keyResponsibilities.slice(0, 3).map((responsibility, index) => (
                              <li key={index} className="flex items-start gap-2">
                                <span className="mt-1.5 h-1 w-1 shrink-0 bg-[#852929]" />
                                <span className="text-xs leading-snug">{responsibility}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="border-t border-[#D8D8D8] pt-2 font-mono text-xs text-[#5A5A5A]">
                        Escalates to:{' '}
                        <strong className="text-[#191919]">{role.escalationRole}</strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Slide-over Inspection Drawer (preserves table context) */}
      {selectedJob && selectedWorkflow && (
        <div
          className="fixed inset-0 z-40 flex justify-end overflow-hidden bg-[#191919]/55"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedJob(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="inspection-title"
            className="flex h-full w-full max-w-2xl flex-col justify-between border-l border-[#D8D8D8] bg-white text-[#191919] shadow-[0_18px_50px_rgba(25,25,25,0.18)]"
          >
            {/* Drawer Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#D8D8D8] bg-white px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 id="inspection-title" className="text-lg font-bold tracking-tight">
                    <CopyableRef
                      value={selectedJob.jobNumber}
                      className="font-mono text-base font-bold text-[#191919]"
                    />
                  </h2>
                  <JobStatusBadge status={selectedJob.status} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5A5A5A]">
                  <span>Consignment Inspection &amp; Statutory Custody Dossier</span>
                  <span>&middot;</span>
                  <span className="font-mono text-xs text-[#191919]">
                    BOE {selectedJob.boeNumber}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                className="cursor-pointer rounded-[4px] border border-transparent p-1.5 text-[#5A5A5A] transition-colors hover:border-[#D8D8D8] hover:bg-[#F2F2F2] hover:text-[#191919] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#191919]"
                aria-label="Close inspection drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="desk-surface flex-1 space-y-5 overflow-y-auto bg-white p-6 text-xs">
              {/* SOP Stage Progress + Next Step Guidance */}
              <div className="space-y-3 rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]">
                    SOP Lifecycle Progress ({selectedWorkflow.sopRef})
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#191919]">
                    Owner: {selectedWorkflow.waitingOnRole}
                  </span>
                </div>

                <SopStageStepper
                  currentStage={selectedWorkflow.stage}
                  hasHold={selectedWorkflow.isHold}
                />

                <div
                  className={`flex flex-col justify-between gap-3 rounded-[4px] border px-3.5 py-2.5 sm:flex-row sm:items-center ${
                    selectedWorkflow.isHold
                      ? 'border-[#852929] bg-[#F4E9E9] text-[#852929]'
                      : 'border-[#D8D8D8] bg-white text-[#191919]'
                  }`}
                >
                  <div className="text-xs leading-relaxed">
                    <strong className="uppercase tracking-wider text-[10px]">
                      {selectedWorkflow.isHold ? 'Statutory Hold: ' : 'Next Step: '}
                    </strong>
                    <span>{selectedWorkflow.nextStepSummary}</span>
                  </div>
                  {selectedWorkflow.availableActions.some((a) => a.primary) && (
                    <div className="flex shrink-0 flex-wrap gap-1.5">
                      {selectedWorkflow.availableActions
                        .filter((a) => a.primary)
                        .map((action) => renderActionButton(action, selectedJob))}
                    </div>
                  )}
                </div>
              </div>

              {/* Customs Manifest & Custody */}
              <div className="space-y-2">
                <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]">
                  Customs Manifest &amp; Custody (SOP 4.1.1)
                </h3>
                <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/50 p-4">
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                      Importer / Consignee
                    </span>
                    <strong className="mt-0.5 block text-xs text-[#191919]">
                      {selectedJob.customerName}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                      Into-Bond BOE
                    </span>
                    <CopyableRef
                      value={selectedJob.boeNumber}
                      className="mt-0.5 text-xs font-bold text-[#191919]"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                      BOE Filing Date
                    </span>
                    <span className="mt-0.5 block font-mono tabular-nums text-[#191919]">
                      {formatDate(selectedJob.boeDate)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                      Customs Bond
                    </span>
                    <CopyableRef
                      value={selectedJob.bondNumber}
                      className="mt-0.5 text-xs text-[#191919]"
                    />
                  </div>
                  <div className="col-span-2 border-t border-[#D8D8D8] pt-2.5">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                      Cargo Particulars
                    </span>
                    <span className="mt-0.5 block font-medium text-[#191919]">
                      {selectedJob.cargoDesc} ({selectedJob.packages} packages)
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                      Storage Bay Allocation
                    </span>
                    <span className="mt-0.5 block font-mono font-bold text-[#191919]">
                      {selectedJob.assignedBin || 'Pending allocation'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                      Vehicle / Driver
                    </span>
                    <span className="mt-0.5 block font-mono text-[#191919]">
                      {selectedJob.vehicleRegistration || '—'} / {selectedJob.driverName || '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Weighbridge Protocol */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]">
                    Weighbridge Evidence (SOP 4.1.8)
                  </h3>
                  <span className="font-mono text-[10px] text-[#5A5A5A]">
                    Threshold: ±{thresholdKg} kg
                  </span>
                </div>
                <div className="space-y-2 rounded-[6px] border border-[#D8D8D8] bg-white p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[#5A5A5A]">Declared Manifest Gross Weight</span>
                    <strong className="font-mono text-xs tabular-nums text-[#191919]">
                      {formatKg(selectedJob.declaredWeightKg)}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#5A5A5A]">Actual Weighbridge Scale Weight</span>
                    <strong className="font-mono text-xs tabular-nums text-[#191919]">
                      {selectedJob.actualWeightKg != null
                        ? formatKg(selectedJob.actualWeightKg)
                        : 'Pending scale capture'}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#D8D8D8] pt-2 font-semibold">
                    <span>Scale Delta Variance</span>
                    <span
                      className={`rounded-[2px] border px-2 py-0.5 font-mono text-xs tabular-nums ${
                        selectedJob.weightVarianceKg !== undefined &&
                        Math.abs(selectedJob.weightVarianceKg) > thresholdKg
                          ? 'border-[#852929] bg-[#F4E9E9] text-[#852929]'
                          : 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]'
                      }`}
                    >
                      {formatSignedKg(selectedJob.weightVarianceKg)}
                    </span>
                  </div>

                  {selectedJob.escalationTriggered && (
                    <div
                      className={`mt-2 rounded-[4px] border p-3 text-xs leading-relaxed ${
                        selectedJob.escalationResolved
                          ? 'border-[#D8D8D8] bg-[#F2F2F2] text-[#191919]'
                          : 'border-[#852929] bg-[#F4E9E9] text-[#852929]'
                      }`}
                    >
                      <strong>SOP 4.1.8 Variance Protocol:</strong>{' '}
                      {selectedJob.escalationResolved
                        ? 'Hold resolved by Customs Bond Officer disposition. Cargo returned to normal custody.'
                        : selectedJob.escalationNotifiedAt
                          ? `Customs notice logged ${formatDateTime(
                              selectedJob.escalationNotifiedAt
                            )}. Awaiting Customs Bond Officer disposition.`
                          : 'Variance exceeds statutory tolerance. Dispatch & log Customs email notice.'}
                    </div>
                  )}
                </div>
              </div>

              {/* Outward Release Gate */}
              <div className="space-y-2">
                <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]">
                  Outward Release Gate (SOP 4.2.5 – 4.2.9)
                </h3>
                <div className="divide-y divide-[#D8D8D8] rounded-[6px] border border-[#D8D8D8] bg-white">
                  {[
                    {
                      done: selectedJob.actualWeightKg != null,
                      label: '1. Inward Weighbridge Verification (SOP 4.1.8)',
                      value: selectedJob.actualWeightKg != null ? 'Verified' : 'Pending',
                    },
                    {
                      done: Boolean(selectedJob.removalId),
                      label: '2. Ex-Bond Removal Request (SOP 4.2.1–4.2.3)',
                      value: selectedJob.removalNumber || 'Not requested',
                    },
                    {
                      done: Boolean(selectedJob.deliveryZoneVerifiedAt),
                      label: '3. Delivery-Zone Verification Weight (SOP 4.2.5)',
                      value: selectedJob.deliveryZoneVerifiedAt
                        ? `${formatKg(selectedJob.pickedActualWeightKg)} (${selectedJob.pickedPackageCount ?? '—'} pkgs)`
                        : selectedJob.removalId
                          ? 'Pending Ops weigh'
                          : '—',
                    },
                    {
                      done: Boolean(selectedJob.ndcNumber),
                      label: '4. Accounts No-Due Certificate (SOP 4.2.6)',
                      value:
                        selectedJob.ndcNumber ||
                        (selectedJob.removalId ? 'Pending payment' : '—'),
                    },
                    {
                      done: Boolean(selectedJob.outpassNumber),
                      label: '5. Outpass Gatepass Authorization (SOP 4.2.8)',
                      value: selectedJob.outpassNumber || 'Locked until NDC',
                    },
                  ].map((gate) => (
                    <div
                      key={gate.label}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2 text-[#191919]">
                        {gate.done ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#191919]" />
                        ) : (
                          <Clock className="h-4 w-4 shrink-0 text-[#C1C1C1]" />
                        )}
                        <span className={gate.done ? 'font-medium' : 'text-[#5A5A5A]'}>
                          {gate.label}
                        </span>
                      </div>
                      <CopyableRef
                        value={gate.value}
                        className={`text-xs ${
                          gate.done ? 'font-bold text-[#191919]' : 'text-[#5A5A5A]'
                        }`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Removal Record */}
              {selectedJob.removalId && (
                <div className="space-y-2">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]">
                    Removal &amp; Billing Particulars
                  </h3>
                  <div className="grid grid-cols-2 gap-3 rounded-[6px] border border-[#D8D8D8] bg-[#F2F2F2]/50 p-4">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                        Removal Ref
                      </span>
                      <CopyableRef
                        value={selectedJob.removalNumber || '—'}
                        className="mt-0.5 text-xs font-bold text-[#191919]"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                        Clearance Type
                      </span>
                      <span className="mt-0.5 block font-medium capitalize text-[#191919]">
                        {selectedJob.removalType?.replace(/_/g, ' ') || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                        Requested ETD
                      </span>
                      <span className="mt-0.5 block font-mono tabular-nums text-[#191919]">
                        {formatDateTime(selectedJob.requestedEtd)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                        Requested Weight
                      </span>
                      <span className="mt-0.5 block font-mono tabular-nums text-[#191919]">
                        {formatKg(selectedJob.requestedWeightKg)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                        Invoice
                      </span>
                      <span className="mt-0.5 block font-mono text-[#191919]">
                        {selectedJob.invoiceNumber || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                        Invoice Amount
                      </span>
                      <span className="mt-0.5 block font-mono tabular-nums text-[#191919]">
                        {formatCurrency(selectedJob.invoiceAmount)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                        Delivery-Zone Weight
                      </span>
                      <span className="mt-0.5 block font-mono tabular-nums text-[#191919]">
                        {selectedJob.pickedActualWeightKg != null
                          ? `${formatKg(selectedJob.pickedActualWeightKg)} (${selectedJob.pickedPackageCount ?? '—'} pkgs)`
                          : 'Pending delivery weighing'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5A5A5A]">
                        Delivery Delta
                      </span>
                      <span className="mt-0.5 block font-mono tabular-nums text-[#191919]">
                        {selectedJob.deliveryZoneWeightVarianceKg != null
                          ? formatSignedKg(selectedJob.deliveryZoneWeightVarianceKg)
                          : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {canViewActivityLogs && (
                <div className="space-y-2">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]">
                    Staff Activity Log (Who Did What)
                  </h3>
                  <ActivityLogsPanel
                    compact
                    refreshKey={historyRefreshKey}
                    entityIds={[
                      selectedJob.id,
                      ...(selectedJob.receiptId ? [selectedJob.receiptId] : []),
                      ...(selectedJob.removalId ? [selectedJob.removalId] : []),
                    ]}
                  />
                </div>
              )}

              {canViewWeighingAudit && (
                <JobWeighingHistory
                  jobId={selectedJob.id}
                  refreshKey={historyRefreshKey}
                  canReviewException={
                    currentRole === 'warehouse_keeper' ||
                    currentRole === 'admin_compliance' ||
                    currentRole === 'warehouse_manager'
                  }
                  canResolveException={
                    currentRole === 'warehouse_keeper' ||
                    currentRole === 'customs_bond_officer'
                  }
                  onUpdated={(message) => {
                    void handleSaved(message);
                  }}
                />
              )}
            </div>

            {/* Drawer Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D8D8D8] bg-[#F2F2F2] px-6 py-3.5">
              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                className="h-9 cursor-pointer rounded-[4px] border border-[#C1C1C1] bg-white px-4 text-xs font-semibold text-[#191919] transition-colors hover:bg-[#F2F2F2]"
              >
                Close
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {selectedWorkflow.availableActions.map((action) =>
                  renderActionButton(action, selectedJob)
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <NewJobDialog
        open={dialog?.kind === 'new_job'}
        onClose={() => setDialog(null)}
        onSaved={handleSaved}
      />

      {dialog?.kind === 'weighment' && (
        <WeighmentDialog
          open
          job={dialog.job}
          thresholdKg={thresholdKg}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'reweigh' && (
        <ReweighDialog
          open
          job={dialog.job}
          thresholdKg={thresholdKg}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'outward_weigh' && (
        <OutwardWeighmentDialog
          open
          job={dialog.job}
          thresholdKg={thresholdKg}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'removal' && (
        <RemovalDialog
          open
          job={dialog.job}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'ndc' && (
        <NdcDialog
          open
          job={dialog.job}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'outpass' && (
        <OutpassDialog
          open
          job={dialog.job}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'gate_out' && (
        <GateOutDialog
          open
          job={dialog.job}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'customs_notice' && (
        <CustomsNoticeDialog
          open
          job={dialog.job}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'resolve_hold' && (
        <ResolveHoldDialog
          open
          job={dialog.job}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
};
