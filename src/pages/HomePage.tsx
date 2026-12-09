import React from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  Clock3,
  Container,
  FileCheck2,
  Lock,
  Scale,
  ShipWheel,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { SEO } from '../components/ui/SEO';
import { LiveDeskCard, LiveDeskSummary } from '../features/livedesk/LiveDeskCard';
import { TARIFFS } from '../data/tariffs';

const capabilities = [
  {
    icon: Container,
    number: '01',
    title: 'Bonded warehousing',
    text: 'Secure customs-bonded space for cargo awaiting clearance.',
  },
  {
    icon: ShipWheel,
    number: '02',
    title: 'Sea freight',
    text: 'Container receiving, handling and covered storage.',
  },
  {
    icon: Truck,
    number: '03',
    title: 'Cargo movement',
    text: 'Coordinated inland transfers and last-mile handover.',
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
      title="Gorod Logistics | Freight, bonded warehousing and cargo care"
      description="Customs-bonded warehousing and freight from Thiruvananthapuram — every kilo, BOE and gatepass accounted for. Licensed public CBW TRV1U001."
    />

    {/* ============================================================
        1 · HERO — the Live Desk (no image, no video: the console is
        the hero, so LCP stays the H1 text)
        ============================================================ */}
    <section className="relative isolate overflow-hidden bg-[#191919] text-white">
      {/* restrained console backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          maskImage: 'radial-gradient(120% 90% at 70% 40%, #000 20%, transparent 78%)',
          WebkitMaskImage: 'radial-gradient(120% 90% at 70% 40%, #000 20%, transparent 78%)',
        }}
      />

      <div className="relative mx-auto flex max-w-[1440px] flex-col px-[clamp(20px,4.5vw,64px)] pb-[clamp(40px,5vw,72px)] pt-[132px] md:pt-[152px] lg:min-h-[760px] lg:justify-end">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.02fr] lg:items-end lg:gap-14">
          {/* copy */}
          <div>
            <p className="mb-6 text-[11px] font-bold uppercase tracking-[0.16em] text-[#C96A6A]">
              Customs-bonded warehouse · Licence TRV1U001
            </p>

            <h1 className="font-display text-[clamp(30px,4.3vw,72px)] font-bold uppercase leading-[1.05] tracking-[-0.01em]">
              Cargo you can
              <br />
              <em className="not-italic text-[#C96A6A]">audit.</em>
            </h1>

            <div className="mt-9 border-t border-white/25 pt-6">
              <p className="max-w-[520px] text-[15px] leading-[1.58] text-white/85">
                Customs-bonded warehousing and freight from Thiruvananthapuram — every kilo,
                BOE and gatepass accounted for.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/contact"
                  className="group inline-flex h-[52px] items-center gap-3 rounded-full border border-white/25 bg-white/[0.08] px-7 text-[11px] font-bold uppercase tracking-[0.16em] backdrop-blur-[8px] transition hover:border-[#852929] hover:bg-[#852929]"
                >
                  Start an enquiry
                  <ArrowDownRight className="h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:translate-y-1" />
                </Link>

                <a
                  href="#pipeline"
                  className="inline-flex h-[52px] items-center gap-2 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-white/70 transition-colors hover:text-white"
                >
                  See how it works ↓
                </a>
              </div>

              <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[12px] text-[#C1C1C1]">
                <li>Customs Act 1962</li>
                <li>Public CBW · TRV1U001</li>
                <li>Thiruvananthapuram, Kerala</li>
              </ul>
            </div>
          </div>

          {/* the console */}
          <div className="w-full">
            <LiveDeskSummary />
            <LiveDeskCard />
          </div>
        </div>
      </div>
    </section>

    {/* ============================================================
        2 · WHAT YOU'RE LOOKING AT
        ============================================================ */}
    <section
      id="pipeline"
      className="scroll-mt-[110px] bg-white px-[clamp(20px,4.5vw,64px)] py-[clamp(40px,5vw,72px)]"
    >
      <div className="mx-auto grid max-w-[1420px] gap-12 lg:grid-cols-[1fr_1.15fr] lg:items-end">
        <div>
          <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929]">
            01 / What you're looking at
          </p>
          <h2 className="font-headline text-[clamp(38px,4.4vw,62px)] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#191919]">
            This is not a mock-up.
            <br />
            <em className="font-bold text-[#852929]">It's the workflow.</em>
          </h2>
        </div>
        <p className="max-w-[580px] text-[15px] leading-[1.58] text-[#5A5A5A]">
          The console above replays the statutory chain every consignment passes through on
          this floor — intake, weighment, custody, removal, dues, gate. Same sequence, same
          references, same limits as the operational desk.
        </p>
      </div>

      <ol className="mx-auto mt-14 grid max-w-[1420px] border-t border-[#D8D8D8] md:grid-cols-3">
        {pipeline.map(({ number, sop, icon: Icon, title, text }) => (
          <li
            key={number}
            className="group border-b border-[#D8D8D8] py-9 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0"
          >
            <div className="mb-10 flex items-start justify-between text-[#852929]">
              <Icon className="h-7 w-7 stroke-[1.5]" />
              <span className="font-mono text-[12px] font-semibold tracking-widest text-[#5A5A5A]">
                {number}
              </span>
            </div>
            <h3 className="font-headline text-[26px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#191919]">
              {title}
            </h3>
            <p className="mt-3 max-w-xs text-[15px] leading-[1.58] text-[#5A5A5A]">{text}</p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <span className="inline-flex rounded-[4px] border border-[#D8D8D8] bg-[#F2F2F2] px-2.5 py-0.5 font-mono text-[12px] font-semibold text-[#191919]">
                {sop}
              </span>
              <a
                href="/sop/GL-BWH-SOP-01.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929] transition-colors hover:text-[#6E2020]"
              >
                Read the SOP manual
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
              </a>
            </div>
          </li>
        ))}
      </ol>
    </section>

    {/* ============================================================
        3 · SERVICES
        ============================================================ */}
    <section className="bg-[#F7F7F5] px-[clamp(20px,4.5vw,64px)] py-[clamp(40px,5vw,72px)]">
      <div className="mx-auto max-w-[1420px]">
        <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929]">
          02 / Services
        </p>
        <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:items-end">
          <h2 className="font-headline text-[clamp(38px,4.4vw,62px)] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#191919]">
            More than a warehouse.
            <br />
            <em className="font-bold text-[#852929]">A smoother route.</em>
          </h2>
          <p className="max-w-[580px] text-[15px] leading-[1.58] text-[#5A5A5A]">
            From receiving international cargo to customs clearance and onward movement, our
            people keep each step visible, compliant and under control.
          </p>
        </div>

        <div className="mt-14 grid border-t border-[#D8D8D8] md:grid-cols-3">
          {capabilities.map(({ icon: Icon, number, title, text }) => (
            <article
              key={number}
              className="group border-b border-[#D8D8D8] py-9 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0"
            >
              <div className="mb-10 flex items-start justify-between text-[#852929]">
                <Icon className="h-7 w-7 stroke-[1.5]" />
                <span className="font-mono text-[12px] font-semibold tracking-widest text-[#5A5A5A]">
                  {number}
                </span>
              </div>
              <h3 className="font-headline text-[26px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#191919]">
                {title}
              </h3>
              <p className="mt-3 max-w-xs text-[15px] leading-[1.58] text-[#5A5A5A]">{text}</p>
              <Link
                to="/services"
                className="mt-7 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929] transition-colors hover:text-[#6E2020]"
              >
                Explore service
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>

    {/* ============================================================
        4 · PUBLISHED RATES — link out, no inline calculator
        ============================================================ */}
    <section className="bg-white px-[clamp(20px,4.5vw,64px)] py-[clamp(40px,5vw,72px)]">
      <div className="mx-auto grid max-w-[1420px] gap-12 rounded-[clamp(20px,2.5vw,32px)] border border-[#D8D8D8] bg-[#F8F8F8] p-[clamp(24px,4vw,56px)] lg:grid-cols-[1fr_1fr] lg:items-center">
        <div>
          <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929]">
            03 / Published rates
          </p>
          <h2 className="font-headline text-[clamp(38px,4.4vw,62px)] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#191919]">
            Rates published.
            <br />
            <em className="font-bold text-[#852929]">No surprises.</em>
          </h2>
          <p className="mt-6 max-w-[460px] text-[15px] leading-[1.58] text-[#5A5A5A]">
            Public Bonded Warehouse Tariff, effective {TARIFFS.airCargo.effectiveDate}. Enter
            your weight and volume in the calculator for an instant estimate.
          </p>

          <Link
            to="/tariffs/sea-cargo"
            className="mt-8 inline-flex h-[52px] items-center gap-3 rounded-[9px] bg-[#852929] px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-white transition hover:bg-[#6E2020]"
          >
            Open the rate calculator
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="rounded-[14px] border border-[#D8D8D8] bg-white p-6">
          <div className="flex items-center justify-between border-b border-[#D8D8D8] pb-3">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]">
              Sample published rates
            </span>
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#852929]">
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
    </section>

    {/* ============================================================
        5 · FACILITY — TODO: replace Unsplash placeholders with real
        facility photography (public/ ships no images today)
        ============================================================ */}
    <section className="bg-[#F7F7F5] px-[clamp(20px,4.5vw,64px)] py-[clamp(40px,5vw,72px)]">
      <div className="mx-auto grid max-w-[1420px] gap-12 lg:grid-cols-[1.1fr_.9fr] lg:items-center">
        {/* TODO: replace with facility photography */}
        <div className="relative min-h-[360px] overflow-hidden rounded-[14px] bg-[#191919]">
          <div
            className="absolute inset-0 bg-[linear-gradient(125deg,rgba(25,25,25,.2),rgba(25,25,25,.68)),url('https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1200&q=80')] bg-cover bg-center"
            role="img"
            aria-label="Covered bonded warehouse floor with palletised cargo"
          />
          <div className="absolute bottom-5 left-5 right-5 flex items-center gap-3 border-t border-white/25 pt-4 font-mono text-[12px] text-white">
            <Boxes className="h-5 w-5 text-[#C96A6A]" /> Customs-bonded public warehouse · TRV1U001
          </div>
        </div>

        <div>
          <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929]">
            04 / The facility
          </p>
          <h2 className="font-headline text-[clamp(38px,4.4vw,62px)] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#191919]">
            A real warehouse.
            <br />
            <em className="font-bold text-[#852929]">Not a desk.</em>
          </h2>

          <div className="mt-8 grid grid-cols-2 gap-3">
            {facilityStats.map(({ value, label }) => (
              <div
                key={label}
                className="rounded-[11px] border border-[#D8D8D8] bg-white px-4 py-3.5"
              >
                <div className="font-mono text-[22px] font-extrabold tabular-nums text-[#191919]">
                  {value}
                </div>
                <div className="mt-1 text-[12px] leading-[1.4] text-[#5A5A5A]">{label}</div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to="/facilities"
              className="inline-flex h-[52px] items-center gap-3 rounded-[9px] bg-[#852929] px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-white transition hover:bg-[#6E2020]"
            >
              Inspect the facility
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            <span className="inline-flex items-center gap-2 font-mono text-[12px] text-[#5A5A5A]">
              <Clock3 className="h-4 w-4 text-[#852929]" /> Round-the-clock customs supervision
            </span>
          </div>
        </div>
      </div>
    </section>

    {/* ============================================================
        6 · ENQUIRY
        ============================================================ */}
    <section className="bg-[#191919] px-[clamp(20px,4.5vw,64px)] py-[clamp(40px,5vw,72px)] text-white">
      <div className="mx-auto flex max-w-[1420px] flex-col items-start justify-between gap-12 rounded-[clamp(20px,2.5vw,32px)] border border-white/25 bg-white/[0.08] p-[clamp(28px,4.5vw,64px)] backdrop-blur-[8px] md:flex-row md:items-end">
        <div>
          <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#C96A6A]">
            05 / Contact
          </p>
          <h2 className="font-headline text-[clamp(38px,4.4vw,62px)] font-extrabold leading-[1.08] tracking-[-0.025em]">
            Talk to our
            <br />
            <em className="font-bold text-[#C96A6A]">logistics team.</em>
          </h2>
        </div>
        <Link
          to="/contact"
          className="group inline-flex h-[50px] items-center gap-3 rounded-[9px] bg-white px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929] transition hover:bg-[#F4E9E9]"
        >
          Send an enquiry
          <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </Link>
      </div>
    </section>
  </>
);
