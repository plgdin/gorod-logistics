import React from 'react';
import { Link } from 'react-router-dom';
import {
  FileCheck2,
  Scale,
  Target,
  ArrowRight,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { SEO } from '../components/ui/SEO';
import { PageHeader } from '../components/ui/PageHeader';
import { TARIFFS } from '../data/tariffs';

export const AboutPage: React.FC = () => {
  return (
    <>
      <SEO
        title="About Gorod Logistics — Customs Bonded Freight &amp; Warehousing"
        description="Learn about Gorod Logistics, public customs-bonded warehousing and air/sea freight logistics provider operating in Thiruvananthapuram, Kerala, India."
      />

      <PageHeader
        badge="Company Overview"
        title="About Gorod Logistics"
        description="Dedicated public customs-bonded warehousing and multi-modal cargo handling operations based in Thiruvananthapuram, Kerala."
        backgroundImage="/header-services.jpg"
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'About' },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-[clamp(20px,4.5vw,64px)] py-[clamp(40px,5vw,72px)] space-y-16">
        {/* Mission & Focus */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#191919] block">
              01 / OPERATIONAL FOCUS
            </span>
            <h2 className="font-headline text-[clamp(30px,3.8vw,48px)] font-extrabold text-[#191919] tracking-[-0.025em] leading-[1.08]">
              Transparent, High-Integrity Customs-Bonded Warehousing in Kerala
            </h2>
            <p className="text-[15px] text-[#5A5A5A] leading-[1.58]">
              <strong className="text-[#191919]">Gorod Logistics</strong> operates as a public customs-bonded warehouse in Thiruvananthapuram, Kerala, established to serve the evolving logistical requirements of Indian importers, customs brokers, and international freight partners.
            </p>
            <p className="text-[15px] text-[#5A5A5A] leading-[1.58]">
              By maintaining published, transparent tariffs for both air cargo and sea freight consignments, we provide commercial predictability to trading enterprises—allowing importers to defer customs duty payments legitimately until consignments are cleared for domestic manufacturing or distribution.
            </p>

            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[14px] text-[#191919]">
              {[
                'Dual Air & Sea cargo warehousing capabilities',
                'Strict statutory compliance under Indian Customs Act',
                'Flexible part-delivery and batch de-bonding support',
                'Transparent public tariffs with zero unannounced fees',
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-2.5 rounded-[9px] border border-[#D8D8D8] bg-[#F8F8F8] px-3.5 py-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#191919] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-[#191919] text-white rounded-[clamp(20px,2.5vw,32px)] p-8 border border-white/20 shadow-[0_20px_50px_rgba(0,0,0,0.3)] space-y-6">
              <div className="flex items-center gap-4">
                <img
                  src="/logo-cropped.png"
                  alt="Gorod Logistics"
                  className="h-9 w-auto brightness-0 invert shrink-0"
                />
                <div>
                  <h3 className="font-headline font-extrabold text-lg text-white">GOROD LOGISTICS</h3>
                  <p className="text-xs text-[#C1C1C1]">Public Customs-Bonded Operator</p>
                </div>
              </div>

              <div className="space-y-3 pt-2 text-xs text-[#C1C1C1] divide-y divide-white/15">
                <div className="pt-2 flex justify-between gap-4">
                  <span className="text-[#C1C1C1]">Jurisdiction</span>
                  <span className="font-semibold text-white text-right">Thiruvananthapuram, Kerala, India</span>
                </div>
                <div className="pt-2 flex justify-between gap-4">
                  <span className="text-[#C1C1C1]">Tariff Effective Date</span>
                  <span className="font-mono font-semibold text-[#C96A6A]">{TARIFFS.airCargo.effectiveDate}</span>
                </div>
                <div className="pt-2 flex justify-between gap-4">
                  <span className="text-[#C1C1C1]">Statutory Framework</span>
                  <span className="font-semibold text-white text-right">Customs Act 1962 &bull; Sec. 57/58</span>
                </div>
                <div className="pt-2 flex justify-between gap-4">
                  <span className="text-[#C1C1C1]">Platform Scope</span>
                  <span className="font-semibold text-[#C96A6A] text-right">Public Tariffs &amp; CBW Desk</span>
                </div>
              </div>

              <div className="p-3.5 bg-white/[0.08] rounded-[9px] border border-white/20 text-[12px] text-[#C1C1C1] leading-relaxed">
                <Info className="w-4 h-4 text-[#C96A6A] inline mr-1.5 mb-0.5" />
                Corporate registration details and customs station codes are issued directly to accredited consignees upon onboarding.
              </div>
            </div>
          </div>
        </div>

        {/* Operating Philosophy & Principles */}
        <div className="space-y-8 pt-10 border-t border-[#D8D8D8]">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#191919] mb-2 block">
              02 / OUR PRINCIPLES
            </span>
            <h2 className="font-headline text-[clamp(30px,3.8vw,48px)] font-extrabold text-[#191919] tracking-[-0.025em]">
              Operational Standards
            </h2>
            <p className="text-[15px] text-[#5A5A5A] mt-2 leading-[1.58]">
              Three pillars that guide our warehouse supervision and daily customs handling.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-[14px] border border-[#D8D8D8] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[9px] bg-[#F4E9E9] text-[#191919] flex items-center justify-center">
                <Scale className="w-5 h-5" />
              </div>
              <h3 className="font-headline font-bold text-lg text-[#191919]">Regulatory Integrity</h3>
              <p className="text-[14px] text-[#5A5A5A] leading-[1.58]">
                Full adherence to the statutory guidelines prescribed by the Central Board of Indirect Taxes and Customs (CBIC) and local customs commissionerates.
              </p>
            </div>

            <div className="bg-white rounded-[14px] border border-[#D8D8D8] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[9px] bg-[#F2F2F2] text-[#191919] flex items-center justify-center">
                <FileCheck2 className="w-5 h-5" />
              </div>
              <h3 className="font-headline font-bold text-lg text-[#191919]">Commercial Transparency</h3>
              <p className="text-[14px] text-[#5A5A5A] leading-[1.58]">
                Every consignment rate, minimum charge, and duration calculation is explicitly published. We eliminate unexpected auxiliary fees.
              </p>
            </div>

            <div className="bg-white rounded-[14px] border border-[#D8D8D8] p-6 space-y-3">
              <div className="w-10 h-10 rounded-[9px] bg-[#F4E9E9] text-[#191919] flex items-center justify-center">
                <Target className="w-5 h-5" />
              </div>
              <h3 className="font-headline font-bold text-lg text-[#191919]">Operational Precision</h3>
              <p className="text-[14px] text-[#5A5A5A] leading-[1.58]">
                Safe mechanical lifting with 3 MT forklifts, carefully demarcated container bays, and accurate part-delivery handovers.
              </p>
            </div>
          </div>
        </div>

        {/* ERP Platform Architecture */}
        <div className="bg-[#F7F7F5] rounded-[14px] p-8 border border-[#D8D8D8] space-y-6">
          <div className="max-w-3xl">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#191919] block mb-1.5">
              03 / PLATFORM ARCHITECTURE
            </span>
            <h3 className="font-headline text-[26px] font-extrabold text-[#191919] tracking-[-0.02em]">
              Integrated Customs-Bonded Operations
            </h3>
            <p className="text-[15px] text-[#5A5A5A] mt-2 leading-[1.58]">
              Gorod Logistics pairs transparent public tariff tools with a dedicated customs-bonded operations desk for end-to-end consignment control:
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {[
              ['Client Portal & Auth', 'Self-service space booking, digital proforma generation, and consignment ledger access.'],
              ['Inventory & Bin Allocation', 'Rack-level inventory tracking, GRA generation, and warehousing expiry monitoring.'],
              ['Customs Gate Passes', 'Digital verification of ex-bond BOE, weighing-scale validation, and gate pass issuance.'],
              ['Operations Checklists', 'Structured workflows for inward tallies, damage logging, and customs inspection sign-offs.'],
            ].map(([title, body]) => (
              <div key={title} className="bg-white p-4 rounded-[11px] border border-[#D8D8D8]">
                <div className="font-bold text-[#191919] mb-1 text-[14px]">{title}</div>
                <p className="text-[#5A5A5A] leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="flex flex-col sm:flex-row items-center justify-between p-6 md:p-8 bg-[#191919] text-white rounded-[14px] border border-white/15 gap-4">
          <div>
            <div className="font-headline font-extrabold text-[22px] text-white">Ready to discuss your storage requirements?</div>
            <div className="text-[14px] text-[#C1C1C1] mt-1">Our logistics team in Thiruvananthapuram is available for consultation.</div>
          </div>
          <Link
            to="/contact"
            className="inline-flex h-[52px] shrink-0 items-center gap-2 px-6 rounded-[9px] bg-[#852929] hover:bg-[#6E2020] text-white font-bold text-[11px] uppercase tracking-[0.16em] transition-colors"
          >
            <span>Get in Touch</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </>
  );
};
