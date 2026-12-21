import React, { useEffect, useRef, useState } from 'react';

const REGIONAL_OFFICE_LOCATION = 'Valiyathura, Thiruvananthapuram, Kerala 695008';

export const PortMap: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [shouldLoadMap, setShouldLoadMap] = useState(
    () => typeof IntersectionObserver === 'undefined'
  );

  const mapSrc = `https://maps.google.com/maps?q=${encodeURIComponent(
    REGIONAL_OFFICE_LOCATION
  )}&t=&z=14&ie=UTF8&iwloc=&output=embed`;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || shouldLoadMap || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoadMap(true);
          observer.disconnect();
        }
      },
      { rootMargin: '450px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldLoadMap]);

  return (
    <div className="port-map-embed" ref={containerRef}>
      <div className="port-map-embed__canvas">
        {shouldLoadMap ? (
          <iframe
            title="Gorod Logistics Valiyathura Bonded Warehouse Location"
            src={mapSrc}
            width="100%"
            height="100%"
            style={{
              border: 0,
              display: 'block',
              width: '100%',
              height: '100%',
            }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-black/40 text-xs text-white/75">
            Directorate of Port, Valiyathura, Thiruvananthapuram
          </div>
        )}
      </div>
    </div>
  );
};

export default PortMap;
