import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Building2,
  ChevronRight,
  Clock,
  Compass,
  Container,
  Cpu,
  FileCheck,
  FileSignature,
  FileText,
  Layers,
  MapPin,
  Package,
  PackageCheck,
  Plane,
  Radio,
  Receipt,
  Scale,
  ShieldCheck,
  Ship,
  Truck,
} from 'lucide-react';
import { smoothScrollTo } from '../utils/smoothScroll';
import './BrochureFold.css';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

gsap.registerPlugin(ScrollTrigger);

interface Capability {
  title: string;
  desc: string;
  icon: React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
}

interface ServiceItem {
  id: string;
  number: string;
  title: string;
  category: string;
  icon: React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
  image: string;
  topPhraseLine1: string;
  topPhraseLine2: string;
  headline: string;
  description: string;
  capabilities: Capability[];
}

const SERVICES: ServiceItem[] = [
  {
    id: 'bonded-warehousing',
    number: '01',
    title: 'Bonded warehousing',
    category: 'CBW TRV1U001',
    icon: Container,
    image: '/images/panel3-port-agency.webp',
    topPhraseLine1: 'PRECISION',
    topPhraseLine2: 'IN EVERY BAY.',
    headline: 'Duty-deferred customs custody.',
    description:
      'Licensed Public Customs-Bonded Warehouse under Section 57 of the Indian Customs Act 1962, keeping cargo secure until clearance.',
    capabilities: [
      { title: 'Space certificates', desc: 'Fast space confirmation for Into-Bond BOE filing.', icon: FileText },
      { title: 'Barcode & bay control', desc: 'Every package tagged, scanned, and tracked by bay.', icon: PackageCheck },
      { title: '24/7 perimeter gate', desc: 'Permanent physical gate registers and monitoring.', icon: ShieldCheck },
      { title: 'ICEGATE reporting', desc: 'Monthly Form A & Form B statutory return filing.', icon: Clock },
    ],
  },
  {
    id: 'air-cargo',
    number: '02',
    title: 'Air cargo handling',
    category: 'AIR FREIGHT',
    icon: Plane,
    image: '/images/case-6.webp',
    topPhraseLine1: 'SPEED FIRST',
    topPhraseLine2: 'AT EVERY DOCK.',
    headline: 'Fast airport-to-bond turnaround.',
    description:
      'Priority receiving, inspection, and covered indoor storage for high-value and time-sensitive international air shipments.',
    capabilities: [
      { title: 'Same-day intake', desc: 'Rapid vehicle gate-in and 9-point receipt check.', icon: Clock },
      { title: 'Priority tally', desc: 'Immediate package count and 360° photo evidence.', icon: PackageCheck },
      { title: 'Customs escort desk', desc: 'Direct coordination with inspecting Customs officers.', icon: ShieldCheck },
      { title: 'Published tariff', desc: 'Clear per-kg bonding, de-bonding, and weekly rates.', icon: Receipt },
    ],
  },
  {
    id: 'sea-freight',
    number: '03',
    title: 'Sea freight storage',
    category: 'SEA CARGO',
    icon: Ship,
    image: '/images/case-4.webp',
    topPhraseLine1: 'EVERY CONTAINER',
    topPhraseLine2: 'COVERED 24/7.',
    headline: 'Port-linked container receiving.',
    description:
      'Coordinated cargo movement from Vizhinjam & Cochin ports into covered bonded bays with OTL seal verification.',
    capabilities: [
      { title: 'OTL seal check', desc: 'One-Time-Lock inspection before unloading starts.', icon: ShieldCheck },
      { title: 'FCL & LCL bays', desc: 'Dedicated 20ft & 40ft covered floor allocations.', icon: Building2 },
      { title: 'Partial removals', desc: 'De-bond in batches while remaining cargo stays safe.', icon: Layers },
      { title: 'Port coordination', desc: 'Smooth handoff from port gate to Valiyathura bay.', icon: Truck },
    ],
  },
  {
    id: 'weighbridge-compliance',
    number: '04',
    title: 'Weighbridge & ERP',
    category: 'SOP 4.1.8',
    icon: Cpu,
    image: '/images/case-8.webp',
    topPhraseLine1: 'CALIBRATED',
    topPhraseLine2: 'WEIGHT CONTROL.',
    headline: 'Live scale telemetry & audit trail.',
    description:
      'Electronic weighbridge capture at arrival and dispatch with strict ±5 kg discrepancy escalation to protect cargo integrity.',
    capabilities: [
      { title: 'Live scale capture', desc: 'Direct serial weight logging at inward and delivery zones.', icon: Scale },
      { title: '±5 kg hold rule', desc: 'Automatic Customs notice when variance exceeds 5 kg.', icon: ShieldCheck },
      { title: '1:1 BOE tracking', desc: 'Every Bill of Entry mapped to one unique Job ID.', icon: Radio },
      { title: 'Live ERP ledger', desc: 'Step-by-step custody status and immutable audit logs.', icon: Cpu },
    ],
  },
  {
    id: 'ex-bond',
    number: '05',
    title: 'Ex-bond clearance',
    category: 'SECTION 68',
    icon: FileCheck,
    image: '/images/case-5.webp',
    topPhraseLine1: 'RELEASE',
    topPhraseLine2: 'WITHOUT DELAY.',
    headline: 'Smooth domestic clearance.',
    description:
      'Structured Ex-Bond Bill of Entry verification, Out of Charge (OOC) checks, and fast No-Due Certificate issuance.',
    capabilities: [
      { title: 'OOC verification', desc: 'Prompt validation of Customs Out of Charge orders.', icon: FileCheck },
      { title: 'Accounts NDC', desc: 'Clear billing reconciliation and instant NDC issue.', icon: Receipt },
      { title: 'Outpass gate lock', desc: 'Authorized Outpass unlocking physical gate exit.', icon: ShieldCheck },
      { title: 'Register closure', desc: 'Complete digital and physical outward gate sign-off.', icon: PackageCheck },
    ],
  },
  {
    id: 're-export-transfer',
    number: '06',
    title: 'Re-export & transfers',
    category: 'SEC 67 & 69',
    icon: Truck,
    image: '/images/case-1.webp',
    topPhraseLine1: 'SUPERVISED',
    topPhraseLine2: 'BOND TRANSFERS.',
    headline: 'Controlled bond-to-bond movement.',
    description:
      'End-to-end handling for Section 69 re-exports and Section 67 transfers to other bonded warehouses under Customs OTL.',
    capabilities: [
      { title: 'Shipping bill & LEO', desc: 'Full verification for Section 69 re-export cargo.', icon: FileSignature },
      { title: 'Form A transfers', desc: 'Destination warehouse code and bond confirmation.', icon: Truck },
      { title: 'Customs OTL seal', desc: 'Officer-supervised sealing prior to truck departure.', icon: ShieldCheck },
      { title: 'Arrival proof', desc: 'Tracked acknowledgement from destination warehouse.', icon: Package },
    ],
  },
  {
    id: 'value-added-vas',
    number: '07',
    title: 'Value-added handling',
    category: 'SECTION 64',
    icon: Package,
    image: '/images/case-7.webp',
    topPhraseLine1: 'CUSTOMS',
    topPhraseLine2: 'SECTION 64 CARE.',
    headline: 'Authorized sorting, repacking & lashing.',
    description:
      'Supervised Section 64 bonded warehouse activities including palletization, re-labelling, sampling, and protective crating.',
    capabilities: [
      { title: 'Customs approval', desc: 'Prior Bond Officer permission and Keeper sign-off.', icon: ShieldCheck },
      { title: 'Repacking & labeling', desc: 'Export-grade repacking, stenciling, and barcoding.', icon: Package },
      { title: 'Union labor ops', desc: 'Trained handling crew and specialized forklift teams.', icon: Compass },
      { title: 'Scope transparency', desc: 'Pre-approved work orders logged in ERP ledger.', icon: FileText },
    ],
  },
  {
    id: 'documentation',
    number: '08',
    title: 'Customs documentation',
    category: 'DOCUMENTATION',
    icon: FileText,
    image: '/images/case-3.webp',
    topPhraseLine1: 'COMPLIANCE',
    topPhraseLine2: 'ON RECORD.',
    headline: 'Accurate filings & statutory registers.',
    description:
      'Supporting Into-Bond, Ex-Bond, GRA issuance, Outpass generation, and monthly ICEGATE returns with complete accuracy.',
    capabilities: [
      { title: 'GRA & space certs', desc: 'Official sealed acknowledgements and capacity letters.', icon: FileSignature },
      { title: 'Duty & challan checks', desc: 'Verification of duty payment and Customs permissions.', icon: FileCheck },
      { title: 'No-Due certificates', desc: 'Verified financial clearance prior to gate release.', icon: Receipt },
      { title: 'ICEGATE Form A & B', desc: 'Scheduled monthly returns and audit archiving.', icon: ShieldCheck },
    ],
  },
];

export const BrochureFold: React.FC = () => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [mobileTab, setMobileTab] = useState<'about' | 'services' | 'details'>('services');
  const [step, setStep] = useState<0 | 2>(0);
  const [fadeState, setFadeState] = useState<'visible' | 'fading-out' | 'fading-in'>('visible');
  const sectionRef = useRef<HTMLElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const fadeTimerRef = useRef<number | null>(null);

  const currentService = SERVICES[selectedIndex] || SERVICES[0];
  const CurrentIcon = currentService.icon;

  const openBrochure = () => {
    const stage = sectionRef.current?.querySelector<HTMLElement>('.fold-brochure');
    const left = sectionRef.current?.querySelector<HTMLElement>('.fold-brochure__panel--left');
    const right = sectionRef.current?.querySelector<HTMLElement>('.fold-brochure__panel--right');
    if (tlRef.current) {
      if (stage) stage.classList.add('is-scroll-scrubbed');
      if (left) left.style.transition = 'none';
      if (right) right.style.transition = 'none';
      tlRef.current.play();
      return;
    }
    setStep(2);
  };

  useEffect(() => {
    const preload = () => {
      SERVICES.forEach((s) => {
        const img = new Image();
        img.src = s.image;
      });
    };
    const idleWin = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof idleWin.requestIdleCallback === 'function') {
      const id = idleWin.requestIdleCallback(preload, { timeout: 2500 });
      return () => idleWin.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(preload, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  useIsomorphicLayoutEffect(() => {
    const root = sectionRef.current;
    if (!root) return;

    const stage = root.querySelector<HTMLElement>('.fold-brochure');
    const left = root.querySelector<HTMLElement>('.fold-brochure__panel--left');
    const right = root.querySelector<HTMLElement>('.fold-brochure__panel--right');
    const shadow = root.querySelector<HTMLElement>('.fold-brochure__shadow');
    const sheenLeft = root.querySelector<HTMLElement>('.fold-brochure__sheen--left');
    const sheenRight = root.querySelector<HTMLElement>('.fold-brochure__sheen--right');

    if (!stage || !left || !right) return;

    const mm = gsap.matchMedia();

    mm.add('(min-width: 1024px)', () => {
      stage.classList.add('is-scroll-scrubbed');
      left.style.transition = 'none';
      right.style.transition = 'none';

      gsap.set(left, { rotateY: 180, transformOrigin: 'right center' });
      gsap.set(right, { rotateY: -180, transformOrigin: 'left center' });
      if (shadow) gsap.set(shadow, { scaleX: 0.35, opacity: 0.45 });
      if (sheenLeft) gsap.set(sheenLeft, { opacity: 0, xPercent: -100 });
      if (sheenRight) gsap.set(sheenRight, { opacity: 0, xPercent: -100 });

      const tl = gsap.timeline({
        paused: true,
        onComplete: () => {
          setStep(2);
          stage.classList.remove('is-scroll-scrubbed');
          left.style.transition = '';
          right.style.transition = '';
        },
        onReverseComplete: () => {
          setStep(0);
          stage.classList.remove('is-scroll-scrubbed');
          left.style.transition = '';
          right.style.transition = '';
        },
      });
      tlRef.current = tl;

      tl.fromTo(
        stage,
        { scale: 0.94 },
        { scale: 1, ease: 'power2.out', duration: 1.1 },
        0
      );
      if (shadow) {
        tl.to(shadow, { scaleX: 1, opacity: 0.82, ease: 'power2.out', duration: 1.1 }, 0);
      }

      tl.to(
        left,
        {
          rotateY: 0,
          ease: 'power2.inOut',
          duration: 0.95,
        },
        0.05
      );

      if (sheenLeft) {
        tl.fromTo(
          sheenLeft,
          { opacity: 0, xPercent: -100 },
          { opacity: 0.45, xPercent: 40, ease: 'power1.in', duration: 0.45 },
          0.05
        ).to(
          sheenLeft,
          { opacity: 0, xPercent: 120, ease: 'power1.out', duration: 0.45 },
          0.5
        );
      }

      tl.to(
        right,
        {
          rotateY: 0,
          ease: 'power2.inOut',
          duration: 0.95,
        },
        0.35
      );

      if (sheenRight) {
        tl.fromTo(
          sheenRight,
          { opacity: 0, xPercent: -100 },
          { opacity: 0.45, xPercent: 40, ease: 'power1.in', duration: 0.45 },
          0.35
        ).to(
          sheenRight,
          { opacity: 0, xPercent: 120, ease: 'power1.out', duration: 0.45 },
          0.8
        );
      }

      const playUnfold = () => {
        stage.classList.add('is-scroll-scrubbed');
        left.style.transition = 'none';
        right.style.transition = 'none';
        tl.play();
      };

      const closeFold = () => {
        stage.classList.add('is-scroll-scrubbed');
        left.style.transition = 'none';
        right.style.transition = 'none';
        tl.reverse();
      };

      const st = ScrollTrigger.create({
        trigger: stage,
        start: 'top 85%',
        end: 'bottom 10%',
        invalidateOnRefresh: true,
        onEnter: playUnfold,
        onLeave: closeFold,
        onEnterBack: playUnfold,
        onLeaveBack: closeFold,
      });

      let io: IntersectionObserver | null = null;
      if (typeof IntersectionObserver !== 'undefined') {
        io = new IntersectionObserver(
          (entries) => {
            if (
              entries.some((entry) => entry.isIntersecting) &&
              (tl.progress() === 0 || tl.reversed())
            ) {
              playUnfold();
            }
          },
          { threshold: 0.12 }
        );
        io.observe(stage);
      }

      let refreshTimer: number | null = null;
      const scheduleRefresh = () => {
        if (refreshTimer) window.clearTimeout(refreshTimer);
        refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 120);
      };

      const handleLoad = () => ScrollTrigger.refresh();
      window.addEventListener('load', handleLoad);
      document.fonts?.ready?.then(scheduleRefresh);

      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(scheduleRefresh);
        ro.observe(document.body);
      }

      const rect = stage.getBoundingClientRect();
      if (rect.top <= window.innerHeight * 0.85 && rect.bottom >= window.innerHeight * 0.1) {
        playUnfold();
      }

      return () => {
        if (refreshTimer) window.clearTimeout(refreshTimer);
        window.removeEventListener('load', handleLoad);
        io?.disconnect();
        ro?.disconnect();
        st.kill();
        tl.kill();
        if (tlRef.current === tl) {
          tlRef.current = null;
        }
      };
    });

    mm.add('(max-width: 1023px)', () => {
      tlRef.current = null;
      stage.classList.remove('is-scroll-scrubbed');
      left.style.transition = '';
      right.style.transition = '';
      gsap.set([stage, left, right], { clearProps: 'all' });
      if (shadow) gsap.set(shadow, { clearProps: 'all' });
      if (sheenLeft) gsap.set(sheenLeft, { clearProps: 'all' });
      if (sheenRight) gsap.set(sheenRight, { clearProps: 'all' });
    });

    return () => {
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
      mm.revert();
    };
  }, []);

  const handleServiceSelect = (idx: number) => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSelectedIndex(idx);
      setMobileTab('details');
      return;
    }

    if (idx === selectedIndex || fadeState !== 'visible') return;
    if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);

    setFadeState('fading-out');
    fadeTimerRef.current = window.setTimeout(() => {
      setSelectedIndex(idx);
      setFadeState('fading-in');

      fadeTimerRef.current = window.setTimeout(() => {
        setFadeState('visible');
      }, 300);
    }, 270);
  };

  const handleBookClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (document.getElementById('inquiry-form')) {
      e.preventDefault();
      smoothScrollTo('inquiry-form', { offset: -100 });
    }
  };

  return (
    <section
      id="services-brochure"
      ref={sectionRef}
      className="fold-brochure-section"
      aria-label="Interactive three-fold brochure"
    >
      {/* Mobile Tab Selector (< 1024px) */}
      <div className="fold-brochure__mobile-tabs" role="tablist" aria-label="Brochure sections">
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'about'}
          className={`mobile-tab-btn ${mobileTab === 'about' ? '--active' : ''}`}
          onClick={() => setMobileTab('about')}
        >
          01. Overview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'services'}
          className={`mobile-tab-btn ${mobileTab === 'services' ? '--active' : ''}`}
          onClick={() => setMobileTab('services')}
        >
          02. Services
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'details'}
          className={`mobile-tab-btn ${mobileTab === 'details' ? '--active' : ''}`}
          onClick={() => setMobileTab('details')}
        >
          03. Details
        </button>
      </div>

      <div
        className={`fold-brochure fold-brochure--step-${step}`}
        data-mobile-tab={mobileTab}
        role="region"
        aria-label="Interactive brochure"
        onClick={() => {
          if (step === 0) openBrochure();
        }}
      >
        <div className="fold-brochure__shadow" aria-hidden="true" />

        {/* PANEL 1 (LEFT): BRAND & OVERVIEW PANEL */}
        <div
          className={`fold-brochure__panel fold-brochure__panel--left ${
            mobileTab === 'about' ? 'fold-brochure__panel--active-mobile' : ''
          }`}
          aria-hidden={false}
        >
          {/* Inside Face (visible when unfolded) */}
          <div className="fold-brochure__face fold-brochure__face--left panel-content-inside">
            <div className="fold-brochure__sheen fold-brochure__sheen--left" aria-hidden="true" />
            <div className="inside-cover__eyebrow">
              <span className="inside-cover__eyebrow-text">OUR PROMISE</span>
              <span className="inside-cover__eyebrow-line" />
            </div>

            <div className="inside-cover__mission">
              <h3 className="inside-cover__headline">
                One bonded hub.<br />
                <span className="inside-cover__headline-accent">Total cargo</span><br />
                control.
              </h3>
              <p className="inside-cover__desc">
                Gorod Logistics operates CBW TRV1U001 in Valiyathura, Thiruvananthapuram — ensuring every consignment is weighed, documented, and cleared safely.
              </p>
            </div>

            <div className="inside-cover__stats">
              <div className="inside-stat">
                <Compass size={24} strokeWidth={2} className="inside-stat__icon" />
                <div className="inside-stat__info">
                  <span className="inside-stat__value">1:1</span>
                  <span className="inside-stat__label">BOE to Job Ratio</span>
                </div>
              </div>
              <div className="inside-stat">
                <Scale size={24} strokeWidth={2} className="inside-stat__icon" />
                <div className="inside-stat__info">
                  <span className="inside-stat__value">±5 kg</span>
                  <span className="inside-stat__label">Scale Tolerance</span>
                </div>
              </div>
              <div className="inside-stat">
                <ShieldCheck size={24} strokeWidth={2} className="inside-stat__icon" />
                <div className="inside-stat__info">
                  <span className="inside-stat__value">NDC</span>
                  <span className="inside-stat__label">Dual Gate Lock</span>
                </div>
              </div>
              <div className="inside-stat">
                <FileCheck size={24} strokeWidth={2} className="inside-stat__icon" />
                <div className="inside-stat__info">
                  <span className="inside-stat__value">SOP</span>
                  <span className="inside-stat__label">ICEGATE Returns</span>
                </div>
              </div>
            </div>

            <div className="inside-cover__trust">
              <div className="inside-cover__trust-row">
                <div className="trust-badge">
                  <ShieldCheck size={14} strokeWidth={2.2} className="trust-badge__star" />
                  <span>Customs Act 1962</span>
                </div>
                <div className="trust-badge">
                  <Clock size={14} strokeWidth={2.2} className="trust-badge__star" />
                  <span>24/7 Operations</span>
                </div>
              </div>
              <div className="inside-cover__trust-row">
                <div className="trust-badge">
                  <MapPin size={14} strokeWidth={2.2} className="trust-badge__star" />
                  <span>Valiyathura Port Desk</span>
                </div>
              </div>
            </div>

            <div className="inside-cover__quote-block">
              <blockquote className="inside-cover__quote">
                &ldquo;Every Bill of Entry tracked 1:1. Every scale weight verified before release.&rdquo;
              </blockquote>
              <div className="inside-cover__hashtags">
                <span>#CBWTRV1U001</span>
                <span>#Bond2002591018</span>
                <span>#GorodLogistics</span>
                <span>#Thiruvananthapuram</span>
              </div>
            </div>

            <div className="inside-cover__footer">
              <span className="inside-cover__footer-desktop">SELECT A SERVICE IN THE NEXT PANEL →</span>
              <button
                type="button"
                className="mobile-next-services-btn"
                onClick={() => setMobileTab('services')}
              >
                Explore All Services →
              </button>
            </div>
          </div>

          {/* Cover Face (visible when folded closed) */}
          <div className="fold-brochure__face fold-brochure__face--back panel-content-cover">
            <div className="panel-cover__header">
              <a
                href="/"
                className="panel-cover__logo-wrap"
                aria-label="Gorod Logistics Home"
                onClick={(e) => {
                  if (step === 0) {
                    e.preventDefault();
                    e.stopPropagation();
                    openBrochure();
                  }
                }}
              >
                <img
                  src="/logo-tint.png"
                  alt="Gorod Logistics"
                  width={120}
                  height={58}
                  loading="lazy"
                  decoding="async"
                  className="panel-cover__logo-img"
                />
              </a>
              <div className="panel-cover__tag">
                <span className="panel-cover__tag-text">BONDED CUSTODY</span>
                <span className="panel-cover__tag-text">CBW TRV1U001</span>
                <span className="panel-cover__tag-line" />
              </div>
            </div>

            <div className="panel-cover__center">
              <h2 className="panel-cover__headline">
                Trusted<br />
                cargo care<br />
                in every route.
              </h2>
              <div className="panel-cover__subline">
                <span>PEOPLE &nbsp;/&nbsp; PRECISION &nbsp;/&nbsp; COMPLIANCE</span>
                <span>FOR EVERY CONSIGNMENT.</span>
              </div>
            </div>

            <div className="panel-cover__bottom-tag">
              <span>GOROD LOGISTICS SERVICES REGISTER</span>
              <span>24/7 BONDED WAREHOUSE &amp; GATE</span>
            </div>
          </div>
        </div>

        {/* PANEL 2 (MIDDLE): INTERACTIVE SERVICES SELECTOR */}
        <div
          className={`fold-brochure__panel fold-brochure__panel--middle ${
            mobileTab === 'services' ? 'fold-brochure__panel--active-mobile' : ''
          }`}
          aria-hidden={false}
        >
          <div className="panel-content-selector">
            <div className="selector-header">
              <div className="selector-eyebrow">
                <span className="selector-eyebrow__text">OUR SERVICES</span>
                <span className="selector-eyebrow__line" />
              </div>
              <h3 className="selector-title">
                How can we<br />
                support your cargo?
              </h3>
            </div>

            <div className="selector-list">
              {SERVICES.map((item, idx) => {
                const isActive = selectedIndex === idx;
                const ItemIcon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`selector-item ${isActive ? '--active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleServiceSelect(idx);
                    }}
                    aria-pressed={isActive}
                  >
                    <div className="selector-item__left">
                      <ItemIcon size={24} strokeWidth={2.1} className="selector-item__icon" />
                      <span className="selector-item__title">{item.title}</span>
                    </div>
                    <div className="selector-item__right">
                      <span className="selector-item__index">{item.number}</span>
                      <ChevronRight size={19} strokeWidth={2.2} className="selector-item__arrow" />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="selector-footer">
              <span className="selector-footer__text">BONDED CUSTODY &amp; GATE CONTROL 24/7.</span>
              <span className="selector-footer__line" />
            </div>
          </div>
        </div>

        {/* PANEL 3 (RIGHT): DYNAMIC SERVICE DETAILS */}
        <div
          className={`fold-brochure__panel fold-brochure__panel--right ${
            mobileTab === 'details' ? 'fold-brochure__panel--active-mobile' : ''
          }`}
          data-fade={fadeState}
          aria-hidden={false}
        >
          <div className="fold-brochure__face fold-brochure__face--right panel-content-details">
            <div className="fold-brochure__sheen fold-brochure__sheen--right" aria-hidden="true" />
            <div className="details-flip-wrapper">
              <div className="details-hero">
                <img
                  src={currentService.image}
                  alt={currentService.title}
                  className="details-hero__img"
                  loading="lazy"
                  decoding="async"
                />
                <div className="details-hero__overlay" />
                <div className="details-hero__meta">
                  <div className="details-hero__meta-left">
                    <span className="details-hero__index">
                      {currentService.number} / {String(SERVICES.length).padStart(2, '0')}
                    </span>
                    <span className="details-hero__category">{currentService.category}</span>
                  </div>
                  <div className="details-hero__meta-right">
                    <span>{currentService.topPhraseLine1}</span>
                    <span>{currentService.topPhraseLine2}</span>
                  </div>
                </div>
              </div>

              <div className="details-body">
                <button
                  type="button"
                  className="mobile-back-services-btn"
                  onClick={() => setMobileTab('services')}
                >
                  ← All Services
                </button>
                <div className="details-badge">
                  <CurrentIcon size={18} strokeWidth={2.2} className="details-badge__icon" />
                  <span className="details-badge__text">{currentService.category}</span>
                </div>

                <h3 className="details-headline">{currentService.headline}</h3>
                <p className="details-description">{currentService.description}</p>

                <div className="details-grid">
                  {currentService.capabilities.map((cap) => {
                    const CapIcon = cap.icon;
                    return (
                      <div key={cap.title} className="capability-card">
                        <div className="capability-card__header">
                          <CapIcon size={17} strokeWidth={2.2} className="capability-card__icon" />
                          <span className="capability-card__title">{cap.title}</span>
                        </div>
                        <p className="capability-card__desc">{cap.desc}</p>
                      </div>
                    );
                  })}
                </div>

                <Link
                  to="/contact"
                  onClick={handleBookClick}
                  className="details-cta-btn"
                >
                  <span>ENQUIRE NOW</span>
                  <span className="details-cta-arrow">→</span>
                </Link>
              </div>
            </div>
          </div>

          <div
            className="fold-brochure__face fold-brochure__face--back-cover panel-content-cover"
            aria-hidden="true"
          >
            <div className="panel-cover__header">
              <div className="panel-cover__logo-wrap">
                <img
                  src="/logo-tint.png"
                  alt="Gorod Logistics"
                  width={120}
                  height={58}
                  loading="lazy"
                  decoding="async"
                  className="panel-cover__logo-img"
                />
              </div>
              <div className="panel-cover__tag">
                <span className="panel-cover__tag-text">BONDED CUSTODY</span>
                <span className="panel-cover__tag-text">CBW TRV1U001</span>
                <span className="panel-cover__tag-line" />
              </div>
            </div>

            <div className="panel-cover__center">
              <h2 className="panel-cover__headline">
                Trusted<br />
                cargo care<br />
                in every route.
              </h2>
              <div className="panel-cover__subline">
                <span>PEOPLE &nbsp;/&nbsp; PRECISION &nbsp;/&nbsp; COMPLIANCE</span>
                <span>FOR EVERY CONSIGNMENT.</span>
              </div>
            </div>

            <div className="panel-cover__bottom-tag">
              <span>GOROD LOGISTICS SERVICES REGISTER</span>
              <span>24/7 BONDED WAREHOUSE &amp; GATE</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default BrochureFold;
