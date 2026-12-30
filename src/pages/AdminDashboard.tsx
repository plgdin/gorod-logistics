import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  Receipt,
  RefreshCw,
  Scale,
  Search,
  Shield,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { CBW_DETAILS, SOP_ROLES, type SOPRole } from '../features/sop/sopData';
import { SOPDocumentTemplates } from '../features/sop/SOPDocumentTemplates';
import { SEO } from '../components/ui/SEO';
import { SelectDropdown, type SelectOption } from '../components/ui/SelectDropdown';
import { CustomsStampBadge, JobStatusBadge } from '../components/ui/OperationalPrimitives';
import {
  analyzeJobWorkflow,
  getJobPipelineBucket,
  getRolePermissions,
  ROLE_WORKSPACE_GUIDE,
  SOP_PIPELINE_BUCKETS,
  type JobActionKind,
  type SopPipelineBucket,
} from '../features/cbw/workflow';
import {
  fetchDashboardJobs,
  fetchStaffProfiles,
  fetchWeighingThresholdKg,
  type DashboardJob,
} from '../lib/jobsApi';
import { checkSupabaseHealth, type DbHealth } from '../lib/supabase';
import { formatKg, formatSignedKg } from '../lib/format';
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
import { MonthlyReturnsPanel } from '../features/cbw/MonthlyReturnsPanel';
import {
  AssignBinDialog,
  EtaDialog,
  GateInDialog,
  GraDialog,
  HandlingDialog,
  SpaceCertDialog,
} from '../features/cbw/SOPModuleDialogs';
import { StaffManagementPanel } from '../features/cbw/StaffManagementPanel';
import { WeighingReportsTab } from '../features/weighing/WeighingReportsTab';
import { ConsignmentStepPipeline } from '../features/cbw/ConsignmentStepPipeline';
import { AccountsLedgerPanel } from '../features/cbw/AccountsLedgerPanel';
import { SecurityPortalPanel } from '../features/cbw/SecurityPortalPanel';
import { CustomerDeskPanel } from '../features/cbw/CustomerDeskPanel';
import { RevertStepDialog } from '../features/cbw/RevertStepDialog';
import { AdminOverviewPanel } from '../features/cbw/AdminOverviewPanel';
import { OfflineSyncBar } from '../components/ui/OfflineSyncBar';
import { computeExpiringAlerts } from '../lib/v2Api';

type WorkspaceTab =
  | 'overview'
  | 'pipeline'
  | 'customer_desk'
  | 'weighing_reports'
  | 'monthly_returns'
  | 'activity_logs'
  | 'accounts_ledger'
  | 'security_gate'
  | 'staff_roles'
  | 'roles'
  | 'forms_registers';

type QueueScope = 'my_queue' | 'assigned_to_me' | 'all' | SopPipelineBucket;

type DialogState =
  | { kind: 'new_job'; prefillCustomer?: import('../lib/jobsApi').CustomerDirectoryItem }
  | { kind: 'revert_step'; job: DashboardJob }
  | { kind: 'space_cert'; job: DashboardJob }
  | { kind: 'eta'; job: DashboardJob }
  | { kind: 'gate_in'; job: DashboardJob }
  | { kind: 'weighment'; job: DashboardJob }
  | { kind: 'reweigh'; job: DashboardJob }
  | { kind: 'assign_bin'; job: DashboardJob }
  | { kind: 'issue_gra'; job: DashboardJob }
  | { kind: 'handling'; job: DashboardJob }
  | { kind: 'outward_weigh'; job: DashboardJob }
  | { kind: 'removal'; job: DashboardJob }
  | { kind: 'ndc'; job: DashboardJob }
  | { kind: 'outpass'; job: DashboardJob }
  | { kind: 'gate_out'; job: DashboardJob }
  | { kind: 'customs_notice'; job: DashboardJob }
  | { kind: 'resolve_hold'; job: DashboardJob };

export const AdminDashboard: React.FC = () => {
  const { currentUser, currentRole, authMode, session, isSupabaseConfigured, logout } = useAuth();

  const isLive = authMode === 'supabase' && Boolean(session) && isSupabaseConfigured;

  const [jobs, setJobs] = useState<DashboardJob[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [queueScope, setQueueScope] = useState<QueueScope>('my_queue');

  const [loadingJobs, setLoadingJobs] = useState<boolean>(isLive);
  const [dbHealth, setDbHealth] = useState<DbHealth | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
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
        bucket: getJobPipelineBucket(job),
        workflow: analyzeJobWorkflow(job, currentRole),
      })),
    [jobs, currentRole]
  );

  const bucketCounts = useMemo(() => {
    const map: Record<SopPipelineBucket, number> = {
      awaiting_weigh: 0,
      weight_hold: 0,
      in_bond: 0,
      removal_parallel: 0,
      outpass_gate: 0,
      closed: 0,
    };
    let myQueue = 0;
    let assignedToMe = 0;

    for (const item of enrichedJobs) {
      map[item.bucket] += 1;
      if (item.workflow.needsMyAction) myQueue += 1;
      if (currentUser?.id && item.job.assignedTo === currentUser.id) assignedToMe += 1;
    }

    return { ...map, myQueue, assignedToMe, all: enrichedJobs.length };
  }, [enrichedJobs, currentUser?.id]);

  const stageDropdownOptions = useMemo<Array<SelectOption<QueueScope>>>(
    () => [
      { value: 'my_queue', label: `My Queue (${bucketCounts.myQueue})` },
      { value: 'all', label: `All Consignments (${bucketCounts.all})` },
      ...SOP_PIPELINE_BUCKETS.map((step) => ({
        value: step.id as QueueScope,
        label: `${step.stepNum}. ${step.label} (${bucketCounts[step.id]})`,
      })),
    ],
    [bucketCounts]
  );

  const filteredJobs = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    const list = enrichedJobs.filter(({ job, bucket, workflow }) => {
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

      if (queueScope === 'my_queue') return workflow.needsMyAction;
      if (queueScope === 'assigned_to_me') return Boolean(currentUser?.id && job.assignedTo === currentUser.id);
      if (queueScope === 'all') return true;
      return bucket === queueScope;
    });

    return [...list].sort((a, b) => {
      if (a.workflow.isHold !== b.workflow.isHold) return a.workflow.isHold ? -1 : 1;
      if (a.workflow.needsMyAction !== b.workflow.needsMyAction) {
        return a.workflow.needsMyAction ? -1 : 1;
      }
      if (a.workflow.isCompleted !== b.workflow.isCompleted) {
        return a.workflow.isCompleted ? 1 : -1;
      }
      return 0;
    });
  }, [enrichedJobs, queueScope, searchTerm, currentUser?.id]);

  const selectedJob = useMemo(() => {
    if (filteredJobs.length === 0) return null;
    if (selectedJobId) {
      const match = filteredJobs.find((item) => item.job.id === selectedJobId);
      if (match) return match.job;
    }
    return filteredJobs[0].job;
  }, [filteredJobs, selectedJobId]);

  const canViewActivityLogs =
    currentRole === 'warehouse_keeper' || currentRole === 'admin_compliance';
  const canViewWeighingAudit =
    currentRole === 'warehouse_keeper' ||
    currentRole === 'admin_compliance' ||
    currentRole === 'warehouse_manager' ||
    currentRole === 'customs_bond_officer';
  const canManageStaffRoles = currentRole === 'warehouse_keeper';
  const canViewAccountsLedger =
    currentRole === 'accounts_team' ||
    currentRole === 'warehouse_keeper';
  const canViewSecurityGate =
    currentRole === 'security_team' ||
    currentRole === 'warehouse_keeper';

  const tabs: Array<{
    id: WorkspaceTab;
    label: string;
    group: 'main' | 'workspace';
    icon: React.ReactNode;
    count?: number;
  }> = [
    {
      id: 'overview',
      label: 'Overview',
      group: 'main',
      icon: <LayoutDashboard className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'pipeline',
      label: 'Consignments',
      group: 'main',
      icon: <Boxes className="h-4 w-4 shrink-0" />,
      count: jobs.length,
    },
    ...(perms.canActOnBehalf
      ? [
          {
            id: 'customer_desk' as const,
            label: 'Customer Desk',
            group: 'main' as const,
            icon: <UserCheck className="h-4 w-4 shrink-0" />,
          },
        ]
      : []),
    ...(canViewWeighingAudit
      ? [
          {
            id: 'weighing_reports' as const,
            label: 'Weighing Audit',
            group: 'main' as const,
            icon: <Scale className="h-4 w-4 shrink-0" />,
          },
        ]
      : []),
    ...(canViewAccountsLedger
      ? [
          {
            id: 'accounts_ledger' as const,
            label: 'Accounts Ledger',
            group: 'main' as const,
            icon: <Receipt className="h-4 w-4 shrink-0" />,
          },
        ]
      : []),
    ...(canViewSecurityGate
      ? [
          {
            id: 'security_gate' as const,
            label: 'Security Gate',
            group: 'main' as const,
            icon: <Shield className="h-4 w-4 shrink-0" />,
          },
        ]
      : []),
    ...(canViewActivityLogs
      ? [
          {
            id: 'monthly_returns' as const,
            label: 'ICEGATE Returns',
            group: 'workspace' as const,
            icon: <FileSpreadsheet className="h-4 w-4 shrink-0" />,
          },
        ]
      : []),
    ...(canViewActivityLogs
      ? [
          {
            id: 'activity_logs' as const,
            label: 'Activity Logs',
            group: 'workspace' as const,
            icon: <Activity className="h-4 w-4 shrink-0" />,
          },
        ]
      : []),
    ...(canManageStaffRoles
      ? [
          {
            id: 'staff_roles' as const,
            label: 'Staff & Roles',
            group: 'workspace' as const,
            icon: <Users className="h-4 w-4 shrink-0" />,
            count: pendingStaffCount > 0 ? pendingStaffCount : undefined,
          },
        ]
      : []),
    {
      id: 'roles',
      label: 'Roles & Permissions',
      group: 'workspace',
      icon: <ShieldCheck className="h-4 w-4 shrink-0" />,
    },
    ...(canViewActivityLogs
      ? [
          {
            id: 'forms_registers' as const,
            label: 'Forms & Registers',
            group: 'workspace' as const,
            icon: <FileText className="h-4 w-4 shrink-0" />,
          },
        ]
      : []),
  ];

  const mainTabs = tabs.filter((t) => t.group === 'main');
  const workspaceTabs = tabs.filter((t) => t.group === 'workspace');
  const activeTabMeta = tabs.find((t) => t.id === activeTab) ?? tabs[0];

  const resolvedActiveTab: WorkspaceTab = tabs.some((t) => t.id === activeTab)
    ? activeTab
    : 'overview';

  const userInitials = (currentUser?.full_name || 'GL')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const handleNavClick = (tabId: WorkspaceTab) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  const renderSidebarNav = (collapsed: boolean) => (
    <div className="flex h-full flex-col bg-[#191919] text-white">
      {/* Brand */}
      <div
        className={`flex h-16 items-center border-b border-white/10 ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {collapsed ? (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-[#852929] text-white transition-colors hover:bg-[#9E3232]"
            title="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        ) : (
          <>
            <Link to="/" className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#852929] text-xs font-bold tracking-wider text-white">
                GL
              </div>
              <div className="min-w-0 leading-tight">
                <div className="truncate text-sm font-bold text-white">Gorod Logistics</div>
                <div className="truncate text-[10px] font-medium uppercase tracking-wider text-white/50">
                  CBW Operations
                </div>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className="hidden h-7 w-7 cursor-pointer items-center justify-center rounded-md text-white/60 transition-colors hover:bg-white/10 hover:text-white lg:inline-flex"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        <div>
          {!collapsed && (
            <div className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
              Main
            </div>
          )}
          <div className="space-y-1">
            {mainTabs.map((tab) => {
              const isSelected = resolvedActiveTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleNavClick(tab.id)}
                  title={collapsed ? tab.label : undefined}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isSelected
                      ? 'bg-[#852929] text-white shadow-sm'
                      : 'text-white/70 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {tab.icon}
                    {!collapsed && <span className="truncate">{tab.label}</span>}
                  </span>
                  {!collapsed && tab.count !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-white/10 text-white/80'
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

        <div>
          {!collapsed && (
            <div className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
              Workspace
            </div>
          )}
          <div className="space-y-1">
            {workspaceTabs.map((tab) => {
              const isSelected = resolvedActiveTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleNavClick(tab.id)}
                  title={collapsed ? tab.label : undefined}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isSelected
                      ? 'bg-[#852929] text-white shadow-sm'
                      : 'text-white/70 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {tab.icon}
                    {!collapsed && <span className="truncate">{tab.label}</span>}
                  </span>
                  {!collapsed && tab.count !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-white/10 text-white/80'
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
      </nav>

      {/* Sidebar User Footer */}
      <div className="border-t border-white/10 p-3">
        <div
          className={`flex items-center gap-2.5 rounded-xl bg-white/5 p-2 ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#852929] text-xs font-bold text-white">
            {userInitials || 'GL'}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-xs font-semibold text-white">
                {currentUser?.full_name || 'Warehouse Staff'}
              </div>
              <div className="truncate text-[10px] text-white/55">
                {roleMeta?.title || 'Unassigned'}
              </div>
            </div>
          )}
          {!collapsed && (
            <button
              type="button"
              onClick={() => void logout()}
              title="Sign out"
              className="cursor-pointer rounded-md p-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="desk-surface flex min-h-screen bg-[#F2F2F2] font-sans text-[#191919]">
      <SEO
        title="Consignment Operations Desk | Gorod Logistics"
        description="Step-by-step Customs Bonded Warehouse operations desk."
      />

      {/* Desktop Fixed Dark Sidebar */}
      <aside
        className={`hidden shrink-0 transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-screen ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        {renderSidebarNav(sidebarCollapsed)}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-[256px] max-w-[82vw] shadow-xl">
            {renderSidebarNav(false)}
          </aside>
        </div>
      )}

      {/* Right Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Sticky Top Header */}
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

              {/* Global Search Bar */}
              <div className="relative hidden w-full max-w-md sm:block">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A5A5A]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    if (resolvedActiveTab === 'overview' && e.target.value.trim()) {
                      setActiveTab('pipeline');
                    }
                  }}
                  placeholder="Search job #, BOE, consignee…"
                  className="h-10 w-full rounded-full border border-[#E5E5E5] bg-[#F5F5F5] pl-10 pr-4 text-sm text-[#191919] placeholder:text-[#7A7A7A] focus:border-[#852929] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 sm:hidden">
                <span className="truncate text-base font-bold text-[#191919]">
                  {activeTabMeta?.label || 'Operations Desk'}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {dbHealth && (
                <span
                  className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold md:inline-flex ${
                    dbHealth.ok
                      ? 'border-[#D8D8D8] bg-[#F5F5F5] text-[#191919]'
                      : 'border-[#852929]/40 bg-[#F4E9E9] text-[#852929]'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      dbHealth.ok ? 'bg-emerald-600' : 'bg-[#852929]'
                    }`}
                  />
                  {dbHealth.message}
                </span>
              )}

              <button
                type="button"
                onClick={() => void loadLiveJobs()}
                disabled={loadingJobs}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#D8D8D8] bg-white px-3.5 text-xs font-semibold text-[#191919] transition-colors hover:bg-[#F2F2F2] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingJobs ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sync</span>
              </button>

              {perms.canRegister && (
                <button
                  type="button"
                  onClick={() => setDialog({ kind: 'new_job' })}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#852929] px-4 text-xs font-bold text-white transition-colors hover:bg-[#6E2020]"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Register Inward BOE</span>
                  <span className="sm:hidden">New BOE</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1480px] flex-1 space-y-4 px-4 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <OfflineSyncBar />
            {computeExpiringAlerts(jobs).length > 0 && (
              <div className="rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1 text-xs font-medium text-amber-900">
                <strong>Expiry Alert:</strong>{' '}
                {computeExpiringAlerts(jobs)
                  .slice(0, 3)
                  .map((a) => `BOE ${a.boeNumber} (${a.daysLeft}d left)`)
                  .join(' · ')}
              </div>
            )}
          </div>

          {resolvedActiveTab === 'overview' && (
            <AdminOverviewPanel
              userName={currentUser?.full_name || 'Team'}
              roleTitle={roleMeta?.title || 'Operations Desk'}
              currentRole={currentRole}
              jobs={jobs}
              canRegister={perms.canRegister}
              onNewBoe={() => setDialog({ kind: 'new_job' })}
              onOpenQueue={(scope) => {
                setQueueScope(scope);
                setActiveTab('pipeline');
              }}
              onOpenJob={(jobId) => {
                setSelectedJobId(jobId);
                setQueueScope('all');
                setActiveTab('pipeline');
              }}
            />
          )}
        {!isSupabaseConfigured && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-4 py-3 text-sm text-[#852929]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Database not configured.</strong> Set{' '}
              <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.
            </div>
          </div>
        )}

        {syncError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-[4px] border border-[#852929] bg-[#F4E9E9] px-4 py-3 text-sm text-[#852929]"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="font-medium">{syncError}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadLiveJobs()}
              className="rounded-[4px] border border-[#852929] bg-white px-3.5 py-1.5 text-sm font-bold text-[#852929] hover:bg-[#852929] hover:text-white"
            >
              Retry
            </button>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-[4px] border border-[#191919] bg-white px-4 py-3 text-sm text-[#191919]"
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
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* MAIN VIEW: STEP-BY-STEP CONSIGNMENT WORKSPACE */}
        {resolvedActiveTab === 'pipeline' && (
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
            {/* Left Pane: Search, Minimal Filter & Consignment Queue */}
            <section className="overflow-hidden rounded-[6px] border border-[#D8D8D8] bg-white lg:col-span-5">
              <div className="space-y-2.5 border-b border-[#D8D8D8] bg-[#F2F2F2]/40 p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQueueScope('my_queue')}
                    className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-[4px] px-3.5 text-sm font-bold transition-colors ${
                      queueScope === 'my_queue'
                        ? 'bg-[#852929] text-white'
                        : 'border border-[#D8D8D8] bg-white text-[#191919] hover:bg-[#F2F2F2]'
                    }`}
                  >
                    <span>My Queue</span>
                    <span className="tabular-nums">({bucketCounts.myQueue})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setQueueScope('assigned_to_me')}
                    className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-[4px] px-3.5 text-sm font-semibold transition-colors ${
                      queueScope === 'assigned_to_me'
                        ? 'bg-[#191919] text-white'
                        : 'border border-[#D8D8D8] bg-white text-[#191919] hover:bg-[#F2F2F2]'
                    }`}
                  >
                    <span>Assigned</span>
                    <span className="tabular-nums">({bucketCounts.assignedToMe})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setQueueScope('all')}
                    className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-[4px] px-3.5 text-sm font-semibold transition-colors ${
                      queueScope === 'all'
                        ? 'bg-[#191919] text-white'
                        : 'border border-[#D8D8D8] bg-white text-[#191919] hover:bg-[#F2F2F2]'
                    }`}
                  >
                    <span>All</span>
                    <span className="tabular-nums">({bucketCounts.all})</span>
                  </button>

                  {bucketCounts.weight_hold > 0 && (
                    <button
                      type="button"
                      onClick={() => setQueueScope('weight_hold')}
                      className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[4px] px-3.5 text-sm font-bold transition-colors ${
                        queueScope === 'weight_hold'
                          ? 'bg-[#852929] text-white'
                          : 'border border-[#852929] bg-[#F4E9E9] text-[#852929] hover:bg-[#852929] hover:text-white'
                      }`}
                    >
                      <span>Holds</span>
                      <span className="tabular-nums">({bucketCounts.weight_hold})</span>
                    </button>
                  )}

                  <div className="min-w-[165px] flex-1">
                    <SelectDropdown<QueueScope>
                      size="sm"
                      ariaLabel="Filter by SOP stage"
                      value={queueScope}
                      options={stageDropdownOptions}
                      onChange={setQueueScope}
                    />
                  </div>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A5A5A]" />
                  <input
                    type="text"
                    placeholder="Search job #, BOE, consignee…"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    className="h-10 w-full rounded-[4px] border border-[#C1C1C1] bg-white pl-9 pr-8 text-sm text-[#191919] placeholder:text-[#5A5A5A] focus:border-[#191919] focus:outline-none"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[2px] p-1 text-[#5A5A5A] hover:text-[#191919]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {loadingJobs && (
                <div className="px-4 py-12 text-center text-sm text-[#5A5A5A]">
                  <div className="inline-flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Loading consignments…</span>
                  </div>
                </div>
              )}

              {!loadingJobs && jobs.length === 0 && (
                <div className="px-5 py-12 text-center">
                  <div className="text-base font-bold text-[#191919]">No consignments yet</div>
                  {perms.canRegister && (
                    <button
                      type="button"
                      onClick={() => setDialog({ kind: 'new_job' })}
                      className="mt-4 inline-flex h-11 cursor-pointer items-center gap-2 rounded-[4px] bg-[#852929] px-5 text-sm font-bold text-white hover:bg-[#6E2020]"
                    >
                      <PlusCircle className="h-4 w-4" />
                      <span>Register First BOE</span>
                    </button>
                  )}
                </div>
              )}

              {!loadingJobs && jobs.length > 0 && filteredJobs.length === 0 && (
                <div className="px-5 py-12 text-center">
                  <div className="text-sm font-semibold text-[#191919]">
                    {queueScope === 'my_queue' && !searchTerm
                      ? roleGuide.emptyQueueHint
                      : 'No matching consignments'}
                  </div>
                  <div className="mt-3 flex items-center justify-center gap-2">
                    {searchTerm && (
                      <button
                        type="button"
                        onClick={() => setSearchTerm('')}
                        className="h-9 cursor-pointer rounded-[4px] border border-[#D8D8D8] bg-white px-3.5 text-sm font-semibold text-[#191919] hover:bg-[#F2F2F2]"
                      >
                        Clear Search
                      </button>
                    )}
                    {queueScope !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setQueueScope('all')}
                        className="h-9 cursor-pointer rounded-[4px] bg-[#191919] px-3.5 text-sm font-semibold text-white hover:bg-[#333333]"
                      >
                        Show All ({jobs.length})
                      </button>
                    )}
                  </div>
                </div>
              )}

              {!loadingJobs && filteredJobs.length > 0 && (
                <div className="divide-y divide-[#D8D8D8]">
                  {filteredJobs.map(({ job, workflow }) => {
                    const isSelected = selectedJob?.id === job.id;
                    const primaryActions = workflow.availableActions.filter((a) => a.primary);
                    const deltaBreach =
                      job.weightVarianceKg !== undefined &&
                      Math.abs(job.weightVarianceKg) > thresholdKg;

                    return (
                      <button
                        key={job.id}
                        type="button"
                        onClick={() => setSelectedJobId(job.id)}
                        className={`w-full cursor-pointer px-4 py-4 text-left transition-colors focus:outline-none ${
                          isSelected
                            ? 'border-l-[4px] border-l-[#852929] bg-[#F4E9E9]/35'
                            : 'bg-white hover:bg-[#F2F2F2]/70'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-base font-bold text-[#191919]">
                                {job.customerName}
                              </span>
                              <JobStatusBadge status={job.status} />
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[#5A5A5A] tabular-nums">
                              <span className="font-semibold text-[#191919]">{job.jobNumber}</span>
                              <span>&middot;</span>
                              <span>{job.boeNumber}</span>
                              <span>&middot;</span>
                              <span>{formatKg(job.declaredWeightKg)}</span>
                              {job.actualWeightKg != null && (
                                <span
                                  className={`font-semibold ${
                                    deltaBreach ? 'text-[#852929]' : 'text-[#191919]'
                                  }`}
                                >
                                  ({formatSignedKg(job.weightVarianceKg)})
                                </span>
                              )}
                            </div>
                          </div>

                          <ChevronRight
                            className={`mt-1 h-5 w-5 shrink-0 ${
                              isSelected ? 'text-[#852929]' : 'text-[#C1C1C1]'
                            }`}
                          />
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-[#5A5A5A]">
                            {workflow.stageLabel}
                          </span>
                          {primaryActions.length > 0 ? (
                            <span className="rounded-[3px] bg-[#852929] px-2.5 py-1 font-bold text-white">
                              Next: {primaryActions[0].label}
                            </span>
                          ) : (
                            <span className="text-[#5A5A5A]">
                              {workflow.isCompleted ? 'Closed' : `Wait: ${workflow.waitingOnRole}`}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right Pane: Step-by-Step SOP Flow */}
            <section className="lg:col-span-7">
              {selectedJob ? (
                <ConsignmentStepPipeline
                  job={selectedJob}
                  currentRole={currentRole}
                  thresholdKg={thresholdKg}
                  historyRefreshKey={historyRefreshKey}
                  canViewActivityLogs={canViewActivityLogs}
                  canViewWeighingAudit={canViewWeighingAudit}
                  onAction={openActionDialog}
                  onRevertStep={(targetJob) =>
                    setDialog({ kind: 'revert_step', job: targetJob })
                  }
                  onSaved={(message) => {
                    void handleSaved(message);
                  }}
                />
              ) : (
                <div className="rounded-[6px] border border-[#D8D8D8] bg-white px-6 py-16 text-center text-sm text-[#5A5A5A]">
                  Select a consignment to view its step-by-step SOP flow.
                </div>
              )}
            </section>
          </div>
        )}

        {/* SECONDARY ADMIN TABS */}
        {resolvedActiveTab === 'customer_desk' && perms.canActOnBehalf && (
          <CustomerDeskPanel
            jobs={jobs}
            refreshKey={historyRefreshKey}
            onCreateBoeForCustomer={(customer) =>
              setDialog({ kind: 'new_job', prefillCustomer: customer })
            }
            onOpenJobAction={(kind, job) => {
              if (kind === 'revert_step') {
                setDialog({ kind: 'revert_step', job });
              } else {
                setDialog({ kind, job });
              }
            }}
            onSelectInPipeline={(jobId) => {
              setSelectedJobId(jobId);
              setQueueScope('all');
              setActiveTab('pipeline');
            }}
          />
        )}

        {resolvedActiveTab === 'weighing_reports' && canViewWeighingAudit && (
          <div className="overflow-hidden rounded-[6px] border border-[#D8D8D8] bg-white">
            <WeighingReportsTab
              jobs={jobs}
              thresholdKg={thresholdKg}
              canConfigureThreshold={perms.canConfigureThreshold}
              onThresholdUpdated={(next) => {
                setThresholdKg(next);
                setNotice(`Weighing discrepancy threshold updated to ±${next} kg.`);
              }}
            />
          </div>
        )}

        {resolvedActiveTab === 'monthly_returns' && canViewActivityLogs && (
          <div className="overflow-hidden rounded-[6px] border border-[#D8D8D8] bg-white">
            <MonthlyReturnsPanel
              canApprove={currentRole === 'warehouse_keeper' || currentRole === 'admin_compliance'}
              onUpdated={(message) => {
                void handleSaved(message);
              }}
            />
          </div>
        )}

        {resolvedActiveTab === 'activity_logs' && canViewActivityLogs && (
          <div className="overflow-hidden rounded-[6px] border border-[#D8D8D8] bg-white">
            <ActivityLogsPanel refreshKey={historyRefreshKey} />
          </div>
        )}

        {resolvedActiveTab === 'accounts_ledger' && canViewAccountsLedger && (
          <AccountsLedgerPanel jobs={jobs} refreshKey={historyRefreshKey} />
        )}

        {resolvedActiveTab === 'staff_roles' && canManageStaffRoles && (
          <div className="overflow-hidden rounded-[6px] border border-[#D8D8D8] bg-white">
            <StaffManagementPanel
              currentUserId={currentUser?.id}
              canManageRoles={canManageStaffRoles}
              onUpdated={(message) => {
                void handleSaved(message);
              }}
            />
          </div>
        )}

        {resolvedActiveTab === 'roles' && (
          <div className="space-y-4 rounded-[6px] border border-[#D8D8D8] bg-white p-5">
            <h2 className="text-lg font-bold text-[#191919]">Roles &amp; Permissions</h2>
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
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-[#191919]">{role.title}</h3>
                        {isCurrentRole && (
                          <CustomsStampBadge variant="stamp" label="YOUR POST" />
                        )}
                      </div>
                      <p className="text-sm leading-relaxed text-[#5A5A5A]">{role.summary}</p>
                    </div>

                    <div className="border-t border-[#D8D8D8] pt-2 text-xs text-[#5A5A5A]">
                      Escalates to:{' '}
                      <strong className="text-[#191919]">{role.escalationRole}</strong>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {resolvedActiveTab === 'security_gate' && canViewSecurityGate && (
          <SecurityPortalPanel onMutated={() => void loadLiveJobs()} />
        )}

        {resolvedActiveTab === 'forms_registers' && canViewActivityLogs && (
          <SOPDocumentTemplates canEdit={currentRole === 'warehouse_keeper'} />
        )}
        </main>
      </div>

      {dialog?.kind === 'new_job' && (
        <NewJobDialog
          open
          prefillCustomer={
            dialog.prefillCustomer
              ? {
                  customerName: dialog.prefillCustomer.companyName,
                  iecCode: dialog.prefillCustomer.iecCode,
                  contactPerson: dialog.prefillCustomer.contactPerson,
                  contactEmail: dialog.prefillCustomer.contactEmail,
                  contactPhone: dialog.prefillCustomer.contactPhone,
                  addressLine: dialog.prefillCustomer.addressLine,
                  city: dialog.prefillCustomer.city,
                }
              : null
          }
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}

      {dialog?.kind === 'revert_step' && (
        <RevertStepDialog
          open
          job={dialog.job}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}

      {dialog?.kind === 'space_cert' && (
        <SpaceCertDialog
          open
          job={dialog.job}
          canApprove={currentRole === 'warehouse_keeper' || currentRole === 'admin_compliance'}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'eta' && (
        <EtaDialog
          open
          job={dialog.job}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'gate_in' && (
        <GateInDialog
          open
          job={dialog.job}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'assign_bin' && (
        <AssignBinDialog
          open
          job={dialog.job}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'issue_gra' && (
        <GraDialog
          open
          job={dialog.job}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.kind === 'handling' && (
        <HandlingDialog
          open
          job={dialog.job}
          canApprove={currentRole === 'warehouse_keeper' || currentRole === 'admin_compliance'}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}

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
