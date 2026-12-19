import React, { useEffect, useRef } from 'react';

interface RoadSlice {
  id: number;
  src: string;
}

const SECTIONS: RoadSlice[] = [
  { id: 1, src: '/hero.png' },
  { id: 2, src: '/2.png' },
  { id: 3, src: '/3.png' },
  { id: 4, src: '/Gemini_Generated_Image_942a6268d69e0ebe.png' },
];

const RAW_W = 1344;
const RAW_H = 756;
const ASPECT = RAW_W / RAW_H; // 16:9

export const RoadBackground: React.FC = () => {
  const trackRef = useRef<HTMLDivElement>(null);
  const sliceRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let maxTravel = 0;

    const updatePosition = () => {
      const vh = window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      const maxScroll = Math.max(1, docHeight - vh);
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const progress = Math.min(1, Math.max(0, scrollY / maxScroll));
      const translateY = -progress * maxTravel;
      track.style.transform = `translate3d(-50%, ${translateY}px, 0)`;
    };

    const updateSizing = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      // Each slice covers at least vh and vw while preserving 16:9 aspect ratio
      const secH = Math.max(vh, Math.round(vw / ASPECT));
      const secW = Math.max(vw, Math.round(secH * ASPECT));

      // Overlap adjacent slices so CSS mask-image feathering removes all stitch seams
      const blendOverlap = Math.round(Math.min(150, secH * 0.14));
      const totalTrackH = secH * SECTIONS.length - blendOverlap * (SECTIONS.length - 1);
      maxTravel = Math.max(0, totalTrackH - vh);

      track.style.width = `${secW}px`;
      track.style.height = `${totalTrackH}px`;

      SECTIONS.forEach((_, idx) => {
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
  }, []);

  return (
    <div className="fixed-road-bg" aria-hidden="true">
      <div className="fixed-road-bg__track" ref={trackRef}>
        {SECTIONS.map((sec, idx) => (
          <div
            key={sec.id}
            ref={(el) => {
              sliceRefs.current[idx] = el;
            }}
            className="road-slice-wrap"
          >
            <img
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

