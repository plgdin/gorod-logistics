import React from 'react';
import { FileDown } from 'lucide-react';
import { BrochureFold } from '../BrochureFold';

export const ServicesSection: React.FC = () => {
  return (
    <section id="services" className="section-services">
      <div className="section-services__inner">
        <div className="services-title-row">
          <div className="services-heading">
            <div className="services-eyebrow">
              <span>02 / SERVICES REGISTER</span>
            </div>
            <h2 className="services-main-title">
              Every consignment.
              <br />
              <em>Accounted for.</em>
            </h2>
          </div>

          <div className="services-lead-col">
            <p className="services-lead-text">
              Explore our customs-bonded warehousing, air &amp; sea cargo handling, and statutory
              clearance workflows in the interactive 3-fold brochure below.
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
  );
};

export default ServicesSection;
