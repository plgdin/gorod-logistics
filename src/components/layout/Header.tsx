import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
} from '@/components/ui/navigation-menu';
import { MobileNav } from '@/components/ui/navbar';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/', label: 'Home' },
  { href: '/services', label: 'Services' },
  { href: '/facilities', label: 'Facilities' },
  { href: '/tariffs/sea-cargo', label: 'Tariffs' },
  { href: '/about', label: 'About Us' },
  { href: '/contact', label: 'Contact' },
  { href: '/login', label: 'CBW Portal' },
];

export const Header: React.FC = () => {
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const mobileCategories = [
    {
      name: 'Navigation',
      items: NAV_ITEMS.map((item) => ({
        ...item,
        active: item.href === '/' ? pathname === '/' : pathname.startsWith(item.href),
      })),
    },
    {
      name: 'Published Tariffs',
      items: [
        { href: '/tariffs/air-cargo', label: 'Air Cargo Tariff', active: pathname === '/tariffs/air-cargo' },
        { href: '/tariffs/sea-cargo', label: 'Sea Cargo Tariff', active: pathname === '/tariffs/sea-cargo' },
      ],
    },
  ];

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 border-b transition-all duration-300 backdrop-blur-md',
        scrolled
          ? 'border-white/20 bg-[#191919]/85 shadow-[0_12px_40px_rgba(25,25,25,0.4)]'
          : 'border-white/15 bg-[#191919]/25',
      )}
    >
      <div className="mx-auto flex h-[72px] md:h-[84px] max-w-[1440px] items-center justify-between px-[clamp(20px,4.5vw,64px)]">
        {/* Left: Mobile Trigger + Clean White Logo */}
        <div className="flex items-center gap-3 shrink-0">
          <MobileNav nav={mobileCategories} />
          <Link
            to="/"
            className="flex items-center shrink-0"
            aria-label="Gorod Logistics home"
          >
            <img
              src="/logo-cropped.png"
              alt="Gorod Logistics"
              className="h-9 md:h-11 w-auto brightness-0 invert drop-shadow-sm"
            />
          </Link>
        </div>

        {/* Center: Uppercase Tracked Navigation */}
        <NavigationMenu className="max-lg:hidden">
          <NavigationMenuList className="gap-2 xl:gap-5">
            {NAV_ITEMS.map((link) => {
              const isActive =
                link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
              return (
                <NavigationMenuItem key={link.href}>
                  <NavigationMenuLink asChild active={isActive}>
                    <Link
                      to={link.href}
                      className={cn(
                        'relative px-2 py-2 text-[11px] font-bold uppercase tracking-[0.16em] transition-colors',
                        isActive
                          ? 'text-white after:absolute after:bottom-0 after:left-2 after:right-2 after:h-[2px] after:bg-[#852929]'
                          : 'text-white/85 hover:text-white',
                      )}
                    >
                      {link.label}
                    </Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>
              );
            })}
          </NavigationMenuList>
        </NavigationMenu>

        {/* Right: Frosted Glass Pill CTA */}
        <div className="flex items-center shrink-0">
          <Link
            to="/contact"
            className="inline-flex items-center gap-2.5 rounded-full border border-white/30 bg-white/[0.10] px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur-md shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)] transition-all hover:border-[#852929] hover:bg-[#852929]"
          >
            <span>Enquire Now</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </header>
  );
};
