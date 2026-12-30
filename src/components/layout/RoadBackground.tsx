import React, { useEffect, useRef } from 'react';

interface RoadSlice {
  id: number;
  src: string;
}

export type BackgroundVariant = 'night' | 'day';

interface RoadBackgroundProps {
  variant?: BackgroundVariant;
}

interface VariantRoadMetrics {
  slices: RoadSlice[];
  heroRoadCenterRatio: number;
  heroRoadHeightRatio: number;
  heroRoadTargetRatio: number;
}

const VARIANT_CONFIG: Record<BackgroundVariant, VariantRoadMetrics> = {
  night: {
    slices: [
      { id: 1, src: '/new%20bg%20night.png' },
      { id: 2, src: '/2.png' },
      { id: 3, src: '/3.png' },
      { id: 4, src: '/footer1.png' },
    ],
    // Highway asphalt spans y=382..610 (center 496/941 = 0.527, height 228/941 = 0.242; 0.205 sizes truck to clear curbs cleanly)
    heroRoadCenterRatio: 0.527,
    heroRoadHeightRatio: 0.205,
    heroRoadTargetRatio: 0.455,
  },
  day: {
    slices: [
      { id: 1, src: '/Hero%20Day.png' },
      { id: 2, src: '/2%20day.png' },
      { id: 3, src: '/3%20day.png' },
      { id: 4, src: '/Footer%20day.png' },
    ],
    heroRoadCenterRatio: 0.506,
    heroRoadHeightRatio: 0.188,
    heroRoadTargetRatio: 0.455,
  },
};

const RAW_W = 1672;
const RAW_H = 941;
const ASPECT = RAW_W / RAW_H;
const HERO_ZOOM = 1.22;

export const RoadBackground: React.FC<RoadBackgroundProps> = ({ variant = 'night' }) => {
  const {
    slices: sections,
    heroRoadCenterRatio,
    heroRoadHeightRatio,
    heroRoadTargetRatio,
  } = VARIANT_CONFIG[variant];
  const trackRef = useRef<HTMLDivElement>(null);
  const sliceRefs = useRef<(HTMLDivElement | null)[]>([]);
  const heroImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let maxTravel = 0;
    let heroCropTop = 0;

    const updatePosition = () => {
      const vh = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      const maxScroll = Math.max(1, docHeight - vh);
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const progress = Math.min(1, Math.max(0, scrollY / maxScroll));
      const travelRange = Math.max(0, maxTravel - heroCropTop);
      const translateY = -heroCropTop - progress * travelRange;
      track.style.transform = `translate3d(-50%, ${translateY}px, 0)`;
    };

    const updateSizing = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      // Each slice covers at least vh and vw while preserving aspect ratio
      const secH = Math.max(vh, Math.round(vw / ASPECT));
      const secW = Math.max(vw, Math.round(secH * ASPECT));

      // Center slice 0 vertically when viewport is wider than 16:9
      heroCropTop = Math.round(Math.max(0, secH - vh) / 2);

      // Zoom slice 0 slightly and align highway center cleanly without exposing slice edges
      const baseCenterInSlice = secH * heroRoadCenterRatio;
      const minCenterInSlice = secH - secH * (1 - heroRoadCenterRatio) * HERO_ZOOM;
      const maxCenterInSlice = secH * heroRoadCenterRatio * HERO_ZOOM;
      const desiredCenterInSlice = heroCropTop + vh * heroRoadTargetRatio;
      const clampedCenterInSlice = Math.max(
        minCenterInSlice,
        Math.min(maxCenterInSlice, desiredCenterInSlice)
      );
      const heroShiftY = clampedCenterInSlice - baseCenterInSlice;
      const viewportRoadY = clampedCenterInSlice - heroCropTop;
      const roadDeckH = Math.round(secH * heroRoadHeightRatio * HERO_ZOOM);

      if (heroImgRef.current) {
        heroImgRef.current.style.transformOrigin = `50% ${heroRoadCenterRatio * 100}%`;
        heroImgRef.current.style.transform = `translate3d(0, ${heroShiftY}px, 0) scale(${HERO_ZOOM})`;
      }

      document.documentElement.style.setProperty('--hero-road-y', `${Math.round(viewportRoadY)}px`);
      document.documentElement.style.setProperty('--hero-road-h', `${roadDeckH}px`);

      // Overlap adjacent slices so CSS mask-image feathering removes all stitch seams
      const blendOverlap = Math.round(Math.min(150, secH * 0.14));
      const totalTrackH = secH * sections.length - blendOverlap * (sections.length - 1);
      maxTravel = Math.max(0, totalTrackH - vh);

      track.style.width = `${secW}px`;
      track.style.height = `${totalTrackH}px`;

      sections.forEach((_, idx) => {
        const sliceEl = sliceRefs.current[idx];
        if (!sliceEl) return;
        const sliceTop = idx === 0 ? 0 : idx * (secH - blendOverlap);
        sliceEl.style.top = `${sliceTop}px`;
        sliceEl.style.height = `${secH}px`;
        sliceEl.style.width = `${secW}px`;
      });

      updatePosition();
    };

    updateSizing();
    window.addEventListener('scroll', updatePosition, { passive: true });
    window.addEventListener('resize', updateSizing, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      updateSizing();
    });
    resizeObserver.observe(document.body);

    return () => {
      window.removeEventListener('scroll', updatePosition);
      window.removeEventListener('resize', updateSizing);
      resizeObserver.disconnect();
    };
  }, [sections, heroRoadCenterRatio, heroRoadHeightRatio, heroRoadTargetRatio]);

  return (
    <div
      className={`fixed-road-bg ${variant === 'day' ? 'fixed-road-bg--day' : ''}`}
      aria-hidden="true"
    >
      <div className="fixed-road-bg__track" ref={trackRef}>
        {sections.map((sec, idx) => (
          <div
            key={`${variant}-${sec.id}`}
            ref={(el) => {
              sliceRefs.current[idx] = el;
            }}
            className="road-slice-wrap"
          >
            <img
              ref={idx === 0 ? heroImgRef : undefined}
              src={sec.src}
              width={RAW_W}
              height={RAW_H}
              alt=""
              className="road-slice-img"
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding={idx === 0 ? 'sync' : 'async'}
              fetchPriority={idx === 0 ? 'high' : 'low'}
            />
          </div>
        ))}
      </div>
      <div className="fixed-road-bg__overlay" />
    </div>
  );
};

