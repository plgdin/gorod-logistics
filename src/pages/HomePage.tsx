import React from 'react';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SEO } from '../components/ui/SEO';
import { RoadBackground } from '../components/layout/RoadBackground';
import { HeroSection } from '../components/home/HeroSection';
import { AboutSection } from '../components/home/AboutSection';
import { ServicesSection } from '../components/home/ServicesSection';

export const HomePage: React.FC = () => (
  <>
    <SEO
      title="Gorod Logistics | Freight, bonded warehousing and cargo care"
      description="Gorod Logistics delivers bonded warehousing, freight handling and cargo movement from Thiruvananthapuram."
    />

    {/* Seamless 4-slice continuous road background: hero -> 2 -> 3 -> Gorod warehouse */}
    <RoadBackground />

    {/* 1. HERO PRELOADER & FLEET SHOWCASE */}
    <HeroSection />

    {/* 2. EDITORIAL ABOUT & METRICS */}
    <AboutSection />

    {/* 3. SERVICES & INTERACTIVE BROCHURE */}
    <ServicesSection />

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
