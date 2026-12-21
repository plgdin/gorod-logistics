import React from 'react';

export const HeroSection: React.FC = () => {
  return (
    <section id="main-screen" className="main-screen">
      <h1 className="sr-only">
        Gorod Logistics — Moving Cargo and Freight Across Borders from Thiruvananthapuram (TRV1U001)
      </h1>

      {/* Oversized Display Typography */}
      <div className="main-screen__main">
        <div className="main-screen__row --top">
          <div className="main-screen__main-title --line-0">
            <div className="main-screen__main-title-text">Moving</div>
          </div>
        </div>

        <div className="main-screen__row --bottom">
          <div className="main-screen__main-title --line-1">
            <span
              className="main-screen__main-title-text"
              style={{ color: 'var(--brand-red-soft)' }}
            >
              CARGO
            </span>
          </div>

          <div className="main-screen__main-title --line-2">
            <div className="main-screen__main-title-text">Across Borders</div>
          </div>
        </div>

        {/* Sub-row */}
        <div className="main-screen__sub-row">
          <div className="main-screen__subtitle">
            Public customs-bonded warehousing (TRV1U001), sea &amp; air freight handling, and
            verified cargo care in Thiruvananthapuram.
          </div>

          <a href="#services" className="main-screen__explore" aria-label="Explore our services">
            <div className="main-screen__explore-circle">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <polyline points="19 12 12 19 5 12" />
              </svg>
            </div>
            <div className="main-screen__explore-text">
              <span>EXPLORE</span>
              <span>OUR SERVICES</span>
            </div>
          </a>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
