import React, { useEffect, useRef } from 'react';
import { Clock3, Scale, ShieldCheck, Warehouse } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './AboutSection.css';

gsap.registerPlugin(ScrollTrigger);

interface StatItem {
  value: string;
  label: string;
  desc: string;
  icon: React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
}

const STATS: StatItem[] = [
  {
    value: 'TRV1U001',
    label: 'CBW LICENSE',
    desc: 'Customs-bonded public warehouse',
    icon: ShieldCheck,
  },
  {
    value: '1:1',
    label: 'BOE TRACKING',
    desc: 'Dedicated job per Bill of Entry',
    icon: Warehouse,
  },
  {
    value: '±5 kg',
    label: 'SCALE TOLERANCE',
    desc: 'Calibrated arrival & dispatch checks',
    icon: Scale,
  },
  {
    value: '24/7',
    label: 'GATE & CUSTODY',
    desc: 'Continuous security & cargo care',
    icon: Clock3,
  },
];

export const AboutSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const imageContainer = imageContainerRef.current;
    if (!section || !imageContainer) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        imageContainer,
        { x: 110, opacity: 0.35, scale: 0.94 },
        {
          x: 0,
          opacity: 1,
          scale: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top 85%',
            end: 'top 25%',
            scrub: 1.2,
          },
        },
      );

      gsap.from('.about-anim-fade', {
        scrollTrigger: {
          trigger: section,
          start: 'top 78%',
        },
        y: 24,
        opacity: 0,
        duration: 0.75,
        stagger: 0.09,
        ease: 'power3.out',
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section id="about" ref={sectionRef} className="about-section-ref">
      <svg
        width="0"
        height="0"
        style={{ position: 'absolute', pointerEvents: 'none' }}
        aria-hidden="true"
      >
        <defs>
          <clipPath id="aboutHubClipPath" clipPathUnits="objectBoundingBox">
            <path
              d="M 0.28,0 
                 L 0.94,0 
                 C 0.98,0 1,0.02 1,0.06 
                 L 1,0.92 
                 C 1,0.96 0.98,1 0.94,1 
                 L 0.35,1 
                 C 0.28,1 0.22,0.95 0.18,0.88 
                 L 0.02,0.52 
                 C -0.01,0.47 -0.01,0.43 0.02,0.38 
                 L 0.18,0.08 
                 C 0.21,0.02 0.24,0 0.28,0 Z"
            />
          </clipPath>
        </defs>
      </svg>

      <div className="about-ref-container">
        <div className="about-top-grid">
          <div className="about-narrative-col">
            <div className="about-eyebrow-tag about-anim-fade">
              <span>01 / ABOUT GOROD LOGISTICS</span>
            </div>

            <h2 className="about-main-headline about-anim-fade">
              More than a
              <br />
              warehouse.
              <span className="about-main-headline-italic">A smoother route.</span>
            </h2>

            <p className="about-profile-quote about-anim-fade">
              &ldquo;Statutory precision from bonded gate-in to final clearance.&rdquo;
            </p>

            <p className="about-lead-paragraph about-anim-fade">
              <strong>Gorod Logistics</strong> operates as a licensed Public Customs-Bonded
              Warehouse (Licence <strong>TRV1U001</strong>) in Thiruvananthapuram, Kerala,
              serving importers, customs brokers, and freight forwarders along the Vizhinjam Port
              and TRV Airport corridor.
            </p>

            <p className="about-lead-paragraph about-lead-paragraph--secondary about-anim-fade">
              From receiving international air and sea consignments to calibrated weighbridge
              verification, bay custody, and outward gatepass clearance, our team keeps every
              consignment documented and on schedule.
            </p>
          </div>

          <div className="about-image-wrapper">
            <div ref={imageContainerRef} className="about-image-container">
              <img
                src="/images/about-hub.jpg"
                alt="Gorod Logistics customs-bonded hub and freight bay complex"
                className="about-vessel-photo"
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
        </div>

        <div className="about-stats-row about-anim-fade">
          {STATS.map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="about-stat-item">
                <div className="about-stat-icon-box">
                  <Icon size={19} strokeWidth={2} />
                </div>
                <div className="about-stat-number">{stat.value}</div>
                <div className="about-stat-title">{stat.label}</div>
                <p className="about-stat-caption">{stat.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default AboutSection;
