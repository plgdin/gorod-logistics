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
      window.scrollTo(0, 0);
    }
    prevIsHomeRef.current = nowIsHome;
  }, [pathname]);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.15,
      smoothWheel: true,
    });
    window.__lenis = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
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
