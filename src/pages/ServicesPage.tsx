import React from 'react';
import { Link } from 'react-router-dom';
import {
  Plane,
  Ship,
  Truck,
  FileText,
  Layers,
  ArrowRight,
  Info,
} from 'lucide-react';
import { SEO } from '../components/ui/SEO';
import { PageHeader } from '../components/ui/PageHeader';

export const ServicesPage: React.FC = () => {
  return (
    <>
      <SEO
        title="Customs-Bonded Logistics &amp; Warehousing Services"
        description="Comprehensive bonded warehousing, air cargo, sea freight, cargo handling, and part-delivery services in Thiruvananthapuram, Kerala."
      />

      <PageHeader
        badge="Operations &amp; Solutions"
        title="Customs-Bonded Logistics &amp; Warehousing Services"
        description="Full-spectrum bonded storage and freight support for importers, customs brokers, and international freight forwarders in Thiruvananthapuram, Kerala."
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Services' },
        ]}
        action={
          <Link
            to="/contact"
            className="inline-flex h-[52px] items-center gap-2 px-6 rounded-[9px] bg-[#852929] hover:bg-[#6E2020] text-white font-bold text-[11px] uppercase tracking-[0.16em] transition-colors"
          >
            <span>Request Service Proposal</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        }
      />

      <div className="max-w-[1440px] mx-auto px-[clamp(20px,4.5vw,64px)] py-[clamp(40px,5vw,72px)] space-y-16">
        {/* Service Classification Notice */}
        <div className="p-5 bg-[#F4E9E9] rounded-[11px] border border-[#852929]/30 text-[#191919] text-xs flex items-start gap-3">
          <Info className="w-5 h-5 text-[#852929] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-sm text-[#191919]">Service Classification &amp; Publication Status</div>
            <p className="leading-relaxed text-[#5A5A5A]">
              Services marked with <span className="font-bold text-[#852929] bg-white border border-[#852929]/30 px-1.5 py-0.5 rounded-[4px]">CONFIRMED TARIFF</span> correspond directly to the published Public Bonded Warehouse Tariff schedules effective 1 May 2026. Services marked <span className="font-bold text-[#191919] bg-[#F2F2F2] border border-[#D8D8D8] px-1.5 py-0.5 rounded-[4px]">QUOTED ON REQUEST</span> require preliminary operational assessment before quotation.
            </p>
          </div>
        </div>

        {/* Confirmed Services Section */}
        <div className="space-y-8">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929] mb-2 block">
              01 / CORE PUBLISHED TARIFFS
            </span>
            <h2 className="font-headline text-[clamp(30px,3.8vw,48px)] font-extrabold text-[#191919] tracking-[-0.025em]">
              Confirmed Customs-Bonded Services
            </h2>
            <p className="text-[15px] text-[#5A5A5A] mt-2">
              Directly backed by the official published tariff schedules (Effective 1 May 2026).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Service 1: Air Cargo */}
            <div className="bg-white rounded-[14px] border border-[#D8D8D8] p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="p-2.5 bg-[#F4E9E9] text-[#852929] rounded-[9px]">
                    <Plane className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-bold text-[#852929] bg-[#F4E9E9] border border-[#852929]/30 px-2.5 py-0.5 rounded-[4px] uppercase tracking-[0.12em]">
                    CONFIRMED TARIFF
                  </span>
                </div>
                <h3 className="font-headline text-[22px] font-extrabold text-[#191919] tracking-[-0.02em]">
                  Air Cargo Bonded Warehousing
                </h3>
                <p className="text-[15px] text-[#5A5A5A] leading-[1.58]">
                  Consignment-based intake, secure holding, and clearance processing for international air freight shipments arriving via air cargo networks.
                </p>
                <div className="pt-2 text-xs text-[#191919] space-y-1 font-mono bg-[#F8F8F8] p-3.5 rounded-[9px] border border-[#D8D8D8]">
                  <div>&bull; Bonding: ₹1/kg (Min ₹1,000)</div>
                  <div>&bull; De-bonding: ₹1/kg (Min ₹1,000)</div>
                  <div>&bull; Storage: ₹4/kg/week (Min ₹1,000; min 1 week)</div>
                  <div>&bull; Special Cargo: +30% surcharge</div>
                </div>
              </div>
              <Link
                to="/tariffs/air-cargo"
                className="pt-4 border-t border-[#D8D8D8] inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929] hover:text-[#6E2020]"
              >
                View Air Cargo Tariff &amp; Rates <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Service 2: Sea Cargo */}
            <div className="bg-white rounded-[14px] border border-[#D8D8D8] p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="p-2.5 bg-[#F2F2F2] text-[#191919] rounded-[9px]">
                    <Ship className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-bold text-[#852929] bg-[#F4E9E9] border border-[#852929]/30 px-2.5 py-0.5 rounded-[4px] uppercase tracking-[0.12em]">
                    CONFIRMED TARIFF
                  </span>
                </div>
                <h3 className="font-headline text-[22px] font-extrabold text-[#191919] tracking-[-0.02em]">
                  Sea Cargo Covered Bonded Storage
                </h3>
                <p className="text-[15px] text-[#5A5A5A] leading-[1.58]">
                  Dedicated covered floor and bay allocations for FCL/LCL sea freight consignments. Square-metre billing designed for container unstuffing and storage.
                </p>
                <div className="pt-2 text-xs text-[#191919] space-y-1 font-mono bg-[#F8F8F8] p-3.5 rounded-[9px] border border-[#D8D8D8]">
                  <div>&bull; Covered Storage: ₹150/m²/week (Min 4 weeks)</div>
                  <div>&bull; 20-Foot Allocation: Min 20 m²</div>
                  <div>&bull; 40-Foot Allocation: Min 40 m²</div>
                </div>
              </div>
              <Link
                to="/tariffs/sea-cargo"
                className="pt-4 border-t border-[#D8D8D8] inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929] hover:text-[#6E2020]"
              >
                View Sea Cargo Tariff &amp; Rates <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Service 3: Material Handling */}
            <div className="bg-white rounded-[14px] border border-[#D8D8D8] p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="p-2.5 bg-[#F4E9E9] text-[#852929] rounded-[9px]">
                    <Truck className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-bold text-[#852929] bg-[#F4E9E9] border border-[#852929]/30 px-2.5 py-0.5 rounded-[4px] uppercase tracking-[0.12em]">
                    CONFIRMED TARIFF
                  </span>
                </div>
                <h3 className="font-headline text-[22px] font-extrabold text-[#191919] tracking-[-0.02em]">
                  Inward &amp; Outward Cargo Handling
                </h3>
                <p className="text-[15px] text-[#5A5A5A] leading-[1.58]">
                  Comprehensive offloading, staging, pallet positioning, and outward loading using 3 MT industrial forklifts or manual labour.
                </p>
                <div className="pt-2 text-xs text-[#191919] space-y-1 font-mono bg-[#F8F8F8] p-3.5 rounded-[9px] border border-[#D8D8D8]">
                  <div>&bull; Air Handling: ₹4/kg (Min ₹1,000)</div>
                  <div>&bull; Sea 20ft: ₹4,000 (3 MT Forklift) / ₹2,500 manual</div>
                  <div>&bull; Sea 40ft: ₹5,000 (3 MT Forklift) / ₹3,500 manual</div>
                </div>
              </div>
              <Link
                to="/facilities"
                className="pt-4 border-t border-[#D8D8D8] inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929] hover:text-[#6E2020]"
              >
                Inspect Equipment &amp; Capabilities <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Service 4: Part Delivery */}
            <div className="bg-white rounded-[14px] border border-[#D8D8D8] p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="p-2.5 bg-[#F2F2F2] text-[#191919] rounded-[9px]">
                    <Layers className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-bold text-[#852929] bg-[#F4E9E9] border border-[#852929]/30 px-2.5 py-0.5 rounded-[4px] uppercase tracking-[0.12em]">
                    CONFIRMED TARIFF
                  </span>
                </div>
                <h3 className="font-headline text-[22px] font-extrabold text-[#191919] tracking-[-0.02em]">
                  Part Delivery Staging &amp; Handover
                </h3>
                <p className="text-[15px] text-[#5A5A5A] leading-[1.58]">
                  Physical segregation of bonded consignments to facilitate partial customs clearances under Section 68 (ex-bond Bill of Entry).
                </p>
                <div className="pt-2 text-xs text-[#191919] space-y-1 font-mono bg-[#F8F8F8] p-3.5 rounded-[9px] border border-[#D8D8D8]">
                  <div>&bull; Air Part Delivery: ₹2/kg (Min ₹500)</div>
                  <div>&bull; Sea Part Delivery: ₹500 manual / ₹750 mechanical</div>
                </div>
              </div>
              <Link
                to="/tariffs/air-cargo"
                className="pt-4 border-t border-[#D8D8D8] inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929] hover:text-[#6E2020]"
              >
                Calculate Part Delivery Charges <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>

        {/* On-Demand & Value-Added Services */}
        <div className="space-y-8">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A] mb-2 block">
              02 / QUOTED UPON REQUEST
            </span>
            <h2 className="font-headline text-[clamp(30px,3.8vw,48px)] font-extrabold text-[#191919] tracking-[-0.025em]">
              Value-Added &amp; Transportation Services
            </h2>
            <p className="text-[15px] text-[#5A5A5A] mt-2">
              Commercial services quoted individually on operational assessment.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-[#F7F7F5] rounded-[11px] p-6 border border-[#D8D8D8] space-y-3">
              <div className="flex items-center justify-between">
                <Truck className="w-5 h-5 text-[#191919]" />
                <span className="text-[10px] font-bold text-[#5A5A5A] bg-white border border-[#D8D8D8] px-2 py-0.5 rounded-[4px] uppercase tracking-[0.12em]">
                  QUOTED ON REQUEST
                </span>
              </div>
              <h3 className="font-headline font-bold text-lg text-[#191919]">Bonded Transportation</h3>
              <p className="text-[14px] text-[#5A5A5A] leading-[1.58]">
                Dedicated container trucking and sealed vehicle cartage from port/airport cargo complexes to our bonded facility in Thiruvananthapuram under customs transit permission.
              </p>
            </div>

            <div className="bg-[#F7F7F5] rounded-[11px] p-6 border border-[#D8D8D8] space-y-3">
              <div className="flex items-center justify-between">
                <Layers className="w-5 h-5 text-[#191919]" />
                <span className="text-[10px] font-bold text-[#5A5A5A] bg-white border border-[#D8D8D8] px-2 py-0.5 rounded-[4px] uppercase tracking-[0.12em]">
                  QUOTED ON REQUEST
                </span>
              </div>
              <h3 className="font-headline font-bold text-lg text-[#191919]">Palletization &amp; Re-Packaging</h3>
              <p className="text-[14px] text-[#5A5A5A] leading-[1.58]">
                Repacking, industrial strapping, shrink-wrapping, and wooden crating for fragile or export/domestic distribution staging.
              </p>
            </div>

            <div className="bg-[#F7F7F5] rounded-[11px] p-6 border border-[#D8D8D8] space-y-3">
              <div className="flex items-center justify-between">
                <FileText className="w-5 h-5 text-[#191919]" />
                <span className="text-[10px] font-bold text-[#5A5A5A] bg-white border border-[#D8D8D8] px-2 py-0.5 rounded-[4px] uppercase tracking-[0.12em]">
                  QUOTED ON REQUEST
                </span>
              </div>
              <h3 className="font-headline font-bold text-lg text-[#191919]">Customs Examination Assistance</h3>
              <p className="text-[14px] text-[#5A5A5A] leading-[1.58]">
                Staging cargo for customs appraisers, sample drawing, customs officer escorts, and customs overtime coordination.
              </p>
            </div>
          </div>
        </div>

        {/* 03 / GOROD LOGISTICS SERVICES */}
        <div className="space-y-8">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#852929] mb-2 block">
              03 / GOROD LOGISTICS SERVICES
            </span>
            <h2 className="font-headline text-[clamp(28px,3.4vw,42px)] font-extrabold text-[#191919] tracking-[-0.025em]">
              Core Logistics Service Lines
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              'Contract Logistics',
              'Freight Services',
              'Project Logistics',
              'Cross Border Ecommerce fulfillment Services',
              'Customs Bonded Services (Warehousing and Trucking)',
              'Supply Chain Management',
            ].map((service, idx) => (
              <div key={service} className="bg-white rounded-[14px] border border-[#D8D8D8] p-6 space-y-2">
                <span className="font-mono text-xs font-bold text-[#852929]">0{idx + 1}</span>
                <h3 className="font-headline text-lg font-extrabold text-[#191919]">{service}</h3>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="bg-[#191919] text-white rounded-[14px] border border-white/15 p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="font-headline text-[22px] font-extrabold">Require Tailored Bonded Storage or Logistics?</h3>
            <p className="text-[14px] text-[#C1C1C1] mt-1 max-w-xl">
              Our operations team in Thiruvananthapuram will review your consignment parameters and provide an itemised proforma quotation.
            </p>
          </div>
          <Link
            to="/contact"
            className="shrink-0 inline-flex h-[52px] items-center px-6 rounded-[9px] bg-[#852929] hover:bg-[#6E2020] text-white font-bold text-[11px] uppercase tracking-[0.16em] transition-colors"
          >
            Contact Operations Desk
          </Link>
        </div>
      </div>
    </>
  );
};
