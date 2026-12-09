import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Clock3,
  FileCheck2,
  Lock,
  Maximize2,
  PackageCheck,
  Scale,
  ShipWheel,
  Truck,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { SEO } from '../components/ui/SEO';
import { LiveDeskCard, LiveDeskSummary } from '../features/livedesk/LiveDeskCard';
import { TARIFFS } from '../data/tariffs';
import { OriginButton } from '@/components/ui/origin-button';
import DepotOrderButton from '@/components/ui/depot-order-button';
import {
  DirectionalSlidePanel,
  ExpandToScreenModal,
  HeartPopButton,
  PlusMenu,
  SkipDelayTooltip,
  SmoothHeightDisclosure,
  TooltipGroup,
} from '@/components/ui/MotionPrimitives';

const serviceCards = [
  {
    icon: ShipWheel,
    title: 'Worldwide Logistics Reach',
    text: 'Connect your business to global trade lanes with customs-bonded air and sea cargo warehousing.',
    featured: false,
  },
  {
    icon: Clock3,
    title: 'Real-Time Audit & Tracking',
    text: 'Stay informed throughout the entire storage lifecycle with live weighment and BOE visibility.',
    featured: false,
  },
  {
    icon: PackageCheck,
    title: 'Fast & Reliable Clearance',
    text: 'Keep cargo moving with coordinated inward/outward handling and 3 MT industrial forklift support.',
    featured: false,
  },
  {
    icon: Truck,
    title: 'End-To-End Solutions',
    text: 'Simplify your supply chain with comprehensive bonded support tailored to your consignment needs.',
    featured: true,
  },
];

const pipeline = [
  {
    number: '01',
    sop: 'SOP 4.1.1',
    icon: FileCheck2,
    title: 'One job per BOE',
    text: 'Every into-bond Bill of Entry maps to exactly one job reference. Nothing is double-counted, nothing is orphaned.',
  },
  {
    number: '02',
    sop: 'SOP 4.1.8',
    icon: Scale,
    title: 'Weighed to ±5 kg',
    text: 'Manifest weight is checked against the live weighbridge. Any variance beyond ±5 kg triggers a statutory hold.',
  },
  {
    number: '03',
    sop: 'SOP 4.2.6',
    icon: Lock,
    title: 'Nothing leaves without dues',
    text: 'Accounts issues the No-Dues Certificate, Customs clears the removal, and only then does the gatepass open.',
  },
];

const rateRows: Array<{ label: string; value: string; note: string }> = [
  {
    label: 'Covered bonded storage',
    value: `₹${TARIFFS.seaCargo.rates.coveredStorage.ratePerSqMeterPerWeek} / m² / week`,
    note: `Minimum ${TARIFFS.seaCargo.rates.coveredStorage.minimumDurationWeeks} weeks · sea cargo`,
  },
  {
    label: 'Customs bonding',
    value: `₹${TARIFFS.airCargo.rates.bonding.ratePerKg} / kg`,
    note: `Minimum ₹${TARIFFS.airCargo.rates.bonding.minimumCharge.toLocaleString('en-IN')} per consignment`,
  },
  {
    label: 'Bonded documentation',
    value: `₹${TARIFFS.seaCargo.rates.documentation.ratePerConsignment.toLocaleString('en-IN')} / consignment`,
    note: 'Ledger maintenance and compliance filings',
  },
];

const facilityStats = [
  { value: '20 m²', label: '20ft container bay minimum' },
  { value: '40 m²', label: '40ft container bay minimum' },
  { value: '3 MT', label: 'Industrial forklift capacity' },
  { value: '24/7', label: 'Surveillance and customs supervision' },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [tariffModalOpen, setTariffModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'sea' | 'air'>('sea');
  const [slideDir, setSlideDir] = useState<'next' | 'prev'>('next');

  return (
    <>
      <SEO
        title="Gorod Logistics | Reliable Logistics & Customs-Bonded Cargo"
        description="Customs-bonded warehousing and freight from Thiruvananthapuram — every kilo, BOE and gatepass accounted for. Licensed public CBW TRV1U001."
      />

      {/* ============================================================
        1 · HERO — Full-bleed Seamless Looping Gorod Container Video
        ============================================================ */}
      <section className="relative flex min-h-[680px] lg:min-h-[820px] flex-col justify-between overflow-hidden bg-[#191919] text-white">
        <video
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          poster="/hero-container.jpg"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center lg:object-[65%_center]"
        >
          <source src="/hero-video.mp4" type="video/mp4" />
        </video>

        {/* Directional Shadow Black contrast scrims */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#191919]/85 via-[#191919]/40 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#191919]/75 via-transparent to-[#191919]/35"
        />

        {/* Top Sub-Tagline */}
        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-[clamp(20px,4.5vw,64px)] pt-32 md:pt-40">
          <p className="max-w-xs text-[15px] font-medium leading-[1.45] text-white/95 drop-shadow-sm">
            Moving Your Business Forward,
            <br />
            One Delivery at a Time
          </p>
        </div>

        {/* Bottom Row: Display Headline */}
        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-[clamp(20px,4.5vw,64px)] pb-20 pt-12 lg:pb-28">
          <div className="max-w-3xl">
            <h1 className="font-headline text-[clamp(44px,6.2vw,88px)] font-bold leading-[0.98] tracking-[-0.03em] text-white text-balance drop-shadow-sm">
              Reliable
              <br />
              Logistics for a
              <br />
              Moving World
            </h1>
          </div>
        </div>
      </section>

      {/* ============================================================
        2 · GATEWAY / ABOUT INTRO + RED CONTAINERS CUTOUT
        ============================================================ */}
      <section className="relative overflow-hidden bg-white pt-[clamp(40px,4.5vw,64px)] text-[#191919]">
        <div className="relative z-10 mx-auto max-w-[1440px] px-[clamp(20px,4.5vw,64px)] text-center">
          <h2 className="mx-auto max-w-3xl font-headline text-[clamp(30px,4vw,50px)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#191919] text-balance">
            From First Mile To Final Destination, We Keep You Moving
          </h2>

          <p className="mx-auto mt-3.5 max-w-[60ch] text-[15px] leading-[1.58] text-[#5A5A5A]">
            Operating as a licensed Public Customs-Bonded Warehouse in Thiruvananthapuram, we give
            importers, customs brokers, and freight forwarders predictable storage and compliant cargo
            handover under the Indian Customs Act 1962.
          </p>

          <div className="mt-6">
            <OriginButton onClick={() => navigate('/about')}>
              <ArrowRight className="h-3.5 w-3.5" />
              <span>More About Us</span>
            </OriginButton>
          </div>
        </div>

        {/* Upper Container Portion Only — all 3 containers visible, lower wall clipped flush on #191919 */}
        <div className="pointer-events-none -mt-3 max-h-[190px] w-full overflow-hidden sm:-mt-5 sm:max-h-[260px] lg:-mt-6 lg:max-h-[340px]">
          <img
            src="/gorod-containers-strip.jpg"
            alt="Gorod Logistics warm red shipping containers"
            loading="lazy"
            className="block h-auto w-full -mt-[23%] mix-blend-multiply"
          />
        </div>
      </section>

      {/* ============================================================
        4 · SHADOW BLACK SERVICES SECTION (4-Card Grid)
        ============================================================ */}
      <section className="bg-[#191919] px-[clamp(20px,4.5vw,64px)] py-[clamp(64px,7vw,104px)] text-white">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <h2 className="max-w-2xl font-headline text-[clamp(32px,4.2vw,52px)] font-semibold leading-[1.1] tracking-[-0.025em] text-white text-balance">
              Reliable Logistics Built Around Your Business
            </h2>

            <Link
              to="/services"
              className="squircle tactile-press inline-flex shrink-0 items-center gap-2 self-start rounded-[12px] border border-white/25 px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-[#852929] hover:bg-[#852929] md:self-auto"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>All Services</span>
            </Link>
          </div>

          <div className="mt-14 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {serviceCards.map(({ icon: Icon, title, text, featured }) => (
              <Link
                key={title}
                to="/services"
                className={`squircle group flex min-h-[290px] flex-col justify-between rounded-[20px] p-7 transition-transform duration-200 ease-out hover:-translate-y-1 ${featured
                    ? 'bg-[#852929] text-white'
                    : 'border border-white/15 bg-[#222222] text-white hover:border-[#852929]'
                  }`}
              >
                <div>
                  <h3 className="font-headline text-[22px] font-semibold leading-[1.2] tracking-[-0.015em] text-white">
                    {title}
                  </h3>
                  <p
                    className={`mt-4 text-[14px] leading-[1.6] ${featured ? 'text-white/90' : 'text-[#C1C1C1]'
                      }`}
                  >
                    {text}
                  </p>
                </div>

                <div className="pt-8">
                  <div
                    className={`squircle inline-flex h-12 w-12 items-center justify-center rounded-[12px] transition-transform duration-200 ease-out group-hover:scale-105 ${featured
                        ? 'bg-[#191919] text-white'
                        : 'bg-[#852929] text-white'
                      }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
        5 · LIVE OPERATIONAL DESK & STATUTORY PIPELINE
        ============================================================ */}
      <section
        id="pipeline"
        className="scroll-mt-[110px] bg-[#F7F7F5] px-[clamp(20px,4.5vw,64px)] py-[clamp(64px,6.5vw,96px)] text-[#191919]"
      >
        <div className="mx-auto max-w-[1440px]">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.05fr] lg:items-center">
            <div>
              <h2 className="font-headline text-[clamp(32px,4vw,50px)] font-semibold leading-[1.1] tracking-[-0.025em] text-[#191919] text-balance">
                Cargo you can audit.
              </h2>
              <p className="mt-5 max-w-[58ch] text-[15px] leading-[1.6] text-[#5A5A5A]">
                The live desk console replays the statutory chain every consignment passes through on
                this floor — intake, weighment, custody, removal, dues, gate. Same sequence, same
                SOP references, same limits as the operational desk.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <a
                  href="/sop/GL-BWH-SOP-01.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="squircle tactile-press inline-flex items-center gap-2 rounded-[12px] bg-[#852929] px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white hover:bg-[#6E2020]"
                >
                  <span>Read SOP Manual</span>
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              </div>
            </div>

            <div className="concentric-outer w-full bg-[#191919] text-white shadow-layered-dark">
              <div className="concentric-inner p-2 sm:p-4">
                <LiveDeskSummary />
                <LiveDeskCard />
              </div>
            </div>
          </div>

          <ol className="mt-14 grid gap-5 md:grid-cols-3">
            {pipeline.map(({ number, sop, icon: Icon, title, text }) => (
              <li
                key={number}
                className="squircle group flex flex-col justify-between rounded-[20px] border border-[#D8D8D8] bg-white p-7 shadow-layered transition-transform duration-200 ease-out hover:-translate-y-0.5"
              >
                <div>
                  <div className="mb-7 flex items-center justify-between">
                    <div className="squircle flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#852929] text-white">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-[12px] font-bold tracking-widest text-[#5A5A5A] tabular-nums">
                      {number}
                    </span>
                  </div>
                  <h3 className="font-headline text-[22px] font-bold leading-[1.2] tracking-[-0.02em] text-[#191919]">
                    {title}
                  </h3>
                  <p className="mt-3 text-[14.5px] leading-[1.6] text-[#5A5A5A]">{text}</p>
                </div>

                <div className="mt-7 flex items-center justify-between gap-3 border-t border-[#D8D8D8] pt-4">
                  <span className="squircle inline-flex rounded-[8px] border border-[#D8D8D8] bg-[#F7F7F5] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#191919]">
                    {sop}
                  </span>
                  <a
                    href="/sop/GL-BWH-SOP-01.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#852929] transition-colors hover:text-[#6E2020]"
                  >
                    <span>View SOP</span>
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </a>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ============================================================
        6 · PUBLISHED RATES & FACILITY SPECS
        ============================================================ */}
      <section className="bg-white px-[clamp(20px,4.5vw,64px)] py-[clamp(64px,6.5vw,96px)] text-[#191919]">
        <div className="mx-auto max-w-[1440px] space-y-14">
          <div className="grid gap-12 border border-[#D8D8D8] bg-[#F8F8F8] p-[clamp(24px,4vw,56px)] lg:grid-cols-[1fr_1fr] lg:items-center">
            <div>
              <h2 className="font-headline text-[clamp(32px,4vw,50px)] font-semibold leading-[1.1] tracking-[-0.025em] text-[#191919] text-balance">
                Rates published. No surprises.
              </h2>
              <p className="mt-5 max-w-[460px] text-[15px] leading-[1.6] text-[#5A5A5A]">
                Public Bonded Warehouse Tariff, effective {TARIFFS.airCargo.effectiveDate}. Enter
                your weight and volume in the calculator for an instant estimate.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to="/tariffs/sea-cargo"
                  className="squircle tactile-press inline-flex h-[50px] items-center gap-3 rounded-[12px] bg-[#852929] px-6 text-[11px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#6E2020]"
                >
                  <span>Sea Cargo Calculator</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/tariffs/air-cargo"
                  className="squircle tactile-press inline-flex h-[50px] items-center gap-3 rounded-[12px] border border-[#191919]/25 bg-white px-6 text-[11px] font-bold uppercase tracking-[0.14em] text-[#191919] transition-colors hover:bg-[#191919] hover:text-white"
                >
                  <span>Air Cargo Tariff</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="border border-[#D8D8D8] bg-white p-6 shadow-layered">
              <div className="flex items-center justify-between border-b border-[#D8D8D8] pb-3">
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]">
                  Sample published rates
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTariffModalOpen(true)}
                    className="tactile-press inline-flex items-center gap-1.5 border border-[#D8D8D8] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#191919] hover:border-[#852929] hover:text-[#852929]"
                  >
                    <Maximize2 className="h-3 w-3" />
                    <span>Expand</span>
                  </button>
                  <span className="bg-[#852929] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white">
                    Confirmed tariff
                  </span>
                </div>
              </div>

              <TooltipGroup>
                <ul>
                  {rateRows.map(({ label, value, note }) => (
                    <li
                      key={label}
                      className="flex items-start justify-between gap-4 border-b border-[#D8D8D8] py-4 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <div className="text-[15px] font-bold text-[#191919]">{label}</div>
                        <div className="mt-1 font-mono text-[12px] text-[#5A5A5A]">{note}</div>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <div className="whitespace-nowrap font-mono text-[15px] font-bold tabular-nums text-[#852929]">
                          {value}
                        </div>
                        <SkipDelayTooltip content={`Bookmark ${label}`}>
                          <HeartPopButton label={`Save ${label}`} />
                        </SkipDelayTooltip>
                      </div>
                    </li>
                  ))}
                </ul>
              </TooltipGroup>

              <SmoothHeightDisclosure
                title="Statutory Tariff & GST Notes"
                className="mt-5"
              >
                Published rates are effective from {TARIFFS.airCargo.effectiveDate}. GST (18%) and
                statutory Customs officer supervision fees are billed separately as per actuals.
              </SmoothHeightDisclosure>

              <p className="mt-4 font-mono text-[12px] leading-[1.4] text-[#5A5A5A]">
                GST and statutory officer fees extra. Full schedules on the tariff pages.
              </p>
            </div>
          </div>

          {/* Facility Metrics Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {facilityStats.map(({ value, label }) => (
              <div
                key={label}
                className="border border-[#D8D8D8] bg-[#F8F8F8] p-6"
              >
                <div className="font-headline text-[32px] font-bold tabular-nums text-[#191919]">
                  {value}
                </div>
                <div className="mt-2 text-[13px] leading-[1.4] text-[#5A5A5A]">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
        7 · BOTTOM CTA BANNER
        ============================================================ */}
    <section className="bg-[#191919] px-[clamp(20px,4.5vw,64px)] py-[clamp(48px,5.5vw,80px)] text-white">
      <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-8 border border-white/15 bg-[#222222] p-[clamp(28px,4.5vw,56px)] md:flex-row md:items-center">
        <div>
          <h2 className="font-headline text-[clamp(28px,3.6vw,44px)] font-semibold leading-[1.1] tracking-[-0.02em] text-white text-balance">
            Talk to our Thiruvananthapuram logistics desk.
          </h2>
          <p className="mt-3 max-w-[54ch] text-[15px] leading-[1.6] text-[#C1C1C1]">
            Request customs-bonded bay allocation, air or sea tariff estimates, and clearance
            coordination directly with our operations team.
          </p>
        </div>
        <div className="w-full sm:w-[260px] shrink-0">
          <DepotOrderButton
            label="Send An Enquiry"
            doneLabel="Opening Desk"
            doneMessage="Opening Gorod Logistics enquiry desk."
            onOrder={() => {
              window.setTimeout(() => navigate('/contact'), 3900);
            }}
          />
        </div>
      </div>
    </section>

    {/* Progressive Disclosure Tariff Modal (Grows to screen + directional slide) */}
    <ExpandToScreenModal
      open={tariffModalOpen}
      onClose={() => setTariffModalOpen(false)}
      title="Public Customs-Bonded Warehouse Tariff"
      subtitle={`Effective ${TARIFFS.airCargo.effectiveDate} · Licence TRV1U001`}
    >
      <div className="space-y-4 text-sm">
        <div className="flex gap-2 border-b border-[#D8D8D8] pb-3">
          <button
            type="button"
            onClick={() => {
              setSlideDir('prev');
              setModalTab('sea');
            }}
            className={`tactile-press px-4 py-2 text-[11px] font-bold uppercase tracking-[0.14em] ${
              modalTab === 'sea' ? 'bg-[#852929] text-white' : 'bg-[#F2F2F2] text-[#191919]'
            }`}
          >
            <span>Send An Enquiry</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Progressive Disclosure Tariff Modal (Grows to screen + directional slide) */}
      <ExpandToScreenModal
        open={tariffModalOpen}
        onClose={() => setTariffModalOpen(false)}
        title="Public Customs-Bonded Warehouse Tariff"
        subtitle={`Effective ${TARIFFS.airCargo.effectiveDate} · Licence TRV1U001`}
      >
        <div className="space-y-4 text-sm">
          <div className="flex gap-2 border-b border-[#D8D8D8] pb-3">
            <button
              type="button"
              onClick={() => {
                setSlideDir('prev');
                setModalTab('sea');
              }}
              className={`tactile-press px-4 py-2 text-[11px] font-bold uppercase tracking-[0.14em] ${modalTab === 'sea' ? 'bg-[#852929] text-white' : 'bg-[#F2F2F2] text-[#191919]'
                }`}
            >
              Sea Cargo Schedule
            </button>
            <button
              type="button"
              onClick={() => {
                setSlideDir('next');
                setModalTab('air');
              }}
              className={`tactile-press px-4 py-2 text-[11px] font-bold uppercase tracking-[0.14em] ${modalTab === 'air' ? 'bg-[#852929] text-white' : 'bg-[#F2F2F2] text-[#191919]'
                }`}
            >
              Air Cargo Schedule
            </button>
          </div>

          <DirectionalSlidePanel direction={slideDir} panelKey={modalTab}>
            <div className="space-y-3">
              {rateRows
                .filter((_, i) => (modalTab === 'sea' ? i !== 1 : i !== 0))
                .map(({ label, value, note }) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-4 border border-[#D8D8D8] bg-[#F8F8F8] p-4"
                  >
                    <div>
                      <div className="font-bold text-[#191919]">{label}</div>
                      <div className="mt-0.5 font-mono text-xs text-[#5A5A5A]">{note}</div>
                    </div>
                    <div className="font-mono text-base font-bold tabular-nums text-[#852929]">
                      {value}
                    </div>
                  </div>
                ))}
            </div>
          </DirectionalSlidePanel>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/tariffs/sea-cargo"
              onClick={() => setTariffModalOpen(false)}
              className="tactile-press inline-flex items-center gap-2 bg-[#852929] px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white hover:bg-[#6E2020]"
            >
              Open Sea Calculator <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/tariffs/air-cargo"
              onClick={() => setTariffModalOpen(false)}
              className="tactile-press inline-flex items-center gap-2 border border-[#191919]/25 px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#191919] hover:bg-[#191919] hover:text-white"
            >
              Open Air Tariff <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </ExpandToScreenModal>

      {/* Floating Plus Quick-Actions Menu */}
      <div
        className="fixed z-40 right-5"
        style={{ bottom: 'max(20px, env(safe-area-inset-bottom))' }}
      >
        <PlusMenu
          label="Quick Dispatch"
          items={[
            { label: 'Sea Cargo Calculator', href: '/tariffs/sea-cargo' },
            { label: 'Air Cargo Tariff', href: '/tariffs/air-cargo' },
            { label: 'SOP Manual (PDF)', href: '/sop/GL-BWH-SOP-01.pdf', external: true },
            { label: 'CBW Staff Portal', href: '/login' },
          ]}
        />
      </div>
    </>
  );
};
