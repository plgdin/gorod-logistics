import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CalendarClock,
  FilePlus2,
  FileText,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  UserCheck,
} from 'lucide-react';
import {
  fetchCustomersDirectory,
  type CustomerDirectoryItem,
  type DashboardJob,
} from '../../lib/jobsApi';
import { formatDate, formatDateTime, formatKg } from '../../lib/format';
import { CopyableRef, JobStatusBadge } from '../../components/ui/OperationalPrimitives';
import { JobCommunicationPanel } from './JobCommunicationPanel';

interface CustomerDeskPanelProps {
  jobs: DashboardJob[];
  refreshKey: number;
  onCreateBoeForCustomer: (customer: CustomerDirectoryItem) => void;
  onOpenJobAction: (
    kind: 'space_cert' | 'eta' | 'revert_step',
    job: DashboardJob
  ) => void;
  onSelectInPipeline: (jobId: string) => void;
}

export const CustomerDeskPanel: React.FC<CustomerDeskPanelProps> = ({
  jobs,
  refreshKey,
  onCreateBoeForCustomer,
  onOpenJobAction,
  onSelectInPipeline,
}) => {
  const [customers, setCustomers] = useState<CustomerDirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [openChatJobId, setOpenChatJobId] = useState<string | null>(null);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchCustomersDirectory();
      setCustomers(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load customers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers, refreshKey]);

  const jobsByCustomer = useMemo(() => {
    const map = new Map<string, DashboardJob[]>();
    for (const job of jobs) {
      const list = map.get(job.customerId) || [];
      list.push(job);
      map.set(job.customerId, list);
    }
    return map;
  }, [jobs]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.companyName.toLowerCase().includes(q) ||
        c.iecCode.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q) ||
        c.contactEmail.toLowerCase().includes(q)
    );
  }, [customers, search]);

  const selectedCustomer = useMemo(() => {
    if (filteredCustomers.length === 0) return null;
    if (selectedCustomerId) {
      const match = filteredCustomers.find((c) => c.id === selectedCustomerId);
      if (match) return match;
    }
    return filteredCustomers[0];
  }, [filteredCustomers, selectedCustomerId]);

  const selectedJobs = selectedCustomer
    ? jobsByCustomer.get(selectedCustomer.id) || []
    : [];

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
      {/* Left: Customer Directory */}
      <section className="overflow-hidden rounded-[6px] border border-[#D8D8D8] bg-white lg:col-span-4">
        <div className="space-y-2.5 border-b border-[#D8D8D8] bg-[#F2F2F2]/40 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#191919]">
              <UserCheck className="h-4 w-4 text-[#852929]" />
              <span>Customers ({customers.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => void loadCustomers()}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[4px] border border-[#D8D8D8] bg-white px-2.5 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
            >
              <RefreshCw className="h-3 w-3" />
              Refresh
            </button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A5A5A]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company, IEC, email…"
              className="h-10 w-full rounded-[4px] border border-[#D8D8D8] bg-white pl-9 pr-3 text-sm text-[#191919] focus:border-[#852929] focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-6 text-center text-xs text-[#5A5A5A]">Loading customers…</div>
        ) : error ? (
          <div className="p-4 text-xs text-[#852929]">{error}</div>
        ) : filteredCustomers.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#5A5A5A]">No customers found.</div>
        ) : (
          <div className="max-h-[640px] divide-y divide-[#E5E3DD] overflow-y-auto">
            {filteredCustomers.map((customer) => {
              const count = jobsByCustomer.get(customer.id)?.length ?? 0;
              const isSelected = selectedCustomer?.id === customer.id;
              return (
                <button
                  key={customer.id}
                  type="button"
                  onClick={() => {
                    setSelectedCustomerId(customer.id);
                    setOpenChatJobId(null);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-3 text-left transition-colors ${
                    isSelected
                      ? 'border-l-4 border-l-[#852929] bg-[#F4E9E9]/50'
                      : 'border-l-4 border-l-transparent hover:bg-[#F2F2F2]/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-[#191919]">
                      {customer.companyName}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-[#5A5A5A]">
                      IEC {customer.iecCode} · {customer.contactPerson}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-[3px] bg-[#F2F2F2] px-2 py-0.5 text-xs font-semibold text-[#191919] tabular-nums">
                    {count} {count === 1 ? 'job' : 'jobs'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Right: Live View of Customer Portal & On-Behalf Actions */}
      <section className="rounded-[6px] border border-[#D8D8D8] bg-white lg:col-span-8">
        {!selectedCustomer ? (
          <div className="px-6 py-16 text-center text-sm text-[#5A5A5A]">
            Select a customer to inspect their portal view and act on their behalf.
          </div>
        ) : (
          <div>
            {/* Customer Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D8D8D8] bg-[#FAF9F6] px-5 py-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#852929]" />
                  <h3 className="text-lg font-bold text-[#191919]">
                    {selectedCustomer.companyName}
                  </h3>
                  <span className="rounded-[3px] border border-[#D8D8D8] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#191919]">
                    IEC {selectedCustomer.iecCode}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5A5A5A]">
                  <span>{selectedCustomer.contactPerson}</span>
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3 w-3" />
                    {selectedCustomer.contactEmail}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3 w-3" />
                    {selectedCustomer.contactPhone}
                  </span>
                </div>
                <div className="text-xs text-[#7A7A7A]">
                  {selectedCustomer.addressLine}, {selectedCustomer.city}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onCreateBoeForCustomer(selectedCustomer)}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[4px] bg-[#852929] px-4 text-sm font-bold text-white hover:bg-[#6E2020]"
              >
                <FilePlus2 className="h-4 w-4" />
                <span>New BOE for Customer</span>
              </button>
            </div>

            {/* Customer's Consignments (Mirrors Customer Portal View) */}
            <div className="space-y-3 p-5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A5A5A]">
                  Live Customer Consignments ({selectedJobs.length})
                </h4>
                <span className="text-xs text-[#7A7A7A]">
                  Fill ETA, approve Space Cert, message, or revert a step
                </span>
              </div>

              {selectedJobs.length === 0 ? (
                <div className="rounded-[4px] border border-dashed border-[#D8D8D8] px-4 py-10 text-center text-sm text-[#5A5A5A]">
                  No consignments yet for {selectedCustomer.companyName}. Click{' '}
                  <strong>New BOE for Customer</strong> to upload their BOE and register on their
                  behalf.
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedJobs.map((job) => {
                    const isClosed =
                      job.removalStatus === 'gate_exited' ||
                      job.removalStatus === 'removal_closed';
                    const chatOpen = openChatJobId === job.id;
                    const balancePkgs =
                      job.availablePackageCount ?? job.actualPackageCount ?? job.packages;

                    return (
                      <div
                        key={job.id}
                        className="rounded-[6px] border border-[#D8D8D8] bg-white p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <CopyableRef
                                value={job.jobNumber}
                                className="text-sm font-bold text-[#191919]"
                              />
                              <span className="text-xs text-[#5A5A5A]">
                                BOE {job.boeNumber} ({formatDate(job.boeDate)})
                              </span>
                              <JobStatusBadge status={job.status} />
                            </div>
                            <p className="mt-1 text-xs text-[#191919]">{job.cargoDesc}</p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenJobAction('eta', job)}
                              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[4px] border border-[#D8D8D8] bg-white px-2.5 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
                            >
                              <CalendarClock className="h-3.5 w-3.5" />
                              {job.inwardEta ? 'Update ETA' : 'Set ETA'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenJobAction('space_cert', job)}
                              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[4px] border border-[#D8D8D8] bg-white px-2.5 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Space Cert
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setOpenChatJobId(chatOpen ? null : job.id)
                              }
                              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[4px] border border-[#D8D8D8] bg-white px-2.5 text-xs font-semibold text-[#191919] hover:bg-[#F2F2F2]"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                              {chatOpen ? 'Hide Chat' : 'Messages'}
                            </button>
                            {!isClosed && (
                              <button
                                type="button"
                                onClick={() => onOpenJobAction('revert_step', job)}
                                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[4px] border border-[#852929]/50 bg-[#F4E9E9]/40 px-2.5 text-xs font-semibold text-[#852929] hover:bg-[#F4E9E9]"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Revert Step
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectInPipeline(job.id)}
                              className="inline-flex h-8 cursor-pointer items-center rounded-[4px] bg-[#191919] px-2.5 text-xs font-semibold text-white hover:bg-[#333333]"
                            >
                              Open Flow
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#E5E3DD] pt-2.5 text-xs sm:grid-cols-5">
                          <div>
                            <div className="text-[10px] font-semibold uppercase text-[#7A7A7A]">
                              Balance
                            </div>
                            <div className="font-semibold text-[#191919] tabular-nums">
                              {balancePkgs} pkgs ·{' '}
                              {formatKg(job.actualWeightKg ?? job.declaredWeightKg)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] font-semibold uppercase text-[#7A7A7A]">
                              Storage Bin
                            </div>
                            <div className="font-semibold text-[#191919]">
                              {job.assignedBin || 'Pending'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] font-semibold uppercase text-[#7A7A7A]">
                              Space Cert / GRA
                            </div>
                            <div className="font-semibold text-[#191919]">
                              {job.spaceCertificateNumber || '—'} / {job.graNumber || '—'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] font-semibold uppercase text-[#7A7A7A]">
                              NDC / Outpass
                            </div>
                            <div className="font-semibold text-[#191919]">
                              {job.ndcNumber || '—'} / {job.outpassNumber || '—'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] font-semibold uppercase text-[#7A7A7A]">
                              Inward ETA
                            </div>
                            <div className="font-semibold text-[#191919]">
                              {job.inwardEta ? formatDateTime(job.inwardEta) : 'Not set'}
                            </div>
                          </div>
                        </div>

                        {chatOpen && (
                          <div className="mt-3">
                            <JobCommunicationPanel
                              jobId={job.id}
                              jobNumber={job.jobNumber}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
