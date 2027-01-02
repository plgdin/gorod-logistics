import React, { useEffect, useRef, useState } from 'react';
import { Clock, Scale, ShieldCheck, Warehouse } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './AboutUs.css';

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
    desc: 'Customs-bonded public warehouse under Sec 57',
    icon: ShieldCheck,
  },
  {
    value: '1,000+',
    label: 'CONSIGNMENTS HANDLED',
    desc: 'Air cargo, sea freight & bonded storage',
    icon: Warehouse,
  },
  {
    value: '±5 kg',
    label: 'SCALE TOLERANCE',
    desc: 'Calibrated arrival & dispatch verification',
    icon: Scale,
  },
  {
    value: '24/7',
    label: 'GATE & CUSTODY DESK',
    desc: 'Continuous perimeter security & cargo care',
    icon: Clock,
  },
];

export const AboutUs: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const [consignmentCount, setConsignmentCount] = useState(0);
  const [hasAnimated, setHasAnimated] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    const imageContainer = imageContainerRef.current;
    if (!section || !imageContainer) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        imageContainer,
        {
          x: 120,
          opacity: 0.35,
          scale: 0.94,
        },
        {
          x: 0,
          opacity: 1,
          scale: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top 85%',
            end: 'top 20%',
            scrub: 1.2,
          },
        }
      );

      gsap.fromTo(
        '.about-anim-fade',
        { y: 18, opacity: 0.92 },
        {
          y: 0,
          opacity: 1,
          duration: 0.6,
          stagger: 0.06,
          ease: 'power3.out',
          immediateRender: false,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: section,
            start: 'top 92%',
            once: true,
            onEnter: () => setHasAnimated(true),
          },
        }
      );

      // Ensure counter triggers immediately if section is already in view
      if (section.getBoundingClientRect().top < window.innerHeight * 0.95) {
        setHasAnimated(true);
      }

      ScrollTrigger.refresh();
    }, section);

    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (!hasAnimated) return;

    const duration = 1400;
    const startTime = performance.now();
    const target = 1000;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setConsignmentCount(Math.round(target * ease));
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };

    const animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [hasAnimated]);

  return (
    <section id="about" ref={sectionRef} className="about-section-ref">
      <svg
        width="0"
        height="0"
        style={{ position: 'absolute', pointerEvents: 'none' }}
        aria-hidden="true"
      >
        <defs>
          <clipPath id="aboutCargoClipPath" clipPathUnits="objectBoundingBox">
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
              Connecting<br />
              Freight &amp; Cargo<br />
              <span className="about-main-headline-italic">Across Cities.</span>
            </h2>

            <p className="about-profile-quote about-anim-fade">
              &ldquo;Every consignment accounted for. Every movement verified.&rdquo;
            </p>

            <p className="about-lead-paragraph about-anim-fade">
              <strong>Gorod Logistics</strong> is the freight, fleet, and customs-bonded
              warehousing division of Gorod International Agency Pvt. Ltd., operating across{' '}
              <strong>UK &amp; India trade corridors</strong> and{' '}
              <strong>CBW License TRV1U001</strong> (Bond No. 2002591018).
            </p>

            <p className="about-lead-paragraph about-lead-paragraph--secondary about-anim-fade">
              From international air &amp; sea container intake to OTL-sealed truck dispatch,
              calibrated ±5 kg weighbridge verification, and final Ex-Bond release, our team
              keeps every Bill of Entry documented and moving across cities.
            </p>
          </div>

          <div className="about-image-wrapper">
            <div ref={imageContainerRef} className="about-image-container">
              <img
                src="/images/case-1.webp"
                alt="Gorod Logistics container terminal and freight handling yard"
                width={1200}
                height={805}
                className="about-vessel-photo"
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
        </div>

        <div className="about-stats-row about-anim-fade">
          {STATS.map((stat, i) => {
            const Icon = stat.icon;
            const displayVal =
              hasAnimated && i === 1
                ? `${consignmentCount.toLocaleString()}+`
                : stat.value;

            return (
              <div key={stat.label} className="about-stat-item">
                <div className="about-stat-icon-box">
                  <Icon size={19} strokeWidth={2} />
                </div>
                <div className="about-stat-number">{displayVal}</div>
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

export default AboutUs;
