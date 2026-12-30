import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { smoothScrollTo } from '../../utils/smoothScroll';
import type { BackgroundVariant } from '../layout/RoadBackground';

gsap.registerPlugin(ScrollTrigger);

interface FreightCategory {
  id: string;
  word: string;
  subtitle: string;
  imageSrc: string;
  alt: string;
  isVan?: boolean;
}

const CATEGORIES_BY_VARIANT: Record<BackgroundVariant, FreightCategory[]> = {
  night: [
    {
      id: 'containers',
      word: 'CONTAINERS',
      subtitle: 'FCL & LCL bonded bay storage, port clearance, and calibrated ±5 kg checks.',
      imageSrc: '/new%20truck%20white.png',
      alt: 'Gorod Logistics 40ft night container truck',
    },
    {
      id: 'trucks',
      word: 'TRUCKS',
      subtitle: 'Scheduled road haulage, OTL-sealed fleet dispatch, and 24/7 gate control.',
      imageSrc: '/Night-Glow%20Gorod%20Logistics%20Truck.png',
      alt: 'Gorod Logistics maroon night container truck',
    },
  ],
  day: [
    {
      id: 'freight',
      word: 'FREIGHT',
      subtitle: 'Air & sea freight handling, customs bonding, and verified cargo movement.',
      imageSrc: '/GOROD%20Logistics%20Container%20Truck.png',
      alt: 'Gorod Logistics container truck',
    },
    {
      id: 'trucks',
      word: 'TRUCKS',
      subtitle: 'Scheduled road haulage, OTL-sealed fleet dispatch, and 24/7 gate control.',
      imageSrc: '/Maroon%20Gorod%20Logistics%20Container%20Truck.png',
      alt: 'Gorod Logistics maroon container truck',
    },
    {
      id: 'containers',
      word: 'CONTAINERS',
      subtitle: 'FCL & LCL bonded bay storage, port clearance, and calibrated ±5 kg checks.',
      imageSrc: '/GOROD%20Logistics%20Container%20Truck.png',
      alt: 'Gorod Logistics 40ft container truck',
    },
    {
      id: 'express',
      word: 'EXPRESS',
      subtitle: 'Rapid last-mile cargo vans and time-sensitive customs-bonded dispatch.',
      imageSrc: '/Top-Down%20GOROD%20Logistics%20Van.png',
      alt: 'Gorod Logistics express cargo van',
      isVan: true,
    },
  ],
};

const VEHICLE_RAW_W = 2172;
const VEHICLE_RAW_H = 724;

interface HeroProps {
  bgVariant?: BackgroundVariant;
}

export const Hero: React.FC<HeroProps> = ({ bgVariant = 'night' }) => {
  const categories = CATEGORIES_BY_VARIANT[bgVariant];
  const mainScreenRef = useRef<HTMLElement>(null);
  const vehicleRefs = useRef<(HTMLDivElement | null)[]>([]);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const wordRepresentingRef = useRef<HTMLDivElement>(null);
  const wordAcrossRef = useRef<HTMLSpanElement>(null);
  const wordCitiesRef = useRef<HTMLSpanElement>(null);
  const loopTlRef = useRef<gsap.core.Timeline | null>(null);

  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const mainScreen = mainScreenRef.current;
    if (!mainScreen) return;

    const vehicles = Array.from(
      mainScreen.querySelectorAll<HTMLDivElement>('.vehicles__unit')
    );
    const words = Array.from(
      mainScreen.querySelectorAll<HTMLSpanElement>('.main-screen__flipper-word')
    );
    const wordRepresenting = wordRepresentingRef.current;
    const wordAcross = wordAcrossRef.current;
    const wordCities = wordCitiesRef.current;

    if (
      vehicles.length !== categories.length ||
      words.length !== categories.length ||
      !wordRepresenting ||
      !wordAcross ||
      !wordCities
    ) {
      return;
    }

    setActiveIdx(0);

    let isDisposed = false;
    let cleanupListeners: (() => void) | null = null;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      const getExitDistance = () => Math.max(window.innerWidth * 1.25, 1400);

      if (prefersReducedMotion) {
        vehicles.forEach((vehicle, idx) => {
          gsap.set(vehicle, { opacity: idx === 0 ? 1 : 0, x: 0 });
        });
        gsap.set([wordRepresenting, words[0], wordAcross, wordCities], { opacity: 1, y: 0 });
        gsap.set(['.main-screen__sub-row', '.main-screen__bottom-bar'], { opacity: 1, y: 0 });
        words.slice(1).forEach((word) => {
          gsap.set(word, { opacity: 0 });
        });
        return;
      }

      // Keep first truck partially in frame on mount for fast LCP; others wait off-screen left
      vehicles.forEach((vehicle, idx) => {
        gsap.set(vehicle, {
          opacity: 1,
          x: () => (idx === 0 ? -Math.round(window.innerWidth * 0.18) : -getExitDistance()),
        });
      });

      gsap.set(wordRepresenting, { opacity: 1, y: -12 });
      gsap.set([words[0], wordAcross, wordCities], { opacity: 1, y: 12 });
      gsap.set(['.main-screen__sub-row', '.main-screen__bottom-bar'], {
        opacity: 1,
        y: 10,
      });

      words.slice(1).forEach((word) => {
        gsap.set(word, {
          opacity: 0,
          rotateX: -90,
          y: 15,
        });
      });

      // Continuous loop cycling seamlessly through all vehicles (matches Marine ship carousel)
      const startCycle = () => {
        loopTlRef.current?.kill();

        const playStep = (i: number) => {
          if (isDisposed) return;
          const currentVehicle = vehicles[i];
          const currentWord = words[i];
          const nextIdx = (i + 1) % categories.length;
          const nextVehicle = vehicles[nextIdx];
          const nextWord = words[nextIdx];
          const exitDuration = 1.65;
          const nextEntryDuration = 1.75;
          const nextEntryStart = 0.85;

          // Reset every vehicle to a known position so stale transforms never streak across
          vehicles.forEach((vehicle, vehicleIdx) => {
            gsap.set(vehicle, {
              opacity: 1,
              x: vehicleIdx === i ? 0 : -getExitDistance(),
            });
          });

          const tl = gsap.timeline({
            onComplete: () => playStep(nextIdx),
          });
          loopTlRef.current = tl;

          // 1. Current word flips up and out
          tl.to(
            currentWord,
            {
              rotateX: 90,
              y: -15,
              opacity: 0,
              duration: 0.5,
              ease: 'power2.in',
            },
            0
          );

          // 2. Current vehicle drives forward off to the RIGHT
          tl.to(
            currentVehicle,
            {
              x: () => getExitDistance(),
              duration: exitDuration,
              ease: 'power2.in',
            },
            0
          );

          // 3. Next word flips in from below
          tl.fromTo(
            nextWord,
            {
              rotateX: -90,
              y: 15,
              opacity: 0,
            },
            {
              rotateX: 0,
              y: 0,
              opacity: 1,
              duration: 0.45,
              ease: 'back.out(1.3)',
            },
            0.2
          );

          tl.call(() => setActiveIdx(nextIdx), [], 0.25);

          // 4. Reset current word for next round
          tl.set(
            currentWord,
            {
              rotateX: -90,
              y: 15,
              opacity: 0,
            },
            0.8
          );

          // 5. Park departed vehicle back off-screen left
          tl.set(
            currentVehicle,
            {
              x: () => -getExitDistance(),
            },
            exitDuration
          );

          // 6. Drive next vehicle in from left during handoff so the highway stays alive
          tl.fromTo(
            nextVehicle,
            {
              x: () => -getExitDistance(),
            },
            {
              x: 0,
              duration: nextEntryDuration,
              ease: 'power2.out',
              immediateRender: false,
            },
            nextEntryStart
          );

          tl.to({}, { duration: 3.0 });
        };

        playStep(0);
        const rect = mainScreen.getBoundingClientRect();
        if (rect.bottom <= 40) {
          loopTlRef.current?.pause();
        }
      };

      const entranceTl = gsap.timeline({
        onComplete: startCycle,
      });

      entranceTl
        .to(
          vehicles[0],
          {
            x: 0,
            duration: 0.75,
            ease: 'power3.out',
          },
          0
        )
        .to(
          [wordRepresenting, words[0], wordAcross, wordCities],
          {
            y: 0,
            duration: 0.45,
            stagger: 0.04,
            ease: 'power2.out',
          },
          0
        )
        .to(
          ['.main-screen__sub-row', '.main-screen__bottom-bar'],
          {
            y: 0,
            duration: 0.45,
            stagger: 0.05,
            ease: 'power2.out',
          },
          0.05
        )
        .to({}, { duration: 2.6 });

      ScrollTrigger.create({
        trigger: mainScreen,
        start: 'top bottom',
        end: 'bottom 40px',
        onLeave: () => loopTlRef.current?.pause(),
        onEnterBack: () => {
          if (entranceTl.progress() < 1) entranceTl.progress(1);
          loopTlRef.current?.play();
        },
      });

      const handleUserScroll = () => {
        if (entranceTl.progress() < 1) {
          entranceTl.progress(1);
        }
      };
      window.addEventListener('wheel', handleUserScroll, { passive: true, once: true });
      window.addEventListener('touchstart', handleUserScroll, { passive: true, once: true });
      cleanupListeners = () => {
        window.removeEventListener('wheel', handleUserScroll);
        window.removeEventListener('touchstart', handleUserScroll);
      };
    }, mainScreen);

    return () => {
      isDisposed = true;
      cleanupListeners?.();
      loopTlRef.current?.kill();
      ctx.revert();
    };
  }, [categories]);

  const handleExploreClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    smoothScrollTo('services', { offset: -80 });
  };

  return (
    <section id="main-screen" ref={mainScreenRef} className="main-screen">
      <h1 className="sr-only">
        Gorod Logistics — Representing Containers, Trucks, and Freight Across Cities
      </h1>

      <div className="main-screen__main">
        <div className="main-screen__row --top">
          <div className="main-screen__main-title --line-0">
            <div ref={wordRepresentingRef} className="main-screen__main-title-text">
              Representing
            </div>
          </div>
        </div>

        <div className="main-screen__row --bottom">
          <div className="main-screen__main-title --line-1">
            <div className="main-screen__flipper">
              <span className="main-screen__flipper-spacer" aria-hidden="true">
                CONTAINERS
              </span>
              {categories.map((item, idx) => (
                <span
                  key={`${bgVariant}-${item.id}`}
                  ref={(el) => {
                    wordRefs.current[idx] = el;
                  }}
                  className="main-screen__main-title-text main-screen__flipper-word"
                >
                  {item.word}
                </span>
              ))}
            </div>
          </div>

          <div className="main-screen__main-title --line-2">
            <div className="main-screen__main-title-text">
              <span ref={wordAcrossRef} className="inline-block">
                Across
              </span>{' '}
              <span ref={wordCitiesRef} className="inline-block">
                Cities
              </span>
            </div>
          </div>
        </div>

        <div className="main-screen__sub-row">
          <p className="main-screen__subtitle">
            {categories[activeIdx]?.subtitle ?? categories[0].subtitle}
            <br />
            Bonded custody from air &amp; sea ports to every inland hub.
          </p>

          <a
            href="#services"
            onClick={handleExploreClick}
            className="main-screen__explore"
            aria-label="Explore our services"
          >
            <div className="main-screen__explore-circle">
              <ArrowDown size={15} />
            </div>
            <div className="main-screen__explore-text">
              <span>EXPLORE</span>
              <span>OUR SERVICES</span>
            </div>
          </a>
        </div>
      </div>

      {/* Primary Visual: Multi-Vehicle Presentation across highway bridge */}
      <div className="vehicles">
        <div className="vehicles__glow" />
        {categories.map((item, idx) => (
          <div
            key={`${bgVariant}-${item.id}`}
            ref={(el) => {
              vehicleRefs.current[idx] = el;
            }}
            className={`vehicles__unit --${item.id}`}
            aria-hidden={idx !== activeIdx}
          >
            <img
              src={item.imageSrc}
              width={VEHICLE_RAW_W}
              height={VEHICLE_RAW_H}
              alt={item.alt}
              className={`vehicles__img${item.isVan ? ' vehicles__img--van' : ''}`}
              loading="eager"
              fetchPriority={idx === 0 ? 'high' : 'low'}
              decoding={idx === 0 ? 'sync' : 'async'}
            />
          </div>
        ))}
      </div>

      {/* Bottom Timeline & Pagination Bar synced with active freight category */}
      <div className="main-screen__bottom-bar">
        <div className="main-screen__dots">
          {categories.map((item, idx) => (
            <span
              key={item.id}
              className={`main-screen__dot ${activeIdx === idx ? '--active' : ''}`}
            />
          ))}
        </div>
        <div className="main-screen__line" />
        <div className="main-screen__numbers">
          {categories.map((item, idx) => (
            <span
              key={item.id}
              className={`main-screen__num ${activeIdx === idx ? '--active' : ''}`}
            >
              {String(idx + 1).padStart(2, '0')}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Hero;
