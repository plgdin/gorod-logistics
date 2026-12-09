import React from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Clock3,
  FileCheck2,
  Lock,
  PackageCheck,
  Scale,
  ShieldCheck,
  ShipWheel,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { SEO } from '../components/ui/SEO';
import { LiveDeskCard, LiveDeskSummary } from '../features/livedesk/LiveDeskCard';
import { TARIFFS } from '../data/tariffs';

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

export const HomePage: React.FC = () => (
  <>
    <SEO
      title="Gorod Logistics | Reliable Logistics & Customs-Bonded Cargo"
      description="Customs-bonded warehousing and freight from Thiruvananthapuram — every kilo, BOE and gatepass accounted for. Licensed public CBW TRV1U001."
    />

    {/* ============================================================
        1 · HERO — Full-bleed Gorod Container + Light Red Stat Card
        ============================================================ */}
    <section className="relative flex min-h-[680px] lg:min-h-[820px] flex-col justify-between overflow-hidden bg-[#191919] text-white">
      <img
        src="/hero-container.jpg"
        alt="Gorod Logistics shipping container suspended by crane against blue sky"
        loading="eager"
        fetchPriority="high"
        className="absolute inset-0 h-full w-full object-cover object-center lg:object-[65%_center]"
      />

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

      {/* Bottom Row: Display Headline + Light Red Stat/CTA Card */}
      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-[clamp(20px,4.5vw,64px)] pb-12 pt-16 lg:pb-16">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <h1 className="font-headline text-[clamp(44px,6.2vw,88px)] font-bold leading-[0.98] tracking-[-0.03em] text-white text-balance drop-shadow-sm">
              Reliable
              <br />
              Logistics for a
              <br />
              Moving World
            </h1>
          </div>

          {/* Floating Light Red Card */}
          <div className="w-full sm:w-[310px] shrink-0 bg-[#852929] p-7 text-white shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
            <div className="font-headline text-[48px] font-bold leading-none tracking-[-0.03em] tabular-nums">
              24/7
            </div>
            <p className="mt-3 text-[14px] font-medium leading-[1.45] text-white/90">
              Customs-Supervised Bonded Operations · Licence TRV1U001
            </p>
            <Link
              to="/contact"
              className="mt-7 flex w-full items-center justify-center gap-2 border border-white/45 px-5 py-3 text-[11px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-white hover:text-[#852929]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>Get In Touch</span>
            </Link>
          </div>
        </div>
      </div>
    </section>

    {/* ============================================================
        2 · SPLIT 2-COLUMN SUB-HERO BAR
        ============================================================ */}
    <section className="border-b border-[#D8D8D8] bg-white text-[#191919]">
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 divide-y divide-[#D8D8D8] md:grid-cols-2 md:divide-x md:divide-y-0">
        <Link
          to="/tariffs/air-cargo"
          className="flex items-center justify-center px-6 py-6 text-center text-[11px] font-bold uppercase tracking-[0.16em] text-[#191919] transition-colors hover:bg-[#F7F7F5] hover:text-[#852929]"
        >
          Global Freight &amp; Customs Bonding
        </Link>
        <Link
          to="/facilities"
          className="flex items-center justify-center px-6 py-6 text-center text-[11px] font-bold uppercase tracking-[0.16em] text-[#191919] transition-colors hover:bg-[#F7F7F5] hover:text-[#852929]"
        >
          Warehousing &amp; Distribution
        </Link>
      </div>
    </section>

    {/* ============================================================
        3 · GATEWAY / ABOUT INTRO + RED CONTAINERS CUTOUT
        ============================================================ */}
    <section className="bg-white pt-[clamp(64px,7vw,108px)] text-[#191919]">
      <div className="mx-auto max-w-[1440px] px-[clamp(20px,4.5vw,64px)] text-center">
        <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]">
          <span className="inline-block h-2 w-2 bg-[#852929]" />
          Your Gateway To Global Shipping
        </p>

        <h2 className="mx-auto mt-4 max-w-3xl font-headline text-[clamp(32px,4.2vw,54px)] font-semibold leading-[1.1] tracking-[-0.025em] text-[#191919] text-balance">
          From First Mile To Final Destination, We Keep You Moving
        </h2>

        <p className="mx-auto mt-5 max-w-[60ch] text-[15px] leading-[1.6] text-[#5A5A5A]">
          Operating as a licensed Public Customs-Bonded Warehouse in Thiruvananthapuram, we give
          importers, customs brokers, and freight forwarders predictable storage and compliant cargo
          handover under the Indian Customs Act 1962.
        </p>

        <div className="mt-8">
          <Link
            to="/about"
            className="inline-flex items-center gap-2 border border-[#191919]/30 px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#191919] transition-colors hover:border-[#852929] hover:bg-[#852929] hover:text-white"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>More About Us</span>
          </Link>
        </div>
      </div>

      {/* Full-width Light Red Gorod Shipping Containers Cutout sitting flush on #191919 */}
      <div className="mx-auto mt-8 max-w-[1600px] overflow-hidden">
        <img
          src="/gorod-containers-strip.jpg"
          alt="Gorod Logistics warm red shipping containers"
          loading="lazy"
          className="block w-full h-[220px] sm:h-[300px] lg:h-[380px] object-cover object-bottom mix-blend-multiply"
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
            className="inline-flex shrink-0 items-center gap-2 self-start border border-white/25 px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-[#852929] hover:bg-[#852929] md:self-auto"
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
              className={`group flex min-h-[290px] flex-col justify-between p-7 transition-transform duration-200 ease-out hover:-translate-y-1 ${
                featured
                  ? 'bg-[#852929] text-white'
                  : 'border border-white/15 bg-[#222222] text-white hover:border-[#852929]'
              }`}
            >
              <div>
                <h3 className="font-headline text-[22px] font-semibold leading-[1.2] tracking-[-0.015em] text-white">
                  {title}
                </h3>
                <p
                  className={`mt-4 text-[14px] leading-[1.6] ${
                    featured ? 'text-white/90' : 'text-[#C1C1C1]'
                  }`}
                >
                  {text}
                </p>
              </div>

              <div className="pt-8">
                <div
                  className={`inline-flex h-12 w-12 items-center justify-center transition-transform duration-200 ease-out group-hover:scale-105 ${
                    featured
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
                className="inline-flex items-center gap-2 bg-[#852929] px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#6E2020]"
              >
                <span>Read SOP Manual</span>
                <ArrowUpRight className="h-4 w-4" />
              </a>
              <span className="inline-flex items-center gap-2 font-mono text-[12px] text-[#5A5A5A]">
                <ShieldCheck className="h-4 w-4 text-[#852929]" />
                Public CBW · TRV1U001
              </span>
            </div>
          </div>

          <div className="w-full rounded-[14px] bg-[#191919] p-3 sm:p-5 text-white shadow-[0_20px_50px_rgba(25,25,25,0.18)]">
            <LiveDeskSummary />
            <LiveDeskCard />
          </div>
        </div>

        <ol className="mt-16 grid border-t border-[#D8D8D8] md:grid-cols-3">
          {pipeline.map(({ number, sop, icon: Icon, title, text }) => (
            <li
              key={number}
              className="group border-b border-[#D8D8D8] py-9 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0"
            >
              <div className="mb-8 flex items-start justify-between">
                <div className="flex h-10 w-10 items-center justify-center bg-[#852929] text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="font-mono text-[12px] font-semibold tracking-widest text-[#5A5A5A]">
                  {number}
                </span>
              </div>
              <h3 className="font-headline text-[22px] font-bold leading-[1.2] tracking-[-0.02em] text-[#191919]">
                {title}
              </h3>
              <p className="mt-3 max-w-xs text-[15px] leading-[1.6] text-[#5A5A5A]">{text}</p>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <span className="inline-flex border border-[#D8D8D8] bg-white px-2.5 py-0.5 font-mono text-[12px] font-semibold text-[#191919]">
                  {sop}
                </span>
                <a
                  href="/sop/GL-BWH-SOP-01.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#852929] transition-colors hover:text-[#6E2020]"
                >
                  View SOP
                  <ArrowUpRight className="h-3.5 w-3.5" />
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
                className="inline-flex h-[50px] items-center gap-3 bg-[#852929] px-6 text-[11px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#6E2020]"
              >
                <span>Sea Cargo Calculator</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link
                to="/tariffs/air-cargo"
                className="inline-flex h-[50px] items-center gap-3 border border-[#191919]/25 bg-white px-6 text-[11px] font-bold uppercase tracking-[0.14em] text-[#191919] transition-colors hover:bg-[#191919] hover:text-white"
              >
                <span>Air Cargo Tariff</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="border border-[#D8D8D8] bg-white p-6">
            <div className="flex items-center justify-between border-b border-[#D8D8D8] pb-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]">
                Sample published rates
              </span>
              <span className="bg-[#852929] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white">
                Confirmed tariff
              </span>
            </div>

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
                  <div className="shrink-0 whitespace-nowrap font-mono text-[15px] font-bold tabular-nums text-[#852929]">
                    {value}
                  </div>
                </li>
              ))}
            </ul>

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
        <Link
          to="/contact"
          className="inline-flex h-[52px] shrink-0 items-center gap-3 bg-[#852929] px-7 text-[11px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#6E2020]"
        >
          <span>Send An Enquiry</span>
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  </>
);
