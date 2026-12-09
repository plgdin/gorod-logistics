import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import './kv.css';

declare global {
  interface Window {
    __recTime?: (video: HTMLVideoElement, t: number) => number;
  }
}

const CLIP_1080 =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/409763c0-95f4-49d3-a601-dc564d55072b.mp4';
const CLIP_720 =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/b3718419-7a0a-478d-bfb0-0ff8bef7f3f7.mp4';
const POSTER =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/2307e4bf-be39-42b4-b579-e168aeccabf0.jpg';

const services = [
  {
    title: ['Air', 'freight'],
    body: 'Express, priority and deferred options across global lanes, booked and tracked end to end.',
    icon: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M24 4.5c2.3 0 3.6 2.1 3.6 5.2v8.5L42 26.7v3.9l-14.4-3.6v6.9l4.6 3.6v2.9L24 38l-8.2 2.4v-2.9l4.6-3.6v-6.9L6 30.6v-3.9l14.4-8.5V9.7c0-3.1 1.3-5.2 3.6-5.2Z" />
      </svg>
    ),
  },
  {
    title: ['Ocean', 'freight'],
    body: 'FCL and LCL sailings on every major trade lane, with carrier choice based on cost and transit time.',
    icon: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 28.5h34l-4.4 9H11.4L7 28.5Z" />
        <path d="M3 39.5c3.1 2.3 6.2 2.3 9.3 0 3.1 2.3 6.2 2.3 9.3 0 3.1 2.3 6.2 2.3 9.3 0 3.1 2.3 6.2 2.3 9.3 0" />
        <path d="M13.5 28.5v-9h8.2v9M22.6 28.5V13.9h8.2v14.6M31.8 28.5v-7.8h6.4v7.8" />
        <path d="M26.7 13.9V6.8" />
      </svg>
    ),
  },
  {
    title: ['Customs', 'brokerage'],
    body: 'Licensed in-house brokers for classification, duties and inspections, so goods clear first time.',
    icon: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11.5 4.5h17l9 9v30h-26v-39Z" />
        <path d="M28.5 4.5v9h9" />
        <path d="M17.5 24.5l4.1 4.1 9.2-9.2" />
        <path d="M17.5 34.2h13" />
      </svg>
    ),
  },
  {
    title: ['Warehousing', 'and 3PL'],
    body: 'Bonded and general storage, pick and pack, and distribution that plugs straight into transport.',
    icon: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4.5 21.5 24 7.5l19.5 14" />
        <path d="M8.8 21.5v21h30.4v-21" />
        <path d="M8.8 32h30.4" />
        <path d="M19 42.5v-13h10v13" />
        <path d="M14.5 21.5h19" />
      </svg>
    ),
  },
  {
    title: ['Project', 'cargo'],
    body: 'Oversized and heavy-lift moves, engineered, permitted and escorted from factory to foundation.',
    icon: (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4.5 6.5h39M9.5 6.5v10M38.5 6.5v10" />
        <path d="M24 6.5v13" />
        <path d="M20 19.5h8v4h-8z" />
        <path d="M24 23.5v4.4" />
        <path d="M24 27.9c0 4.2 3.1 6.7 6.2 6.7 3 0 5.8-2.3 5.8-5.7h-3.7c0 1.8-1 2.1-2.1 2.1-1.4 0-2.4-.8-2.4-3.1" />
        <path d="M8.5 42.5h23v-4.4h-23z" />
      </svg>
    ),
  },
];

export const KVFreightHero: React.FC = () => {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousTitle = document.title;
    const previousDescription = document
      .querySelector<HTMLMetaElement>('meta[name="description"]')
      ?.getAttribute('content');
    const previousBodyBackground = document.body.style.backgroundColor;
    const previousBodyColor = document.body.style.color;
    const previousBodyOverflowX = document.body.style.overflowX;

    document.title = 'Gorod Logistics — Freight, handled';
    const metaDescription = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (metaDescription) {
      metaDescription.setAttribute(
        'content',
        'Gorod Logistics is a customs-bonded freight and warehousing group in Thiruvananthapuram, Kerala. Air, ocean, customs, warehousing and cargo handling, origin to destination.'
      );
    }
    document.body.style.backgroundColor = '#fff';
    document.body.style.color = '#111';
    document.body.style.overflowX = 'hidden';
    window.scrollTo(0, 0);

    return () => {
      document.title = previousTitle;
      if (metaDescription && previousDescription != null) {
        metaDescription.setAttribute('content', previousDescription);
      }
      document.body.style.backgroundColor = previousBodyBackground;
      document.body.style.color = previousBodyColor;
      document.body.style.overflowX = previousBodyOverflowX;
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const track = root.querySelector<HTMLElement>('.kv-track')!;
    const scene = root.querySelector<HTMLElement>('.kv-scene')!;
    const video = root.querySelector<HTMLVideoElement>('.kv-clip')!;
    const letters = root.querySelector<HTMLElement>('.kv-letters')!;
    const strip = root.querySelector<HTMLElement>('.kv-strip')!;
    const readout = root.querySelector<HTMLElement>('.kv-readout')!;
    const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-kv-card]'));

    if (!track || !scene || !video || !letters || !strip || !readout) return;

    const A = 2.4;
    const CLIP_SECONDS = 4.04;
    const SEEK_EPSILON = 1 / 60;
    const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

    let vw = 0;
    let vh = 0;
    let stripWidth = 0;
    let lettersWidth = 0;
    let B = 0;
    let maxScroll = 0;
    let duration = CLIP_SECONDS;
    let currentTime = 0;
    let targetTime = 0;
    let lastScroll = 0;
    let lastFrame = performance.now();
    let speed = 0;
    let raf = 0;
    let resizeRaf = 0;
    let draggingRec = false;
    let recAnimation: Animation | null = null;
    let disposed = false;

    const isPortraitLayout = () =>
      window.matchMedia('(max-width: 767px), (orientation: portrait)').matches;

    function sizeClip() {
      const portrait = isPortraitLayout();
      let width: number;
      let height: number;
      let left: number;
      let top: number;

      if (portrait) {
        width = vw * 1.55;
        height = (width * 9) / 16;
        left = vw / 2 - width * 0.4;
        top = vh * 0.36 - 0.448 * height;
      } else {
        const scale = Math.max(vw / 1920, vh / 1080);
        width = 1920 * scale;
        height = 1080 * scale;
        left = (vw - width) / 2;
        top = (vh - height) / 2;
      }

      video.style.width = `${width}px`;
      video.style.height = `${height}px`;
      video.style.left = `${left}px`;
      video.style.top = `${top}px`;

      const edge = top + height * 0.448;
      scene.style.setProperty('--kv-edge', `${Math.round(edge * 100) / 100}px`);
    }

    function seekIfNeeded() {
      if (video.readyState < 1) return;
      if (video.seeking) return;
      if (Math.abs(video.currentTime - currentTime) > SEEK_EPSILON) {
        video.currentTime = currentTime;
      }
    }

    function speedForFrame(now: number) {
      const dt = Math.max(1, now - lastFrame);
      const dy = Math.abs(window.scrollY - lastScroll);
      const instant = Math.min(99, ((dy / dt) * 1000) / 32);
      speed += (instant - speed) * 0.18;
      if (speed < 0.15) speed = 0;
      lastFrame = now;
      lastScroll = window.scrollY;
      return speed;
    }

    function updateScene(y: number, now: number, allowVideo = true) {
      const aPx = A * vh;
      const bPx = B * vh;
      const q = clamp(y / aPx, 0, 1);
      const r = clamp((y - aPx) / bPx, 0, 1);

      targetTime = q * (duration - 1 / 48);
      if (allowVideo) {
        currentTime += (targetTime - currentTime) * 0.2;
        seekIfNeeded();
      }

      const stripX = vw - r * (stripWidth + 0.45 * vw);
      strip.style.transform = `translate3d(${stripX}px,0,0)`;

      const lettersX = vw - r * (lettersWidth + vw);
      letters.style.transform = `translate3d(${lettersX}px,0,0)`;

      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const cardLeft = stripX + card.offsetLeft;
        const s = clamp((0.98 - cardLeft / vw) / 0.3, -0.4, 1.6) * 100;
        card.style.setProperty('--s', `${s}%`);
      }

      const settled = q >= 0.94;
      if (settled !== scene.classList.contains('is-settled')) {
        scene.classList.toggle('is-settled', settled);
      }

      const currentSpeed = speedForFrame(now);
      if (settled) {
        const v = Math.round(currentSpeed);
        readout.textContent = `${String(clamp(v, 0, 99)).padStart(2, '0')} KM/H`;
      }
    }

    function measure() {
      if (disposed) return;
      vw = window.innerWidth;
      vh = scene.offsetHeight || window.innerHeight;

      sizeClip();

      stripWidth = strip.offsetWidth;
      lettersWidth = letters.offsetWidth;
      B = ((stripWidth + 0.45 * vw) / vw) * 1.1;
      maxScroll = (A + B) * vh;

      track.style.height = `${(1 + A + B) * vh}px`;
      updateScene(window.scrollY, performance.now(), false);
    }

    function setSourceForWidth() {
      const src = window.innerWidth <= 900 ? CLIP_720 : CLIP_1080;
      if (video.getAttribute('src') !== src) {
        video.setAttribute('src', src);
        video.load();
      }
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      if (disposed) return;

      if (recAnimation && !draggingRec) {
        const p =
          parseFloat(
            getComputedStyle(document.documentElement).getPropertyValue('--rec-p')
          ) || 0;
        window.scrollTo(0, p * maxScroll);
      }

      updateScene(window.scrollY, now);
    }

    /* Recorder mode: ?rec=1, or deterministic calls via window.__recTime. */
    function cubicBezierY(x: number, x1: number, y1: number, x2: number, y2: number) {
      let lo = 0;
      let hi = 1;
      let t = x;
      for (let i = 0; i < 12; i++) {
        const xt = 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
        if (xt < x) lo = t;
        else hi = t;
        t = (lo + hi) / 2;
      }
      const mt = 1 - t;
      return 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t;
    }

    function recProgress(t: number) {
      const total = 11;
      const tt = clamp(t, 0, total) / total;
      const hold = 0.04;
      const start = 0.04;
      const end = 0.96;
      if (tt <= hold) return 0.04;
      if (tt >= end) return 0.96;
      const x = (tt - hold) / (end - hold);
      return start + (end - start) * cubicBezierY(x, 0.4, 0.05, 0.55, 0.95);
    }

    function scriptedSpeed(t: number) {
      if (!maxScroll) return 0;
      const h = 1 / 60;
      const a = recProgress(Math.max(0, t - h));
      const b = recProgress(Math.min(11, t + h));
      return Math.min(99, (Math.abs(b - a) * maxScroll) / (2 * h) / 32);
    }

    function installRecorder() {
      if (!new URLSearchParams(window.location.search).has('rec')) return;

      try {
        CSS.registerProperty({
          name: '--rec-p',
          syntax: '<number>',
          inherits: true,
          initialValue: '0',
        });
      } catch {
        /* already registered or unsupported */
      }

      try {
        recAnimation = document.documentElement.animate(
          [
            { '--rec-p': 0.04, offset: 0 },
            { '--rec-p': 0.04, offset: 0.04, easing: 'cubic-bezier(.4,.05,.55,.95)' },
            { '--rec-p': 0.96, offset: 0.96 },
            { '--rec-p': 0.96, offset: 1 },
          ] as unknown as Keyframe[],
          { duration: 11000, fill: 'both', iterations: 1 }
        );
      } catch {
        recAnimation = null;
      }

      window.__recTime = (el, t) => {
        draggingRec = true;
        try {
          recAnimation?.pause();
        } catch {
          /* no-op */
        }
        const p = recProgress(t);
        window.scrollTo(0, p * maxScroll);
        updateScene(window.scrollY, performance.now(), false);

        const target = clamp(p * (A + B) * vh, 0, maxScroll);
        const q = clamp(target / (A * vh), 0, 1);
        const clipTime = q * (duration - 1 / 48);
        const speedNow = Math.round(scriptedSpeed(t));
        if (q >= 0.94) {
          readout.textContent = `${String(clamp(speedNow, 0, 99)).padStart(2, '0')} KM/H`;
        }
        if (el) {
          el.pause();
          el.currentTime = clipTime;
          currentTime = clipTime;
          targetTime = clipTime;
        }
        return clipTime;
      };
    }

    const onLoadedMetadata = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) duration = video.duration;
      video.pause();
      if (video.currentTime !== 0) video.currentTime = 0;
    };
    const onSeeked = () => seekIfNeeded();
    const onLoadedData = () => {
      video.pause();
      seekIfNeeded();
    };
    const onResize = () => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        setSourceForWidth();
        measure();
      });
    };
    const onLoad = () => {
      stripWidth = strip.offsetWidth;
      lettersWidth = letters.offsetWidth;
      measure();
    };

    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('loadeddata', onLoadedData);
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('load', onLoad);

    let resizeObserver: ResizeObserver | null = null;
    if ('ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(() => {
        const oldWidth = stripWidth;
        stripWidth = strip.offsetWidth;
        lettersWidth = letters.offsetWidth;
        if (stripWidth !== oldWidth) measure();
      });
      resizeObserver.observe(strip);
    }

    setSourceForWidth();
    installRecorder();
    measure();
    void document.fonts?.ready.then(() => {
      if (!disposed) {
        stripWidth = strip.offsetWidth;
        lettersWidth = letters.offsetWidth;
        measure();
      }
    });
    lastScroll = window.scrollY;
    raf = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(resizeRaf);
      resizeObserver?.disconnect();
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('loadeddata', onLoadedData);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('load', onLoad);
      recAnimation?.cancel();
      if (window.__recTime) delete window.__recTime;
      video.pause();
    };
  }, []);

  return (
    <div className="kv" ref={rootRef}>
      <main className="kv-track">
        <header className="kv-nav">
          <Link className="kv-brand" to="/" aria-label="Gorod Logistics home">
            GOROD
          </Link>
          <nav className="kv-nav-right" aria-label="Main">
            <Link className="kv-nav-link" to="/services">
              &#8599; Menu
            </Link>
            <Link className="kv-nav-link kv-follow" to="/contact">
              Follow
            </Link>
            <Link className="kv-nav-pill" to="/contact">
              Work with us
            </Link>
          </nav>
        </header>

        <section className="kv-scene" aria-label="Gorod Logistics freight handling and services">
          <h1 className="kv-sr-only">
            Gorod Logistics — customs-bonded warehousing, air and sea freight services in
            Thiruvananthapuram, Kerala
          </h1>
          <video
            className="kv-clip"
            muted
            playsInline
            preload="auto"
            poster={POSTER}
            aria-hidden="true"
            tabIndex={-1}
          />

          <div className="kv-letters" aria-hidden="true">
            OUR SERVICES
          </div>

          <div className="kv-readout" aria-hidden="true">
            00 KM/H
          </div>

          <div className="kv-band" id="kv-services">
            <div className="kv-strip">
              <div className="kv-lead">
                <h2>
                  <span>EVERYTHING YOUR</span>
                  <span>FREIGHT NEEDS.</span>
                  <span className="kv-accent">UNDER ONE GROUP.</span>
                </h2>
                <div className="kv-copy">
                  <p>
                    From air to sea, from customs clearance to the last mile, we bring decades
                    of practice to every freight discipline.
                  </p>
                  <p>
                    One integrated network means one partner, one point of contact and full
                    visibility from origin to destination.
                  </p>
                </div>
              </div>

              {services.map((service) => (
                <article className="kv-card" data-kv-card key={service.title.join(' ')}>
                  {service.icon}
                  <h3 className="kv-sweep">
                    <span>{service.title[0]}</span>
                    <span>{service.title[1]}</span>
                  </h3>
                  <p className="kv-sweep">{service.body}</p>
                </article>
              ))}
            </div>

            <Link className="kv-band-pill" to="/services">
              Our services
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
};
