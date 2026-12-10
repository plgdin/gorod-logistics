import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { motion, useMotionTemplate, useScroll, useSpring, useTransform } from 'motion/react';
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

function getScrollTop(): number {
  if (typeof window === 'undefined') return 0;
  return (
    window.scrollY ||
    window.pageYOffset ||
    document.documentElement?.scrollTop ||
    document.body?.scrollTop ||
    0
  );
}

function parseRgbLuminance(bg: string): number | null {
  const match = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!match) return null;
  const alpha = match[4] !== undefined ? parseFloat(match[4]) : 1;
  if (alpha < 0.15) return null;
  const r = Number(match[1]);
  const g = Number(match[2]);
  const b = Number(match[3]);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function detectLightSurfaceBehindHeader(): boolean {
  if (typeof document === 'undefined') return false;
  const elements = document.elementsFromPoint(window.innerWidth / 2, 48);
  for (const el of elements) {
    if (el.closest('header')) continue;
    let node: Element | null = el;
    while (node && node !== document.documentElement) {
      const bg = window.getComputedStyle(node).backgroundColor;
      const lum = parseRgbLuminance(bg);
      if (lum !== null) {
        return lum > 0.6;
      }
      node = node.parentElement;
    }
  }
  return false;
}

export const Header: React.FC = () => {
  const [scrolled, setScrolled] = useState(false);
  const [onLightSurface, setOnLightSurface] = useState(false);
  const [vw, setVw] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440,
  );
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });
  const { pathname } = useLocation();

  const activeIndex = NAV_ITEMS.findIndex((item) =>
    item.href === '/' ? pathname === '/' : pathname.startsWith(item.href),
  );

  useLayoutEffect(() => {
    const measure = () => {
      const el = activeIndex >= 0 ? linkRefs.current[activeIndex] : null;
      if (!el) {
        setIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
        return;
      }
      setIndicator({
        left: el.offsetLeft,
        width: el.offsetWidth,
        ready: true,
      });
    };

    measure();
    const raf = window.requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
    };
  }, [activeIndex, pathname]);

  useEffect(() => {
    const update = () => {
      const y = getScrollTop();
      const nextScrolled = y > 24;
      setScrolled((prev) => (prev !== nextScrolled ? nextScrolled : prev));
      const nextLight = detectLightSurfaceBehindHeader();
      setOnLightSurface((prev) => (prev !== nextLight ? nextLight : prev));
      setVw(window.innerWidth);
    };

    update();
    window.addEventListener('scroll', update, { passive: true, capture: true });
    document.addEventListener('scroll', update, { passive: true, capture: true });
    window.addEventListener('resize', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update, true);
      document.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [pathname]);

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

  const isLight = scrolled && onLightSurface;
  const pad = vw < 640 ? 20 : 32;
  const expandedPx = Math.max(280, vw - pad);
  const contractedPx =
    vw >= 1024
      ? Math.max(940, Math.min(1040, Math.round(vw * 0.72)))
      : Math.max(280, Math.round((vw - pad) * 0.9));

  const { scrollY } = useScroll();
  const rawProgress = useTransform(scrollY, [0, 120], [0, 1]);
  const smoothProgress = useSpring(rawProgress, {
    stiffness: 140,
    damping: 24,
    mass: 0.7,
  });

  const barWidth = useTransform(smoothProgress, [0, 1], [expandedPx, contractedPx]);
  const headerPaddingTop = useTransform(smoothProgress, [0, 1], [14, 12]);
  const darkBgAlpha = useTransform(smoothProgress, [0, 1], [0.3, 0.68]);
  const darkBg = useMotionTemplate`rgba(25, 25, 25, ${darkBgAlpha})`;

  return (
    <motion.header
      style={{ paddingTop: headerPaddingTop }}
      className="fixed inset-x-0 top-0 z-50 px-2.5 sm:px-4"
    >
      <motion.div
        style={{ width: barWidth }}
        className="relative mx-auto flex h-[66px] md:h-[72px] items-center justify-between px-5 sm:px-7 will-change-[width]"
      >
        {/* Continuous Liquid Glass Pill Layer (dark/hero scroll interpolation) */}
        <motion.div
          aria-hidden="true"
          data-testid="navbar-pill"
          style={{ backgroundColor: darkBg }}
          className={cn(
            'squircle pointer-events-none absolute inset-0 -z-10 rounded-[24px] border border-white/20 backdrop-blur-md transition-shadow duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
            scrolled
              ? 'shadow-[0_14px_40px_rgba(25,25,25,0.38),inset_0_1px_1px_rgba(255,255,255,0.22)]'
              : 'shadow-[0_12px_36px_rgba(25,25,25,0.28),inset_0_1px_1px_rgba(255,255,255,0.22)]',
          )}
        />
        {/* Light-Surface Cross-Fade Overlay */}
        <div
          aria-hidden="true"
          className={cn(
            'squircle pointer-events-none absolute inset-0 -z-10 rounded-[24px] border border-black/10 bg-white/75 shadow-[0_12px_36px_rgba(25,25,25,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)] backdrop-blur-md transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
            isLight ? 'opacity-100' : 'opacity-0',
          )}
        />

        {/* Left: Logo + Mobile Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <MobileNav nav={mobileCategories} />
          <Link
            to="/"
            className="flex items-center shrink-0 focus-visible:outline-none"
            aria-label="Gorod Logistics home"
          >
            <img
              src="/logo-cropped.png"
              alt="Gorod Logistics"
              className={cn(
                'h-8 md:h-9 w-auto transition-[filter] duration-250 ease-out',
                isLight ? 'brightness-0' : 'brightness-0 invert drop-shadow-sm',
              )}
            />
          </Link>
        </div>

        {/* Center: Uppercase Tracked Navigation with Sliding Squircle Indicator */}
        <NavigationMenu className="flex-none max-lg:hidden">
          <NavigationMenuList className="relative gap-0.5 xl:gap-1">
            {/* Shared Sliding Highlight Pill */}
            <span
              aria-hidden="true"
              style={{
                width: `${indicator.width}px`,
                transform: `translateX(${indicator.left}px)`,
                opacity: indicator.ready ? 1 : 0,
                transition: indicator.ready
                  ? 'transform 380ms cubic-bezier(0.32, 0.72, 0, 1), width 380ms cubic-bezier(0.32, 0.72, 0, 1), opacity 180ms ease, background-color 240ms ease'
                  : 'none',
              }}
              className={cn(
                'squircle pointer-events-none absolute top-0 bottom-0 left-0 rounded-[10px] will-change-[transform,width]',
                isLight ? 'bg-[#191919]/12' : 'bg-white/20',
              )}
            />

            {NAV_ITEMS.map((link, idx) => {
              const isActive = idx === activeIndex;
              return (
                <NavigationMenuItem key={link.href}>
                  <NavigationMenuLink asChild active={isActive}>
                    <Link
                      ref={(el) => {
                        linkRefs.current[idx] = el;
                      }}
                      to={link.href}
                      className={cn(
                        'squircle relative z-10 block whitespace-nowrap rounded-[10px] px-2.5 py-1.5 text-[11px] uppercase tracking-[0.11em] transition-colors duration-200 focus-visible:outline-none',
                        isLight
                          ? isActive
                            ? 'font-extrabold text-[#191919]'
                            : 'font-medium text-[#191919]/65 hover:text-[#191919]'
                          : isActive
                            ? 'font-extrabold text-white'
                            : 'font-medium text-white/80 hover:text-white',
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

        {/* Right: Liquid Glass Squircle CTA */}
        <div className="flex items-center shrink-0">
          <Link
            to="/contact"
            className={cn(
              'squircle tactile-press inline-flex items-center gap-2 whitespace-nowrap rounded-[12px] border px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] backdrop-blur-md transition-colors duration-200 focus-visible:outline-none',
              isLight
                ? 'border-[#191919]/20 bg-[#191919]/5 text-[#191919] hover:border-[#852929] hover:bg-[#852929] hover:text-white'
                : 'border-white/30 bg-white/[0.12] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.22)] hover:border-[#852929] hover:bg-[#852929]',
            )}
          >
            <span>Enquire Now</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </motion.div>
    </motion.header>
  );
};
