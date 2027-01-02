import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Header } from './Header';
import { NavigationMenu } from './NavigationMenu';
import { Footer } from './Footer';
import { isHomePath } from './homeRoutes';

gsap.registerPlugin(ScrollTrigger);

export const MainLayout: React.FC = () => {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const prevIsHomeRef = React.useRef(isHomePath(pathname));

  useEffect(() => {
    setMenuOpen(false);
    const nowIsHome = isHomePath(pathname);
    // Keep scroll position when toggling between night (/) and day (/day) modes
    if (!(prevIsHomeRef.current && nowIsHome)) {
      if (window.__lenis) {
        window.__lenis.scrollTo(0, { immediate: true });
      } else {
        window.scrollTo(0, 0);
      }
    }
    prevIsHomeRef.current = nowIsHome;
  }, [pathname]);

  useEffect(() => {
    const expoOut = (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t));

    const lenis = new Lenis({
      duration: 1.0,
      easing: expoOut,
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 0.9,
      respectReducedMotion: false,
    });
    window.__lenis = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    let rafId: number;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    const handleAnchorClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement).closest('a[href^="#"]');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href === '#' || href === '#!') return;
      const targetEl = document.querySelector(href);
      if (targetEl) {
        e.preventDefault();
        lenis.scrollTo(targetEl as HTMLElement, {
          offset: -70,
          duration: 1.2,
          easing: expoOut,
        });
      }
    };

    document.addEventListener('click', handleAnchorClick);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('click', handleAnchorClick);
      lenis.destroy();
      if (window.__lenis === lenis) {
        delete window.__lenis;
      }
    };
  }, []);

  const isHome = isHomePath(pathname);

  return (
    <div
      className={`min-h-screen flex flex-col selection:bg-[#852929] selection:text-white ${
        isHome ? 'bg-[#0b0b0c] text-white' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <Header menuOpen={menuOpen} onToggleMenu={() => setMenuOpen((prev) => !prev)} />
      <NavigationMenu isOpen={menuOpen} onClose={() => setMenuOpen(false)} />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};
