import React from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Clock3,
  FileDown,
  MapPin,
  Scale,
  ShieldCheck,
  Warehouse,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { SEO } from '../components/ui/SEO';
import { RoadBackground } from '../components/layout/RoadBackground';
import { BrochureFold } from '../components/BrochureFold';

const STATS = [
  {
    value: 'TRV1U001',
    label: 'CBW License',
    desc: 'Customs-bonded public warehouse',
    icon: ShieldCheck,
  },
  {
    value: '1:1',
    label: 'BOE Tracking',
    desc: 'Dedicated job per Bill of Entry',
    icon: Warehouse,
  },
  {
    value: '±5 kg',
    label: 'Scale Tolerance',
    desc: 'Calibrated arrival & dispatch checks',
    icon: Scale,
  },
  {
    value: '24/7',
    label: 'Gate & Custody',
    desc: 'Continuous security & cargo care',
    icon: Clock3,
  },
];

export const HomePage: React.FC = () => (
  <>
    <SEO
      title="Gorod Logistics | Freight, bonded warehousing and cargo care"
      description="Gorod Logistics delivers bonded warehousing, freight handling and cargo movement from Thiruvananthapuram."
    />

    {/* Seamless 4-slice continuous road background: hero -> 2 -> 3 -> Gorod warehouse */}
    <RoadBackground />

    {/* 1. HERO SECTION */}
    <section className="relative z-10 flex min-h-screen flex-col justify-end px-5 pb-16 pt-32 text-white sm:px-10 sm:pb-20 lg:px-16">
      <div className="mx-auto w-full max-w-[1440px]">
        <div className="max-w-4xl">
          <p className="mb-5 text-xs font-bold uppercase tracking-[0.22em] text-[#e6b8a2]">
            Gorod International Agency Pvt Ltd &middot; CBW TRV1U001
          </p>
          <h1 className="font-[Outfit] text-5xl font-extrabold leading-[0.95] tracking-[-0.04em] sm:text-7xl lg:text-[88px]">
            Cargo moves.<br />
            <em className="font-semibold text-[#e6b8a2]">Business flows.</em>
          </h1>
          <div className="mt-9 flex flex-col gap-7 border-t border-white/25 pt-6 sm:flex-row sm:items-end sm:justify-between">
            <p className="max-w-md text-sm leading-relaxed text-white/90 sm:text-base">
              Custom-bonded warehousing, air &amp; sea freight handling, and verified cargo movement from Thiruvananthapuram to every port.
            </p>
            <Link
              to="/contact"
              className="group inline-flex h-32 w-32 shrink-0 items-center justify-center rounded-full border border-white/75 bg-[#121214]/55 text-center text-xs font-bold uppercase tracking-[0.14em] backdrop-blur-md transition hover:border-[#852929] hover:bg-[#852929] sm:h-36 sm:w-36"
            >
              Start an<br />enquiry{' '}
              <ArrowDownRight className="ml-1 inline h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:translate-y-1" />
            </Link>
          </div>
        </div>
      </div>
    </section>

    {/* 2. ABOUT & OPERATIONAL STATS */}
    <section id="about" className="relative z-10 px-5 py-24 text-white sm:px-10 lg:px-16 lg:py-32">
      <div className="mx-auto max-w-[1360px]">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-end">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#e6b8a2]">
              01 / About Us
            </p>
            <h2 className="font-[Outfit] text-4xl font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-5xl">
              More than a warehouse.<br />
              <em className="font-semibold text-[#e6b8a2]">A smoother route.</em>
            </h2>
          </div>
          <p className="max-w-xl text-base leading-7 text-white/85">
            From receiving international cargo to Customs clearance and final dispatch, our team keeps every step documented, weighed, and on schedule.
          </p>
        </div>

        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STATS.map(({ value, label, desc, icon: Icon }) => (
            <div
              key={label}
              className="rounded-xl border border-white/15 bg-[#121214]/65 p-6 backdrop-blur-md transition hover:border-[#852929]/70 hover:bg-[#121214]/80"
            >
              <div className="flex items-center justify-between">
                <Icon className="h-6 w-6 text-[#e6b8a2]" />
                <span className="h-2 w-2 rounded-full bg-[#852929]" />
              </div>
              <div className="mt-5 font-[Outfit] text-3xl font-extrabold text-white">
                {value}
              </div>
              <div className="mt-1 text-xs font-bold uppercase tracking-[0.14em] text-[#e6b8a2]">
                {label}
              </div>
              <p className="mt-2 text-sm text-white/75">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* 3. SERVICES & INTERACTIVE 3-FOLD BROCHURE */}
    <section id="services" className="relative z-10 px-5 py-20 text-white sm:px-10 lg:px-16 lg:py-28">
      <div className="mx-auto max-w-[1360px]">
        <div className="mb-10 grid gap-8 lg:grid-cols-[1fr_1fr] lg:items-end">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#e6b8a2]">
              02 / Services Register
            </p>
            <h2 className="font-[Outfit] text-4xl font-extrabold leading-[1.03] tracking-[-0.03em] sm:text-5xl">
              Every consignment.<br />
              <em className="font-semibold text-[#e6b8a2]">Accounted for.</em>
            </h2>
          </div>

          <div className="flex flex-col items-start gap-4 lg:items-end lg:text-right">
            <p className="max-w-lg text-base leading-7 text-white/85">
              Explore our bonded warehousing, air &amp; sea freight handling, and Customs clearance services in the interactive brochure below.
            </p>
            <a
              href="/sop/GL-BWH-SOP-01.pdf"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#121214]/70 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-white backdrop-blur-md transition hover:border-[#852929] hover:bg-[#852929]"
            >
              <FileDown size={16} />
              <span>Download Facility SOP</span>
            </a>
          </div>
        </div>

        <BrochureFold />
      </div>
    </section>

    {/* 4. STRATEGIC BASE & DIRECT ENQUIRY STRIP (leads right into Warehouse Footer) */}
    <section className="relative z-10 px-5 pb-20 pt-14 text-white sm:px-10 lg:px-16">
      <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-8 rounded-2xl border border-white/15 bg-[#121214]/70 p-8 backdrop-blur-md md:flex-row md:items-center lg:p-12">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#e6b8a2]">
            <MapPin className="h-4 w-4" />
            <span>Valiyathura, Thiruvananthapuram &middot; Bond No. 2002591018</span>
          </div>
          <h2 className="mt-3 font-[Outfit] text-3xl font-extrabold tracking-tight sm:text-5xl">
            Ready to move cargo through{' '}
            <em className="font-semibold text-[#e6b8a2]">Gorod Logistics?</em>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/facilities"
            className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-white transition hover:bg-white hover:text-[#191919]"
          >
            <span>Facilities</span>
          </Link>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 rounded-full bg-[#852929] px-6 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-white transition hover:bg-[#6e2020]"
          >
            <span>Send an enquiry</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  </>
);
