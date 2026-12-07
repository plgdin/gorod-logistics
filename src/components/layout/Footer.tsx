import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, MapPin, ArrowUpRight } from 'lucide-react';
import { TARIFFS } from '../../data/tariffs';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#191919] text-[#C1C1C1] border-t border-white/15 text-[15px]">
      <div className="max-w-[1440px] mx-auto px-[clamp(20px,4.5vw,64px)] py-[clamp(40px,5vw,72px)]">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Brand & Mission */}
          <div className="lg:col-span-2 space-y-4">
            <img
              src="/logo-cropped.png"
              alt="Gorod Logistics"
              className="h-14 w-auto object-contain object-left"
            />

            <p className="text-[#C1C1C1] text-[15px] leading-[1.58] max-w-sm">
              Public customs-bonded warehousing and integrated freight operations serving air cargo and sea freight consignments in Thiruvananthapuram, Kerala.
            </p>

            <div className="pt-2 text-xs text-[#C1C1C1] space-y-2">
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-[#C96A6A] shrink-0" />
                <span>Thiruvananthapuram, Kerala, India</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#C96A6A] shrink-0" />
                <span>Customs-Bonded Facility Under Indian Customs Act 1962</span>
              </div>
            </div>
          </div>

          {/* Quick Nav */}
          <div>
            <h4 className="text-white font-bold text-[11px] tracking-[0.16em] mb-4 uppercase">
              Quick Links
            </h4>
            <ul className="space-y-2.5 text-[15px]">
              <li>
                <Link to="/" className="hover:text-white transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/services" className="hover:text-white transition-colors">
                  Services Overview
                </Link>
              </li>
              <li>
                <Link to="/facilities" className="hover:text-white transition-colors">
                  Warehouse Facilities
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  About the Company
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  Contact &amp; Location
                </Link>
              </li>
            </ul>
          </div>

          {/* Published Tariffs */}
          <div>
            <h4 className="text-white font-bold text-[11px] tracking-[0.16em] mb-4 uppercase">
              Published Tariffs
            </h4>
            <ul className="space-y-2.5 text-[15px]">
              <li>
                <Link
                  to="/tariffs/air-cargo"
                  className="hover:text-white transition-colors flex items-center justify-between group"
                >
                  <span>Air Cargo Tariff</span>
                  <ArrowUpRight className="w-4 h-4 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                </Link>
              </li>
              <li>
                <Link
                  to="/tariffs/sea-cargo"
                  className="hover:text-white transition-colors flex items-center justify-between group"
                >
                  <span>Sea Cargo Tariff</span>
                  <ArrowUpRight className="w-4 h-4 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                </Link>
              </li>
              <li className="pt-2">
                <div className="text-xs text-[#C1C1C1] bg-white/[0.08] p-3 rounded-[11px] border border-white/25">
                  <span className="font-bold text-[11px] uppercase tracking-[0.16em] text-white block mb-1">
                    Tariff Validity
                  </span>
                  Published rates effective from <strong className="text-white">{TARIFFS.airCargo.effectiveDate}</strong>.
                </div>
              </li>
            </ul>
          </div>

          {/* Legal & Compliance */}
          <div>
            <h4 className="text-white font-bold text-[11px] tracking-[0.16em] mb-4 uppercase">
              Governance &amp; Terms
            </h4>
            <ul className="space-y-2.5 text-[15px]">
              <li>
                <Link to="/terms" className="hover:text-white transition-colors">
                  Warehouse Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li className="pt-3">
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.08] border border-white/25 text-[11px] font-bold uppercase tracking-[0.12em] text-white">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#852929]"></span>
                  Customs-Bonded Desk
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Legal Disclaimer & Copyright */}
        <div className="mt-12 pt-8 border-t border-white/15 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[#C1C1C1]">
          <div>
            &copy; {new Date().getFullYear()} Gorod Logistics. All rights reserved. Operating in Thiruvananthapuram, Kerala, India.
          </div>
          <div className="text-center md:text-right text-[#C1C1C1] max-w-xl">
            Tariffs published as per Public Bonded Warehouse Tariff documentation. GST and statutory officer fees extra.
          </div>
        </div>
      </div>
    </footer>
  );
};
