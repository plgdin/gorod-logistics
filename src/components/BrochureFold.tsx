import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronRight,
  Clock,
  Container,
  FileCheck2,
  PackageCheck,
  Plane,
  Scale,
  ShieldCheck,
  Ship,
  Truck,
} from 'lucide-react';
import './BrochureFold.css';

interface Capability {
  title: string;
  desc: string;
  icon: React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
}

interface ServiceItem {
  id: string;
  number: string;
  title: string;
  category: string;
  icon: React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
  image: string;
  headline: string;
  description: string;
  capabilities: Capability[];
}

const SERVICES: ServiceItem[] = [
  {
    id: 'bonded-warehousing',
    number: '01',
    title: 'Bonded warehousing',
    category: 'CBW TRV1U001',
    icon: Container,
    image: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1000&q=80',
    headline: 'Duty-deferred customs custody.',
    description:
      'Licensed Public Customs-Bonded Warehouse under Section 57 of the Indian Customs Act 1962, keeping cargo safe until clearance.',
    capabilities: [
      { title: 'Space Certificates', desc: 'Fast space confirmation for Into-Bond BOE filing.', icon: FileCheck2 },
      { title: 'Barcode & Bay Control', desc: 'Every package tagged, scanned, and tracked by bay.', icon: PackageCheck },
      { title: '24/7 Perimeter Security', desc: 'Controlled gate registers and continuous monitoring.', icon: ShieldCheck },
      { title: 'ICEGATE Reporting', desc: 'Monthly Form A & Form B statutory return accuracy.', icon: Clock },
    ],
  },
  {
    id: 'air-cargo',
    number: '02',
    title: 'Air cargo handling',
    category: 'AIR FREIGHT',
    icon: Plane,
    image: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1000&q=80',
    headline: 'Fast airport-to-bond turnaround.',
    description:
      'Priority receiving, inspection, and climate-conscious indoor storage for high-value and time-sensitive air shipments.',
    capabilities: [
      { title: 'Same-Day Intake', desc: 'Rapid vehicle gate-in and 9-point receipt check.', icon: Clock },
      { title: 'Priority Tally', desc: 'Immediate package verification and photo evidence.', icon: PackageCheck },
      { title: 'Customs Escort Desk', desc: 'Smooth coordination with inspecting Customs officers.', icon: ShieldCheck },
      { title: 'Transparent Tariff', desc: 'Published per-kg and handling rates with zero surprises.', icon: FileCheck2 },
    ],
  },
  {
    id: 'sea-freight',
    number: '03',
    title: 'Sea freight storage',
    category: 'SEA CARGO',
    icon: Ship,
    image: 'https://images.unsplash.com/photo-1494412651409-8963ce7935a7?auto=format&fit=crop&w=1000&q=80',
    headline: 'Port-linked container receiving.',
    description:
      'Coordinated movement from Vizhinjam & Cochin ports into covered bonded bays with full OTL seal verification.',
    capabilities: [
      { title: 'OTL Seal Check', desc: 'One-Time-Lock verification before unloading starts.', icon: ShieldCheck },
      { title: 'Heavy & Palletized', desc: 'Trained handling crew and forklift movement.', icon: Container },
      { title: 'Partial Removals', desc: 'Clear cargo in batches while remaining stock stays bonded.', icon: PackageCheck },
      { title: 'Port Coordination', desc: 'Seamless handoff from port gate to warehouse bay.', icon: Truck },
    ],
  },
  {
    id: 'ex-bond',
    number: '04',
    title: 'Ex-bond clearance',
    category: 'SECTION 68',
    icon: FileCheck2,
    image: 'https://images.unsplash.com/photo-1553413077-190dd305871c?auto=format&fit=crop&w=1000&q=80',
    headline: 'Smooth domestic release.',
    description:
      'Structured Ex-Bond Bill of Entry verification, Out of Charge (OOC) checks, and fast No-Due Certificate issuance.',
    capabilities: [
      { title: 'OOC Verification', desc: 'Prompt validation of Customs Out of Charge orders.', icon: FileCheck2 },
      { title: 'Accounts NDC', desc: 'Clear billing reconciliation and instant NDC release.', icon: Clock },
      { title: 'Gate Pass Control', desc: 'Authorized Outpass unlocking physical gate exit.', icon: ShieldCheck },
      { title: 'Audit Trail', desc: 'Complete digital and physical register closure.', icon: PackageCheck },
    ],
  },
  {
    id: 're-export-transfer',
    number: '05',
    title: 'Re-export & transfers',
    category: 'SEC 67 & 69',
    icon: Truck,
    image: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=1000&q=80',
    headline: 'Supervised bond-to-bond movement.',
    description:
      'End-to-end handling for Section 69 re-exports and Section 67 transfers to other bonded warehouses under Customs OTL.',
    capabilities: [
      { title: 'Shipping Bill & LEO', desc: 'Complete verification for Section 69 re-export cargo.', icon: FileCheck2 },
      { title: 'Form A Transfers', desc: 'Destination warehouse confirmation and bond tracking.', icon: Truck },
      { title: 'Customs OTL Sealing', desc: 'Officer-supervised sealing before truck departure.', icon: ShieldCheck },
      { title: 'Arrival Proof', desc: 'Tracked acknowledgement from destination warehouse.', icon: PackageCheck },
    ],
  },
  {
    id: 'weighbridge-compliance',
    number: '06',
    title: 'Weighbridge & SOP',
    category: 'SOP 4.1.8',
    icon: Scale,
    image: 'https://images.unsplash.com/photo-1565891741441-64926e441838?auto=format&fit=crop&w=1000&q=80',
    headline: 'Precision weight & audit control.',
    description:
      'Calibrated scale checks at arrival and dispatch with strict ±5 kg discrepancy escalation to protect cargo integrity.',
    capabilities: [
      { title: 'Live Scale Capture', desc: 'Direct weight logging at inward and delivery zones.', icon: Scale },
      { title: '±5 kg Hold Rule', desc: 'Automatic Customs notice when variance exceeds 5 kg.', icon: ShieldCheck },
      { title: 'Photo Evidence', desc: '360° arrival and dispatch photos tied to each job.', icon: PackageCheck },
      { title: 'Live ERP Portal', desc: 'Step-by-step status tracking for every consignment.', icon: Clock },
    ],
  },
];

export const BrochureFold: React.FC = () => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [folded, setFolded] = useState(true);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [fadeState, setFadeState] = useState<'visible' | 'fading-out' | 'fading-in'>('visible');
  const [mobileTab, setMobileTab] = useState<'about' | 'services' | 'details'>('services');

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setFolded(false);
          }
        });
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleSelect = (idx: number) => {
    if (window.innerWidth < 1024) {
      setSelectedIndex(idx);
      setMobileTab('details');
      return;
    }
    if (idx === selectedIndex) return;
    setFadeState('fading-out');
    window.setTimeout(() => {
      setSelectedIndex(idx);
      setFadeState('fading-in');
      window.setTimeout(() => setFadeState('visible'), 240);
    }, 200);
  };

  const currentService = SERVICES[selectedIndex];
  const CurrentIcon = currentService.icon;

  return (
    <div id="services-brochure" className="fold-brochure-section">
      {/* Mobile Tabs */}
      <div className="fold-brochure__mobile-tabs" role="tablist" aria-label="Brochure sections">
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'about'}
          className={`mobile-tab-btn ${mobileTab === 'about' ? '--active' : ''}`}
          onClick={() => setMobileTab('about')}
        >
          01. Overview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'services'}
          className={`mobile-tab-btn ${mobileTab === 'services' ? '--active' : ''}`}
          onClick={() => setMobileTab('services')}
        >
          02. Services
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'details'}
          className={`mobile-tab-btn ${mobileTab === 'details' ? '--active' : ''}`}
          onClick={() => setMobileTab('details')}
        >
          03. Details
        </button>
      </div>

      <div
        ref={stageRef}
        className="fold-brochure"
        data-folded={folded ? 'true' : 'false'}
      >
        <div className="fold-brochure__grid">
          {/* PANEL 1 (LEFT): OVERVIEW */}
          <div
            className={`fold-brochure__panel fold-brochure__panel--left flex flex-col justify-between p-7 ${
              mobileTab === 'about' ? 'fold-brochure__panel--active-mobile' : ''
            }`}
          >
            <div>
              <div className="flex items-center justify-between border-b border-[#191919]/10 pb-4">
                <img src="/logo-cropped.png" alt="Gorod Logistics" className="h-9 w-auto" />
                <span className="rounded bg-[#852929]/10 px-2.5 py-1 text-[11px] font-bold tracking-wider text-[#852929]">
                  CBW TRV1U001
                </span>
              </div>

              <h3 className="mt-6 font-[Outfit] text-3xl font-extrabold leading-tight tracking-tight text-[#191919]">
                One bonded hub.<br />
                <span className="text-[#852929]">Total cargo control.</span>
              </h3>

              <p className="mt-4 text-sm leading-relaxed text-[#5a5a5a]">
                Operating from Valiyathura, Thiruvananthapuram (Bond No. 2002591018), Gorod Logistics provides compliant storage, weighbridge verification, and seamless onward dispatch.
              </p>

              <div className="mt-6 space-y-3 border-t border-[#191919]/10 pt-5">
                {[
                  ['1:1 BOE Tracking', 'Every Bill of Entry mapped to a dedicated Job ID.'],
                  ['Dual-Gate Release', 'Accounts NDC + Customs approval before Gate Pass.'],
                  ['Published Tariffs', 'Clear Air Cargo & Sea Cargo storage schedules.'],
                ].map(([title, desc]) => (
                  <div key={title} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#852929]" />
                    <div>
                      <div className="text-sm font-bold text-[#191919]">{title}</div>
                      <div className="text-xs text-[#5a5a5a]">{desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2 border-t border-[#191919]/10 pt-4">
              <Link
                to="/tariffs/air-cargo"
                className="rounded-[4px] border border-[#191919]/20 px-3 py-2 text-xs font-semibold text-[#191919] transition hover:border-[#852929] hover:text-[#852929]"
              >
                Air Tariff →
              </Link>
              <Link
                to="/tariffs/sea-cargo"
                className="rounded-[4px] border border-[#191919]/20 px-3 py-2 text-xs font-semibold text-[#191919] transition hover:border-[#852929] hover:text-[#852929]"
              >
                Sea Tariff →
              </Link>
            </div>
          </div>

          {/* PANEL 2 (MIDDLE): INTERACTIVE SERVICE SELECTOR */}
          <div
            className={`fold-brochure__panel fold-brochure__panel--middle flex flex-col justify-between p-7 ${
              mobileTab === 'services' ? 'fold-brochure__panel--active-mobile' : ''
            }`}
          >
            <div>
              <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.18em] text-[#e6b8a2]">
                <span>Our Services</span>
                <span className="h-px flex-1 bg-white/15" />
              </div>

              <h3 className="mt-4 font-[Outfit] text-2xl font-bold leading-snug text-white">
                How can we support your cargo?
              </h3>

              <div className="mt-6 space-y-2">
                {SERVICES.map((item, idx) => {
                  const isActive = selectedIndex === idx;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(idx)}
                      aria-pressed={isActive}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-[6px] border px-4 py-3 text-left transition-all ${
                        isActive
                          ? 'border-[#852929] bg-[#852929] text-white shadow-lg'
                          : 'border-white/10 bg-white/[0.04] text-white/85 hover:border-white/25 hover:bg-white/[0.08]'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon size={20} strokeWidth={2} className="shrink-0" />
                        <span className="text-sm font-semibold">{item.title}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="text-xs font-bold opacity-75">{item.number}</span>
                        <ChevronRight size={16} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex items-center gap-3 border-t border-white/15 pt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">
              <span>24/7 Bonded Operations</span>
              <span className="h-px flex-1 bg-white/15" />
            </div>
          </div>

          {/* PANEL 3 (RIGHT): DYNAMIC SERVICE DETAILS */}
          <div
            className={`fold-brochure__panel fold-brochure__panel--right flex flex-col ${
              mobileTab === 'details' ? 'fold-brochure__panel--active-mobile' : ''
            }`}
          >
            <div className="details-fade-wrap flex flex-1 flex-col" data-fade={fadeState}>
              <div className="relative h-44 w-full overflow-hidden bg-[#141416]">
                <img
                  src={currentService.image}
                  alt={currentService.title}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141416]/85 via-[#141416]/35 to-transparent" />
                <div className="absolute bottom-3 left-5 right-5 flex items-end justify-between text-white">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#e6b8a2]">
                      {currentService.number} / 06 &middot; {currentService.category}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <div className="inline-flex items-center gap-2 rounded bg-[#852929]/10 px-2.5 py-1 text-xs font-bold text-[#852929]">
                    <CurrentIcon size={15} />
                    <span>{currentService.category}</span>
                  </div>

                  <h3 className="mt-3 font-[Outfit] text-2xl font-bold leading-tight text-[#191919]">
                    {currentService.headline}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5a5a5a]">
                    {currentService.description}
                  </p>

                  <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {currentService.capabilities.map((cap) => {
                      const CapIcon = cap.icon;
                      return (
                        <div
                          key={cap.title}
                          className="rounded-[6px] border border-[#191919]/10 bg-[#faf8f6] p-3"
                        >
                          <div className="flex items-center gap-2 text-xs font-bold text-[#191919]">
                            <CapIcon size={15} className="text-[#852929]" />
                            <span>{cap.title}</span>
                          </div>
                          <p className="mt-1 text-xs leading-snug text-[#5a5a5a]">{cap.desc}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#191919]/10 pt-4">
                  <button
                    type="button"
                    onClick={() => setMobileTab('services')}
                    className="text-xs font-semibold text-[#5a5a5a] hover:text-[#191919] lg:hidden"
                  >
                    ← Back to services
                  </button>
                  <Link
                    to="/contact"
                    className="ml-auto inline-flex items-center gap-2 rounded-[4px] bg-[#852929] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#6e2020]"
                  >
                    <span>Book Space</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

