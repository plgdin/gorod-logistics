import React from 'react';
import { Link } from 'react-router-dom';
import {
  Warehouse,
  Truck,
  Camera,
  Layers,
  Boxes,
  Lock,
  FileCheck2,
  ArrowRight,
  Info,
} from 'lucide-react';
import { SEO } from '../components/ui/SEO';
import { PageHeader } from '../components/ui/PageHeader';

export const FacilitiesPage: React.FC = () => {
  return (
    <>
      <SEO
        title="Warehouse Facilities &amp; Equipment"
        description="Inspect Gorod Logistics customs-bonded warehouse infrastructure, covered bay storage, 3 MT forklift equipment, and cargo handling operations in Thiruvananthapuram."
      />

      <PageHeader
        badge="Infrastructure &amp; Assets"
        title="Customs-Bonded Warehouse Facilities"
        description="Covered storage bays, heavy-duty material handling equipment, and customs-controlled staging infrastructure located in Thiruvananthapuram, Kerala."
        backgroundImage="/header-warehouse.jpg"
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Facilities' },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-[clamp(20px,4.5vw,64px)] py-[clamp(40px,5vw,72px)] space-y-16">
        {/* Verification Note */}
        <div className="p-5 bg-[#F7F7F5] rounded-[11px] border border-[#D8D8D8] text-[#5A5A5A] text-xs flex items-start gap-3">
          <Info className="w-5 h-5 text-[#191919] shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-[#191919] block mb-0.5">Facility Information Note:</span>
            Physical capabilities and equipment listed reflect published operational tariffs (including covered floor storage and 3 MT forklift material handling).
          </div>
        </div>

        {/* Section 1: Storage Space & Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#191919]">
              <Warehouse className="w-4 h-4" />
              <span>01 / COVERED STORAGE SPACE</span>
            </div>
            <h2 className="font-headline text-[clamp(30px,3.8vw,48px)] font-extrabold text-[#191919] tracking-[-0.025em] leading-[1.08]">
              Weather-Protected Covered Bay Storage
            </h2>
            <p className="text-[15px] text-[#5A5A5A] leading-[1.58]">
              Designed specifically for containerized and palletized cargo requiring customs duty deferment. Floor space is demarcated for 20-foot (minimum 20 m²) and 40-foot (minimum 40 m²) container unstuffing and long-term staging.
            </p>

            <div className="space-y-3 pt-2">
              {[
                ['Covered Warehouse Bays:', 'High-grade industrial concrete flooring rated for heavy pallet stacks and container offload.'],
                ['Flexible Bay Demarcation:', 'Custom square-metre allocation based on cargo dimensions and statutory customs segregation rules.'],
                ['Ventilation & Weatherproofing:', 'Sealed roofing and drainage preventing water ingress during monsoon conditions.'],
              ].map(([title, desc]) => (
                <div key={title} className="flex items-start gap-3 text-[14px] text-[#191919]">
                  <div className="w-2 h-2 rounded-full bg-[#852929] mt-2 shrink-0"></div>
                  <div>
                    <strong>{title}</strong> <span className="text-[#5A5A5A]">{desc}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-[14px] border border-[#D8D8D8] bg-white p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#D8D8D8] pb-3">
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]">
                  Storage Allocation Specifications
                </span>
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#191919]">Tariff Standard</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-[#F8F8F8] rounded-[11px] border border-[#D8D8D8]">
                  <div className="text-xs text-[#5A5A5A]">20ft Container Bay</div>
                  <div className="font-mono text-2xl font-extrabold text-[#191919] mt-1">20 m²</div>
                  <div className="text-[11px] text-[#5A5A5A] mt-1">Minimum chargeable area</div>
                </div>

                <div className="p-4 bg-[#F8F8F8] rounded-[11px] border border-[#D8D8D8]">
                  <div className="text-xs text-[#5A5A5A]">40ft Container Bay</div>
                  <div className="font-mono text-2xl font-extrabold text-[#191919] mt-1">40 m²</div>
                  <div className="text-[11px] text-[#5A5A5A] mt-1">Minimum chargeable area</div>
                </div>

                <div className="p-4 bg-[#F4E9E9]/60 rounded-[11px] border border-[#852929]/25">
                  <div className="text-xs text-[#5A5A5A]">Covered Storage Tariff</div>
                  <div className="font-mono text-2xl font-extrabold text-[#191919] mt-1">₹150</div>
                  <div className="text-[11px] text-[#5A5A5A] mt-1">per m² per week</div>
                </div>

                <div className="p-4 bg-[#F4E9E9]/60 rounded-[11px] border border-[#852929]/25">
                  <div className="text-xs text-[#5A5A5A]">Air Cargo Storage</div>
                  <div className="font-mono text-2xl font-extrabold text-[#191919] mt-1">₹4</div>
                  <div className="text-[11px] text-[#5A5A5A] mt-1">per kg per week</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Material Handling Equipment */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center pt-10 border-t border-[#D8D8D8]">
          <div className="lg:col-span-6 order-2 lg:order-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 bg-white rounded-[11px] border border-[#D8D8D8] space-y-2">
                <Truck className="w-7 h-7 text-[#191919]" />
                <h4 className="font-bold text-[#191919] text-[15px]">3 MT Industrial Forklifts</h4>
                <p className="text-xs text-[#5A5A5A] leading-relaxed">
                  Heavy-capacity diesel and electric forklifts for pallet offloading, container stuffing, and high-bay racking.
                </p>
              </div>

              <div className="p-5 bg-white rounded-[11px] border border-[#D8D8D8] space-y-2">
                <Layers className="w-7 h-7 text-[#191919]" />
                <h4 className="font-bold text-[#191919] text-[15px]">Hydraulic Pallet Trucks</h4>
                <p className="text-xs text-[#5A5A5A] leading-relaxed">
                  Hand pallet jacks and staging dollies for delicate internal movement and precise cargo positioning.
                </p>
              </div>

              <div className="p-5 bg-white rounded-[11px] border border-[#D8D8D8] space-y-2">
                <Camera className="w-7 h-7 text-[#191919]" />
                <h4 className="font-bold text-[#191919] text-[15px]">Weighing &amp; Measurement</h4>
                <p className="text-xs text-[#5A5A5A] leading-relaxed">
                  Calibrated industrial floor scale staging for gross weight verification and customs declaration matching.
                </p>
              </div>

              <div className="p-5 bg-white rounded-[11px] border border-[#D8D8D8] space-y-2">
                <Boxes className="w-7 h-7 text-[#191919]" />
                <h4 className="font-bold text-[#191919] text-[15px]">Heavy Crane Partner Network</h4>
                <p className="text-xs text-[#5A5A5A] leading-relaxed">
                  Over-dimensional project cargo and machinery handling exceeding 3 MT capacity arranged on request.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 space-y-5">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#191919]">
              <Truck className="w-4 h-4" />
              <span>02 / HANDLING CAPABILITIES</span>
            </div>
            <h2 className="font-headline text-[clamp(30px,3.8vw,48px)] font-extrabold text-[#191919] tracking-[-0.025em] leading-[1.08]">
              Mechanized Material Handling
            </h2>
            <p className="text-[15px] text-[#5A5A5A] leading-[1.58]">
              Equipped with 3 MT industrial forklifts and skilled material handling teams to ensure zero-damage transfer between container trailers, air freight dollies, and the bonded storage floor.
            </p>

            <div className="p-4 bg-[#F4E9E9] border border-[#852929]/30 rounded-[11px] text-xs text-[#191919] space-y-1 font-mono">
              <span className="font-sans font-bold uppercase tracking-[0.12em] text-[#191919] block mb-1">
                Handling Rate Schedule
              </span>
              <div>&bull; 20ft Container: ₹4,000 (3 MT Mechanical) / ₹2,500 (Manual)</div>
              <div>&bull; 40ft Container: ₹5,000 (3 MT Mechanical) / ₹3,500 (Manual)</div>
              <div>&bull; Air Consignments: ₹4 per kg (Min ₹1,000)</div>
            </div>
          </div>
        </div>

        {/* Section 3: Security & Customs Infrastructure */}
        <div className="bg-[#191919] text-white rounded-[clamp(20px,2.5vw,32px)] border border-white/15 p-8 lg:p-12 space-y-8">
          <div className="max-w-3xl">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C96A6A] block mb-2">
              03 / STATUTORY SECURITY
            </span>
            <h2 className="font-headline text-[clamp(30px,3.8vw,48px)] font-extrabold tracking-[-0.025em]">
              Customs Custody &amp; Perimeter Protection
            </h2>
            <p className="text-[#C1C1C1] text-[15px] mt-2 leading-[1.58]">
              Operating under Section 57/58 of the Customs Act 1962 mandates stringent physical and documentary controls.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white/[0.08] border border-white/25 p-5 rounded-[11px] space-y-2.5">
              <Lock className="w-6 h-6 text-[#C96A6A]" />
              <h4 className="font-bold text-white text-base">Bonded Double-Lock Protocols</h4>
              <p className="text-xs text-[#C1C1C1] leading-relaxed">
                Dual custody mechanisms with customs officer lock and warehouse keeper access ensuring zero unauthorized release.
              </p>
            </div>

            <div className="bg-white/[0.08] border border-white/25 p-5 rounded-[11px] space-y-2.5">
              <FileCheck2 className="w-6 h-6 text-[#C96A6A]" />
              <h4 className="font-bold text-white text-base">Customs Appraiser Bay</h4>
              <p className="text-xs text-[#C1C1C1] leading-relaxed">
                Designated physical inspection area for cargo destuffing, visual inspection, sample drawing, and seal verification.
              </p>
            </div>

            <div className="bg-white/[0.08] border border-white/25 p-5 rounded-[11px] space-y-2.5">
              <Camera className="w-6 h-6 text-[#C96A6A]" />
              <h4 className="font-bold text-white text-base">Surveillance &amp; Ledger Log</h4>
              <p className="text-xs text-[#C1C1C1] leading-relaxed">
                24/7 CCTV monitoring of entry gates and storage bays with statutory register archiving.
              </p>
            </div>
          </div>

          <div className="p-4 bg-white/[0.06] rounded-[9px] border border-white/15 text-xs text-[#C1C1C1] flex flex-wrap items-center justify-between gap-2">
            <span>Facility Address &amp; Coordinates: Thiruvananthapuram, Kerala — Official Site Plan Available to Accredited Clients</span>
            <Link to="/contact" className="text-[#C96A6A] hover:text-white font-bold uppercase tracking-[0.14em] text-[11px] flex items-center gap-1.5">
              Schedule site inspection <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </>
  );
};
