import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  Package,
  Scale,
  Truck,
} from 'lucide-react';
import type { UserRole } from '../auth/AuthContext';
import type { DashboardJob } from '../../lib/jobsApi';
import { formatDate, formatKg } from '../../lib/format';
import { CopyableRef, JobStatusBadge } from '../../components/ui/OperationalPrimitives';
import {
  analyzeJobWorkflow,
  getJobPipelineBucket,
  SOP_PIPELINE_BUCKETS,
  type SopPipelineBucket,
} from './workflow';

interface AdminOverviewPanelProps {
  userName: string;
  roleTitle: string;
  currentRole: UserRole | null;
  jobs: DashboardJob[];
  canRegister: boolean;
  onNewBoe: () => void;
  onOpenQueue: (scope: 'my_queue' | 'all' | SopPipelineBucket) => void;
  onOpenJob: (jobId: string) => void;
}

const BUCKET_COLORS: Record<SopPipelineBucket, string> = {
  awaiting_weigh: '#852929',
  weight_hold: '#B91C1C',
  in_bond: '#191919',
  removal_parallel: '#5A5A5A',
  outpass_gate: '#7A5454',
  closed: '#B8B8B8',
};

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export const AdminOverviewPanel: React.FC<AdminOverviewPanelProps> = ({
  userName,
  roleTitle,
  currentRole,
  jobs,
  canRegister,
  onNewBoe,
  onOpenQueue,
  onOpenJob,
}) => {
  const firstName = (userName || 'Team').split(' ')[0];

  const stats = useMemo(() => {
    const counts: Record<SopPipelineBucket, number> = {
      awaiting_weigh: 0,
      weight_hold: 0,
      in_bond: 0,
      removal_parallel: 0,
      outpass_gate: 0,
      closed: 0,
    };
    let myQueue = 0;
    let totalDeclaredKg = 0;
    let totalPackages = 0;

    for (const job of jobs) {
      const bucket = getJobPipelineBucket(job);
      counts[bucket] += 1;
      const wf = analyzeJobWorkflow(job, currentRole);
      if (wf.needsMyAction) myQueue += 1;
      totalDeclaredKg += Number(job.declaredWeightKg) || 0;
      totalPackages += Number(job.packages) || 0;
    }

    const activeJobs = jobs.length - counts.closed;
    const clearanceRate =
      jobs.length > 0 ? Math.round((counts.closed / jobs.length) * 100) : 0;

    return {
      counts,
      myQueue,
      activeJobs,
      totalDeclaredKg,
      totalPackages,
      clearanceRate,
    };
  }, [jobs, currentRole]);

  // Build monthly bar chart data from real job BOE dates (last 6 months with data or rolling 6)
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
      const dateStr = job.boeDate || '';
      const key = dateStr.slice(0, 7);
      const match = byKey.get(key);
      if (match) {
        match.count += 1;
        match.weightKg += Number(job.declaredWeightKg) || 0;
      }
    }
    const maxWeight = Math.max(...buckets.map((b) => b.weightKg), 100);
    return { buckets, maxWeight };
  }, [jobs]);

  // Donut chart geometry
  const donutSegments = useMemo(() => {
    const total = Math.max(jobs.length, 1);
    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    return SOP_PIPELINE_BUCKETS.map((meta) => {
      const value = stats.counts[meta.id];
      const fraction = jobs.length > 0 ? value / total : 0;
      const dash = fraction * circumference;
      const seg = {
        ...meta,
        value,
        color: BUCKET_COLORS[meta.id],
        dashArray: `${dash} ${circumference - dash}`,
        dashOffset: -offset,
      };
      offset += dash;
      return seg;
    });
  }, [jobs.length, stats.counts]);

  const urgentJobs = useMemo(() => {
    return [...jobs]
      .sort((a, b) => {
        const wa = analyzeJobWorkflow(a, currentRole);
        const wb = analyzeJobWorkflow(b, currentRole);
        if (wa.isHold !== wb.isHold) return wa.isHold ? -1 : 1;
        if (wa.needsMyAction !== wb.needsMyAction) return wa.needsMyAction ? -1 : 1;
        if (wa.isCompleted !== wb.isCompleted) return wa.isCompleted ? 1 : -1;
        return (b.boeDate || '').localeCompare(a.boeDate || '');
      })
      .slice(0, 6);
  }, [jobs, currentRole]);

  const kpiCards: Array<{
    title: string;
    value: string;
    subtitle: string;
    icon: React.ReactNode;
    accent?: boolean;
    onClick: () => void;
  }> = [
    {
      title: 'Action Queue',
      value: String(stats.myQueue),
      subtitle: 'Consignments awaiting your action',
      icon: <ClipboardCheck className="h-4 w-4 text-[#852929]" />,
      accent: stats.myQueue > 0,
      onClick: () => onOpenQueue('my_queue'),
    },
    {
      title: 'Inward Weigh Pending',
      value: String(stats.counts.awaiting_weigh),
      subtitle: 'Vehicles awaiting scale capture',
      icon: <Scale className="h-4 w-4 text-[#191919]" />,
      onClick: () => onOpenQueue('awaiting_weigh'),
    },
    {
      title: 'Weight Holds',
      value: String(stats.counts.weight_hold),
      subtitle: 'Discrepancy holds (> ±5 kg)',
      icon: <AlertTriangle className="h-4 w-4 text-[#852929]" />,
      accent: stats.counts.weight_hold > 0,
      onClick: () => onOpenQueue('weight_hold'),
    },
    {
      title: 'In Bonded Custody',
      value: String(stats.counts.in_bond),
      subtitle: 'Stored & cleared in warehouse',
      icon: <Boxes className="h-4 w-4 text-[#191919]" />,
      onClick: () => onOpenQueue('in_bond'),
    },
    {
      title: 'Removal / NDC',
      value: String(stats.counts.removal_parallel),
      subtitle: 'Dispatch weigh & payment pending',
      icon: <Clock className="h-4 w-4 text-[#5A5A5A]" />,
      onClick: () => onOpenQueue('removal_parallel'),
    },
    {
      title: 'Outpass & Gate',
      value: String(stats.counts.outpass_gate),
      subtitle: 'Ready for gate-pass / exit',
      icon: <Truck className="h-4 w-4 text-[#191919]" />,
      onClick: () => onOpenQueue('outpass_gate'),
    },
    {
      title: 'Gate-Out Closed',
      value: String(stats.counts.closed),
      subtitle: `${stats.clearanceRate}% completion rate`,
      icon: <CheckCircle2 className="h-4 w-4 text-[#191919]" />,
      onClick: () => onOpenQueue('closed'),
    },
    {
      title: 'Total Cargo Volume',
      value: formatKg(stats.totalDeclaredKg),
      subtitle: `${stats.totalPackages} total packages`,
      icon: <Package className="h-4 w-4 text-[#5A5A5A]" />,
      onClick: () => onOpenQueue('all'),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Greeting Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#191919]">
            {getGreeting()}, {firstName}
          </h2>
          <p className="mt-0.5 text-sm text-[#5A5A5A]">
            {roleTitle} · Live overview of {stats.activeJobs} active consignment
            {stats.activeJobs === 1 ? '' : 's'} across all warehouse stages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenQueue('my_queue')}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[#D8D8D8] bg-white px-4 text-sm font-semibold text-[#191919] shadow-sm transition-colors hover:bg-[#F2F2F2]"
          >
            <FileCheck2 className="h-4 w-4" />
            <span>Open Action Queue</span>
          </button>
          {canRegister && (
            <button
              type="button"
              onClick={onNewBoe}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#191919] px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#333333]"
            >
              <span>+ Register BOE</span>
            </button>
          )}
        </div>
      </div>

      {/* Top Analytics Row: 2/3 Volume Chart + 1/3 Stage Donut */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Monthly Inward Volume Bar/Area Card */}
        <section className="rounded-2xl border border-[#E5E5E5] bg-white p-5 shadow-sm lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#191919]">Inward Cargo Volume</h3>
              <p className="text-xs text-[#5A5A5A]">
                Declared gross weight (kg) across the last 6 months
              </p>
            </div>
            <span className="rounded-full border border-[#E5E5E5] bg-[#F2F2F2]/70 px-3 py-1 text-xs font-semibold text-[#191919] tabular-nums">
              {jobs.length} Total Jobs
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
                  <div className="text-[11px] font-semibold text-[#5A5A5A] tabular-nums opacity-80 group-hover:text-[#191919]">
                    {bucket.weightKg > 0 ? formatKg(bucket.weightKg) : '—'}
                  </div>
                  <div className="flex w-full flex-1 items-end">
                    <div
                      title={`${bucket.label}: ${bucket.count} job(s), ${formatKg(bucket.weightKg)}`}
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-lg transition-all ${
                        bucket.weightKg > 0
                          ? 'bg-gradient-to-t from-[#191919] to-[#852929] group-hover:opacity-90'
                          : 'bg-[#E5E5E5]'
                      }`}
                    />
                  </div>
                  <div className="text-xs font-medium text-[#5A5A5A]">{bucket.label}</div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Donut Chart: Consignments by Stage */}
        <section className="rounded-2xl border border-[#E5E5E5] bg-white p-5 shadow-sm lg:col-span-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#191919]">Consignments by Stage</h3>
              <p className="text-xs text-[#5A5A5A]">Click a stage to filter queue</p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-center">
            <div className="relative h-36 w-36">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r="58"
                  fill="none"
                  stroke="#F2F2F2"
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
                      className="cursor-pointer transition-opacity hover:opacity-80"
                      onClick={() => onOpenQueue(seg.id)}
                    />
                  ) : null
                )}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-[#191919] tabular-nums">
                  {jobs.length}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#5A5A5A]">
                  Total
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1.5">
            {donutSegments.map((seg) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => onOpenQueue(seg.id)}
                className="flex cursor-pointer items-center justify-between rounded-md px-1.5 py-1 text-left text-xs transition-colors hover:bg-[#F2F2F2]"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="truncate text-[#5A5A5A]">{seg.label}</span>
                </span>
                <span className="ml-1 font-bold text-[#191919] tabular-nums">{seg.value}</span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Bento KPI Grid (4×2) */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => (
          <button
            key={card.title}
            type="button"
            onClick={card.onClick}
            className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#E5E5E5] bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#191919]/40 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#5A5A5A]">{card.title}</span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                  card.accent ? 'bg-[#F4E9E9]' : 'bg-[#F2F2F2]'
                }`}
              >
                {card.icon}
              </span>
            </div>
            <div className="mt-3 text-3xl font-bold tracking-tight text-[#191919] tabular-nums">
              {card.value}
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-[#5A5A5A]">
              <span className="truncate">{card.subtitle}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
          </button>
        ))}
      </div>

      {/* Priority & Recent Consignments Table */}
      <section className="overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-[#191919]">Priority Consignments</h3>
            <p className="text-xs text-[#5A5A5A]">
              Holds and items needing action appear first
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenQueue('all')}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E5E5E5] px-3.5 py-1.5 text-xs font-semibold text-[#191919] transition-colors hover:bg-[#F2F2F2]"
          >
            <span>View all ({jobs.length})</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {urgentJobs.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-[#5A5A5A]">
            No consignments registered yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E5E5] bg-[#FAF9F6] text-[11px] font-semibold uppercase tracking-wider text-[#5A5A5A]">
                  <th className="px-5 py-2.5">Job / BOE</th>
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Next Owner</th>
                  <th className="px-4 py-2.5">Weight</th>
                  <th className="px-5 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0]">
                {urgentJobs.map((job) => {
                  const wf = analyzeJobWorkflow(job, currentRole);
                  return (
                    <tr key={job.id} className="transition-colors hover:bg-[#F8F8F8]">
                      <td className="px-5 py-3">
                        <CopyableRef
                          value={job.jobNumber}
                          className="font-bold text-[#191919]"
                        />
                        <div className="mt-0.5 text-[11px] text-[#5A5A5A]">
                          BOE {job.boeNumber} · {formatDate(job.boeDate)}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#191919]">
                        {job.customerName}
                      </td>
                      <td className="px-4 py-3">
                        <JobStatusBadge status={job.status} />
                      </td>
                      <td className="px-4 py-3 text-[#5A5A5A]">{wf.waitingOnRole}</td>
                      <td className="px-4 py-3 font-medium text-[#191919] tabular-nums">
                        {formatKg(job.actualWeightKg ?? job.declaredWeightKg)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenJob(job.id)}
                          className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-[#D8D8D8] bg-white px-3 text-[11px] font-semibold text-[#191919] transition-colors hover:border-[#852929] hover:text-[#852929]"
                        >
                          <span>Open</span>
                          <ChevronRightIcon />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

const ChevronRightIcon = () => <ArrowRight className="h-3 w-3" />;
