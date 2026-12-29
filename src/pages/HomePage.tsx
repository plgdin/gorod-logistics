import React from 'react';
import { FileDown } from 'lucide-react';
import { SEO } from '../components/ui/SEO';
import { RoadBackground, type BackgroundVariant } from '../components/layout/RoadBackground';
import { Hero } from '../components/sections/Hero';
import { AboutUs } from '../components/sections/AboutUs';
import { BrochureFold } from '../components/BrochureFold';

interface HomePageProps {
  bgVariant?: BackgroundVariant;
}

export const HomePage: React.FC<HomePageProps> = ({ bgVariant = 'night' }) => {
  return (
    <>
      <SEO
        title="Gorod Logistics | Freight, Trucks, Containers & Bonded Warehousing Across Cities"
        description="Gorod Logistics delivers UK & international freight forwarding, road haulage, container handling, and licensed customs-bonded warehousing."
      />

      {/* Seamless 4-slice continuous city background */}
      <RoadBackground variant={bgVariant} />

      {/* 1. HERO SECTION (Aligned Marine structure: REPRESENTING / FREIGHT · TRUCKS · CONTAINERS · UK CARGO / ACROSS CITIES — no ships) */}
      <Hero bgVariant={bgVariant} />

      {/* 2. ABOUT US (Exact Marine liquid-glass section structure) */}
      <AboutUs />

      {/* 3. SERVICES & INTERACTIVE 3-FOLD BROCHURE */}
      <section id="services" className="section-services">
        <div className="section-services__inner">
          <div className="services-title-row">
            <div className="services-heading">
              <div className="services-eyebrow">
                <span>02 / SERVICES REGISTER</span>
              </div>
              <h2 className="services-main-title">
                Every route.
                <br />
                <em>Accounted for.</em>
              </h2>
            </div>

            <div className="services-lead-col">
              <p className="services-lead-text">
                From UK &amp; international freight intake to road dispatch and bonded custody,
                explore how we move cargo reliably across cities.
              </p>
              <a
                href="/sop/GL-BWH-SOP-01.pdf"
                target="_blank"
                rel="noreferrer"
                className="services-profile-download"
              >
                <FileDown size={16} strokeWidth={2.2} />
                <span>Download Facility SOP</span>
              </a>
            </div>
          </div>

          <BrochureFold />
        </div>
      </section>
    </>
  );
};
