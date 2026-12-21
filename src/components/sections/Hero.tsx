import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { smoothScrollTo } from '../../utils/smoothScroll';

gsap.registerPlugin(ScrollTrigger);

interface FreightCategory {
  id: string;
  word: string;
  subtitle: string;
}

const CATEGORIES: FreightCategory[] = [
  {
    id: 'freight',
    word: 'FREIGHT',
    subtitle: 'UK & international freight handling, customs bonding, and verified cargo movement.',
  },
  {
    id: 'trucks',
    word: 'TRUCKS',
    subtitle: 'Scheduled road haulage, OTL-sealed fleet dispatch, and 24/7 port-to-depot gate control.',
  },
  {
    id: 'containers',
    word: 'CONTAINERS',
    subtitle: 'FCL & LCL bonded bay storage, port clearance, and calibrated ±5 kg weighbridge checks.',
  },
  {
    id: 'uk-cargo',
    word: 'UK CARGO',
    subtitle: 'Dedicated UK–India bonded corridors, air & sea cargo custody, and Ex-Bond release.',
  },
];

export const Hero: React.FC = () => {
  const mainScreenRef = useRef<HTMLElement>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const wordRepresentingRef = useRef<HTMLDivElement>(null);
  const wordAcrossRef = useRef<HTMLSpanElement>(null);
  const wordCitiesRef = useRef<HTMLSpanElement>(null);
  const loopTlRef = useRef<gsap.core.Timeline | null>(null);

  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const mainScreen = mainScreenRef.current;
    if (!mainScreen) return;

    const words = Array.from(
      mainScreen.querySelectorAll<HTMLSpanElement>('.main-screen__flipper-word')
    );
    const wordRepresenting = wordRepresentingRef.current;
    const wordAcross = wordAcrossRef.current;
    const wordCities = wordCitiesRef.current;

    if (
      words.length !== CATEGORIES.length ||
      !wordRepresenting ||
      !wordAcross ||
      !wordCities
    ) {
      return;
    }

    const ctx = gsap.context(() => {
      gsap.set(wordRepresenting, { opacity: 1, y: -10 });
      gsap.set([words[0], wordAcross, wordCities], { opacity: 1, y: 10 });
      gsap.set(['.main-screen__sub-row', '.main-screen__bottom-bar'], {
        opacity: 1,
        y: 8,
      });

      words.slice(1).forEach((word) => {
        gsap.set(word, {
          opacity: 0,
          rotateX: -90,
          y: 15,
        });
      });

      const startCycle = () => {
        loopTlRef.current?.kill();

        const playStep = (i: number) => {
          const currentWord = words[i];
          const nextIdx = (i + 1) % CATEGORIES.length;
          const nextWord = words[nextIdx];

          const tl = gsap.timeline({
            onComplete: () => playStep(nextIdx),
          });
          loopTlRef.current = tl;

          tl.to(
            currentWord,
            {
              rotateX: 90,
              y: -15,
              opacity: 0,
              duration: 0.45,
              ease: 'power2.in',
            },
            0
          );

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
            0.18
          );

          tl.call(() => setActiveIdx(nextIdx), [], 0.22);

          tl.set(
            currentWord,
            {
              rotateX: -90,
              y: 15,
              opacity: 0,
            },
            0.75
          );

          tl.to({}, { duration: 2.8 });
        };

        playStep(0);
      };

      const entranceTl = gsap.timeline({
        onComplete: startCycle,
      });

      entranceTl
        .to(
          [wordRepresenting, words[0], wordAcross, wordCities],
          {
            y: 0,
            duration: 0.5,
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
          0.06
        )
        .to({}, { duration: 2.4 });

      ScrollTrigger.create({
        trigger: mainScreen,
        start: 'top top',
        end: 'bottom top',
        onLeave: () => loopTlRef.current?.pause(),
        onEnterBack: () => {
          if (entranceTl.progress() < 1) entranceTl.progress(1);
          loopTlRef.current?.play();
        },
      });
    }, mainScreen);

    return () => {
      loopTlRef.current?.kill();
      ctx.revert();
    };
  }, []);

  const handleExploreClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    smoothScrollTo('services', { offset: -80 });
  };

  return (
    <section id="main-screen" ref={mainScreenRef} className="main-screen">
      <h1 className="sr-only">
        Gorod Logistics — Representing Freight, Trucks, Containers, and UK Cargo Across Cities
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
              {CATEGORIES.map((item, idx) => (
                <span
                  key={item.id}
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
            {CATEGORIES[activeIdx].subtitle}
            <br />
            Bonded custody from UK &amp; international ports to every inland hub.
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

      {/* Bottom Timeline & Pagination Bar synced with active freight category */}
      <div className="main-screen__bottom-bar">
        <div className="main-screen__dots">
          {CATEGORIES.map((item, idx) => (
            <span
              key={item.id}
              className={`main-screen__dot ${activeIdx === idx ? '--active' : ''}`}
            />
          ))}
        </div>
        <div className="main-screen__line" />
        <div className="main-screen__numbers">
          {CATEGORIES.map((item, idx) => (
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
