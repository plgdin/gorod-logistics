import React from 'react';
import RidgelineDitherFooter from '@/components/ui/ridgeline-dither-footer';
import { TARIFFS } from '../../data/tariffs';

export const Footer: React.FC = () => {
  const year = new Date().getFullYear();

  return (
    <RidgelineDitherFooter
      preset="gorod"
      name="Gorod Logistics"
      brandHref="/"
      logo={
        <img
          src="/logo-cropped.png"
          alt="Gorod Logistics"
          className="h-10 w-auto brightness-0 invert"
        />
      }
      tagline="Public customs-bonded warehousing and integrated freight operations in Thiruvananthapuram, Kerala — Licence TRV1U001 under Indian Customs Act 1962."
      columns={[
        {
          title: 'Quick Links',
          links: [
            { label: 'Home', href: '/' },
            { label: 'Services Overview', href: '/services' },
            { label: 'Warehouse Facilities', href: '/facilities' },
            { label: 'About the Company', href: '/about' },
            { label: 'Contact & Location', href: '/contact' },
          ],
        },
        {
          title: 'Published Tariffs',
          links: [
            { label: 'Air Cargo Tariff', href: '/tariffs/air-cargo', badge: TARIFFS.airCargo.effectiveDate },
            { label: 'Sea Cargo Tariff', href: '/tariffs/sea-cargo' },
            { label: 'SOP Manual (PDF)', href: '/sop/GL-BWH-SOP-01.pdf' },
            { label: 'CBW Staff Portal', href: '/login' },
          ],
        },
        {
          title: 'Governance',
          links: [
            { label: 'Warehouse Terms', href: '/terms' },
            { label: 'Privacy Policy', href: '/privacy' },
          ],
        },
      ]}
      socials={[]}
      copyright={`© ${year} Gorod Logistics. Operating in Thiruvananthapuram, Kerala, India. GST and statutory officer fees extra.`}
      credit={null}
      seed={14}
      ridges={6}
      pixel={2}
      mist={0.75}
      drift={1.1}
      altimeter={false}
      maxWidth="100%"
      height="620px"
      sceneMinHeight="240px"
    />
  );
};
