import React from 'react';
import { Link } from 'react-router-dom';
import {
  Ship,
  Calendar,
  CheckCircle2,
  ArrowRight,
  ShieldAlert,
  Boxes,
  Truck,
} from 'lucide-react';
import { SEO } from '../components/ui/SEO';
import { PageHeader } from '../components/ui/PageHeader';
import { TARIFFS } from '../data/tariffs';
import { formatINR } from '../features/tariff-calculator/calculations';
import { SeaCargoCalculator } from '../features/tariff-calculator/components/SeaCargoCalculator';

export const SeaCargoPage: React.FC = () => {
  const sea = TARIFFS.seaCargo;

  return (
    <>
      <SEO
        title="Public Bonded Warehouse Tariff — Sea Cargo"
        description="Official published sea freight bonded warehouse tariff for Gorod Logistics in Thiruvananthapuram, Kerala. ₹150/m²/wk covered storage, container minimums, and live calculator."
      />

      <PageHeader
        badge="Official Tariff Document"
        title="Public Bonded Warehouse Tariff (Sea Cargo)"
        description={`Published rates effective ${sea.effectiveDate} for covered bonded warehouse storage and handling in Thiruvananthapuram, Kerala.`}
        backgroundImage="/hero-container.jpg"
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Tariffs', href: '/tariffs/sea-cargo' },
          { label: 'Sea Cargo' },
        ]}
        action={
          <div className="flex items-center gap-2 bg-[#222222]/85 backdrop-blur-sm text-[#C1C1C1] px-4 py-2 rounded-[10px] text-xs border border-white/15">
            <Calendar className="w-4 h-4 text-[#C96A6A]" />
            <span>Effective Date: <strong className="text-white">{sea.effectiveDate}</strong></span>
          </div>
        }
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
        {/* Tariff Summary Card & Table */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-black text-[#191919] tracking-tight flex items-center gap-2.5">
                <Ship className="w-6 h-6 text-[#852929]" />
                Sea Cargo Published Rate Schedule
              </h2>
              <p className="text-sm text-[#5A5A5A] mt-1">
                Source Document: <span className="font-semibold text-[#191919]">{sea.sourceDocument}</span>
              </p>
            </div>

            <a
              href="#calculator-section"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#852929] hover:text-[#6E2020] bg-[#F4E9E9] px-4 py-2 rounded-lg border border-[#852929]/30"
            >
              <span>Jump to Sea Calculator</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          {/* Structured Tariff Table */}
          <div className="bg-white rounded-xl border border-[#D8D8D8] shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#191919] text-[#C1C1C1] text-xs uppercase tracking-wider">
                  <tr>
                    <th scope="col" className="px-6 py-4">Service Description</th>
                    <th scope="col" className="px-6 py-4">Published Unit Rate</th>
                    <th scope="col" className="px-6 py-4">Minimum Booking Parameter</th>
                    <th scope="col" className="px-6 py-4">Equipment / Scope</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D8D8D8]">
                  <tr className="hover:bg-[#F7F7F5] transition-colors bg-[#F4E9E9]">
                    <td className="px-6 py-4">
                      <div className="font-bold text-[#191919] flex items-center gap-1.5">
                        Covered Storage
                        <span className="text-[10px] bg-[#F4E9E9] text-[#852929] font-bold px-1.5 py-0.5 rounded">Core Tariff</span>
                      </div>
                      <div className="text-xs text-[#5A5A5A]">{sea.rates.coveredStorage.description}</div>
                    </td>
                    <td className="px-6 py-4 font-mono font-bold text-[#852929]">₹{sea.rates.coveredStorage.ratePerSqMeterPerWeek} / m² / week</td>
                    <td className="px-6 py-4 font-semibold text-[#191919]">Minimum 4 weeks</td>
                    <td className="px-6 py-4 text-xs text-[#5A5A5A]">Weather-protected bonded floor space</td>
                  </tr>

                  <tr className="hover:bg-[#F7F7F5] transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-[#191919]">20-Foot Container Space Allocation</div>
                      <div className="text-xs text-[#5A5A5A]">{sea.rates.containerMinimums['20ft'].description}</div>
                    </td>
                    <td className="px-6 py-4 font-mono text-[#191919]">₹150 / m² / week</td>
                    <td className="px-6 py-4 font-bold text-[#191919]">Min 20 m² area</td>
                    <td className="px-6 py-4 text-xs text-[#5A5A5A]">Standard TEU staging bay</td>
                  </tr>

                  <tr className="hover:bg-[#F7F7F5] transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-[#191919]">40-Foot Container Space Allocation</div>
                      <div className="text-xs text-[#5A5A5A]">{sea.rates.containerMinimums['40ft'].description}</div>
                    </td>
                    <td className="px-6 py-4 font-mono text-[#191919]">₹150 / m² / week</td>
                    <td className="px-6 py-4 font-bold text-[#191919]">Min 40 m² area</td>
                    <td className="px-6 py-4 text-xs text-[#5A5A5A]">Standard FEU staging bay</td>
                  </tr>

                  <tr className="hover:bg-[#F7F7F5] transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-[#191919]">20-Foot Container Handling</div>
                      <div className="text-xs text-[#5A5A5A]">Inward offloading and outward loading</div>
                    </td>
                    <td className="px-6 py-4 font-mono font-semibold text-[#191919]">
                      <div>Manual: {formatINR(sea.rates.handling['20ft'].manual)}</div>
                      <div className="text-[#852929]">Mechanical: {formatINR(sea.rates.handling['20ft'].mechanical)}</div>
                    </td>
                    <td className="px-6 py-4 text-xs text-[#5A5A5A]">Per 20-foot consignment</td>
                    <td className="px-6 py-4 text-xs text-[#5A5A5A]">{sea.rates.handling.equipmentDescription}</td>
                  </tr>

                  <tr className="hover:bg-[#F7F7F5] transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-[#191919]">40-Foot Container Handling</div>
                      <div className="text-xs text-[#5A5A5A]">Inward offloading and outward loading</div>
                    </td>
                    <td className="px-6 py-4 font-mono font-semibold text-[#191919]">
                      <div>Manual: {formatINR(sea.rates.handling['40ft'].manual)}</div>
                      <div className="text-[#852929]">Mechanical: {formatINR(sea.rates.handling['40ft'].mechanical)}</div>
                    </td>
                    <td className="px-6 py-4 text-xs text-[#5A5A5A]">Per 40-foot consignment</td>
                    <td className="px-6 py-4 text-xs text-[#5A5A5A]">{sea.rates.handling.equipmentDescription}</td>
                  </tr>

                  <tr className="hover:bg-[#F7F7F5] transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-[#191919]">Part Delivery</div>
                      <div className="text-xs text-[#5A5A5A]">{sea.rates.partDelivery.description}</div>
                    </td>
                    <td className="px-6 py-4 font-mono font-semibold text-[#191919]">
                      Manual: {formatINR(sea.rates.partDelivery.manual)} / Mechanical: {formatINR(sea.rates.partDelivery.mechanical)}
                    </td>
                    <td className="px-6 py-4 text-xs text-[#5A5A5A]">Per partial dispatch</td>
                    <td className="px-6 py-4 text-xs text-[#5A5A5A]">Physical unstuffing and segregation</td>
                  </tr>

                  <tr className="hover:bg-[#F7F7F5] transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-[#191919]">Documentation</div>
                      <div className="text-xs text-[#5A5A5A]">{sea.rates.documentation.description}</div>
                    </td>
                    <td className="px-6 py-4 font-mono font-bold tabular-nums text-[#191919]">{formatINR(sea.rates.documentation.ratePerConsignment)}</td>
                    <td className="px-6 py-4 text-xs text-[#5A5A5A]">Per consignment</td>
                    <td className="px-6 py-4 text-xs text-[#5A5A5A]">Customs register and compliance ledger</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="p-4 bg-[#F7F7F5] border-t border-[#D8D8D8] text-xs text-[#5A5A5A] flex flex-wrap items-center justify-between gap-3">
              <span>*All rates in Indian Rupees (INR). GST and statutory officer expenses extra.</span>
              <span className="font-medium text-[#191919]">Effective Date: {sea.effectiveDate}</span>
            </div>
          </div>
        </div>

        {/* Sea Cargo Operational Policies & Insurance Callouts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Storage Billing Rule Card */}
          <div className="bg-white rounded-xl border border-[#D8D8D8] p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 text-[#852929] font-bold text-base">
              <Boxes className="w-5 h-5" />
              <h3>Covered Storage Billing Parameters</h3>
            </div>
            <ul className="space-y-3 text-sm text-[#5A5A5A]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#852929] shrink-0 mt-0.5" />
                <span>
                  <strong>Explicit Weekly Basis:</strong> The source tariff explicitly publishes covered storage at <strong>₹150 per square metre per week</strong> (not monthly).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#852929] shrink-0 mt-0.5" />
                <span>
                  <strong>4-Week Minimum:</strong> A mandatory minimum billing duration of 4 weeks applies to all sea cargo storage agreements.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#852929] shrink-0 mt-0.5" />
                <span>
                  <strong>Strict Area Floors:</strong> 20-foot containers require a minimum chargeable area of <strong>20 m²</strong>; 40-foot containers require a minimum of <strong>40 m²</strong>.
                </span>
              </li>
            </ul>
          </div>

          {/* Insurance Flag Alert Card */}
          <div className="bg-[#F4E9E9] rounded-xl border border-[#852929]/30 p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 text-[#852929] font-bold text-base">
              <ShieldAlert className="w-5 h-5 text-[#852929]" />
              <h3>Insurance Clause &bull; Business Confirmation Note</h3>
            </div>
            <div className="text-sm text-[#852929]/90 space-y-2.5">
              <div className="p-3 bg-white/80 rounded border border-[#852929]/30 font-mono text-xs text-[#852929]">
                Published Text: <strong>"{sea.insuranceNote.publishedWording}"</strong>
              </div>
              <p className="text-xs leading-relaxed">
                <strong>Cargo Value:</strong> Assessable Value + Applicable Customs Duty, with a minimum 4-week billing period from the bond number date.
              </p>
              <div className="text-xs text-[#852929] bg-[#F4E9E9] p-2.5 rounded border border-[#852929]/30">
                <strong>Operational Flag:</strong> Tariff text denomination is flagged for business confirmation. Excluded from automated estimates until official clarity is verified in writing.
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Sea Cargo Calculator */}
        <div id="calculator-section" className="space-y-6 pt-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#852929] mb-1 block">
              Simulation Tool
            </span>
            <h2 className="text-2xl font-black text-[#191919] tracking-tight">
              Interactive Sea Cargo Tariff Calculator
            </h2>
            <p className="text-sm text-[#5A5A5A]">
              Configure container size, storage area, weeks, and handling options to preview cost calculations.
            </p>
          </div>

          <SeaCargoCalculator />
        </div>

        {/* On-Demand & Value-Added Services */}
        <div className="bg-white rounded-xl border border-[#D8D8D8] p-8 shadow-sm space-y-6">
          <div className="flex items-center gap-2.5 text-[#191919] font-bold text-lg">
            <Truck className="w-5 h-5 text-[#852929]" />
            <h3>Value-Added &amp; Bonded Transportation Services (Quoted on Request)</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
            <div className="p-4 bg-[#F7F7F5] rounded-lg border border-[#D8D8D8]">
              <h4 className="font-bold text-[#191919] mb-1">Port &amp; ICD Drayage</h4>
              <p className="text-xs text-[#5A5A5A]">
                Bonded container trailer transit from seaports or inland container depots directly to bonded custody.
              </p>
            </div>

            <div className="p-4 bg-[#F7F7F5] rounded-lg border border-[#D8D8D8]">
              <h4 className="font-bold text-[#191919] mb-1">Heavy Crane Operations</h4>
              <p className="text-xs text-[#5A5A5A]">
                Heavy project cargo lifting beyond standard 3 MT forklift capacity arranged with certified mobile cranes.
              </p>
            </div>

            <div className="p-4 bg-[#F7F7F5] rounded-lg border border-[#D8D8D8]">
              <h4 className="font-bold text-[#191919] mb-1">Palletization &amp; Crating</h4>
              <p className="text-xs text-[#5A5A5A]">
                Wooden crating, ISPM-15 heat treatment certification, strapping, and protective shrink-wrapping.
              </p>
            </div>

            <div className="p-4 bg-[#F7F7F5] rounded-lg border border-[#D8D8D8]">
              <h4 className="font-bold text-[#191919] mb-1">Customs Examination</h4>
              <p className="text-xs text-[#5A5A5A]">
                Facilitation of physical inspection, sampling, sealing, and appraising officer attendance.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#D8D8D8] flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="text-xs text-[#5A5A5A]">
              Need dedicated bay reservation for 20ft/40ft containers?
            </span>
            <Link
              to="/contact?cargoType=sea"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#852929] hover:bg-[#6E2020] text-white font-semibold text-sm transition-colors shadow-sm"
            >
              <span>Request Sea Cargo Proforma</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </>
  );
};
