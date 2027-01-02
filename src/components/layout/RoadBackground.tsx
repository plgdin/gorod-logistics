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
  heroZoom: number;
}

const VARIANT_CONFIG: Record<BackgroundVariant, VariantRoadMetrics> = {
  night: {
    slices: [
      { id: 1, src: '/opt/hero-night.webp' },
      { id: 2, src: '/opt/night-2.webp' },
      { id: 3, src: '/opt/night-3.webp' },
      { id: 4, src: '/opt/night-footer.webp' },
    ],
    // 1:1 matched pair with single dashed centerline at y=402/756 (0.5317)
    heroRoadCenterRatio: 0.5317,
    heroRoadHeightRatio: 0.205,
    heroRoadTargetRatio: 0.455,
    heroZoom: 1.22,
  },
  day: {
    slices: [
      { id: 1, src: '/opt/hero-day.webp' },
      { id: 2, src: '/opt/day-2.webp' },
      { id: 3, src: '/opt/day-3.webp' },
      { id: 4, src: '/opt/day-footer.webp' },
    ],
    // 1:1 matched pair with single dashed centerline at y=402/756 (0.5317)
    heroRoadCenterRatio: 0.5317,
    heroRoadHeightRatio: 0.205,
    heroRoadTargetRatio: 0.455,
    heroZoom: 1.22,
  },
};

const RAW_W = 1672;
const RAW_H = 941;
const ASPECT = RAW_W / RAW_H;

export const RoadBackground: React.FC<RoadBackgroundProps> = ({ variant = 'night' }) => {
  const {
    slices: sections,
    heroRoadCenterRatio,
    heroRoadHeightRatio,
    heroRoadTargetRatio,
    heroZoom,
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
      const scrollY = Math.max(0, window.scrollY || window.pageYOffset || 0);
      const travelRange = Math.max(0, maxTravel - heroCropTop);

      // Lock hero road slice 1:1 with document scrollY so road, truck, headlines,
      // pagination bar, and AboutUs move together as one rigid scene with zero drift.
      // After the hero leaves (scrollY > vh), ease remaining slices to the footer.
      const heroTravel = Math.min(vh, travelRange);
      const travelDelta =
        scrollY <= vh
          ? Math.min(scrollY, heroTravel)
          : heroTravel +
            ((scrollY - vh) / Math.max(1, maxScroll - vh)) *
              Math.max(0, travelRange - heroTravel);

      const translateY = -heroCropTop - Math.min(travelRange, travelDelta);
      track.style.transform = `translate3d(-50%, ${translateY}px, 0)`;
    };

    const updateSizing = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      // Each slice covers at least vh and vw (+4px overscan to prevent sub-pixel edge slivers on DPR screens)
      const secH = Math.max(vh, Math.round(vw / ASPECT)) + 2;
      const secW = Math.max(vw, Math.round(secH * ASPECT)) + 4;

      // Center slice 0 vertically when viewport is wider than 16:9
      heroCropTop = Math.round(Math.max(0, secH - vh) / 2);

      // Zoom slice 0 slightly and align highway center cleanly without exposing slice edges
      const baseCenterInSlice = secH * heroRoadCenterRatio;
      const minCenterInSlice = secH - secH * (1 - heroRoadCenterRatio) * heroZoom;
      const maxCenterInSlice = secH * heroRoadCenterRatio * heroZoom;
      const desiredCenterInSlice = heroCropTop + vh * heroRoadTargetRatio;
      const clampedCenterInSlice = Math.max(
        minCenterInSlice,
        Math.min(maxCenterInSlice, desiredCenterInSlice)
      );
      const heroShiftY = clampedCenterInSlice - baseCenterInSlice;
      const viewportRoadY = clampedCenterInSlice - heroCropTop;
      const roadDeckH = Math.round(secH * heroRoadHeightRatio * heroZoom);

      if (heroImgRef.current) {
        heroImgRef.current.style.transformOrigin = `50% ${heroRoadCenterRatio * 100}%`;
        heroImgRef.current.style.transform = `translate3d(0, ${heroShiftY}px, 0) scale(${heroZoom})`;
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
  }, [sections, heroRoadCenterRatio, heroRoadHeightRatio, heroRoadTargetRatio, heroZoom]);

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

