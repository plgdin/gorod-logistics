import React, { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowUpRight, Menu, X } from 'lucide-react';

export const Header: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const nav = [
    ['/', 'Home'],
    ['/services', 'Services'],
    ['/facilities', 'Facilities'],
    ['/about', 'About Us'],
    ['/contact', 'Contact'],
    ['/login', 'CBW Portal'],
  ] as const;

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div
        className={`flex h-[64px] md:h-[90px] items-center justify-between px-[clamp(24px,4.5vw,64px)] transition-all duration-300 ${
          scrolled || open
            ? 'rounded-b-[24px] border-b border-white/25 bg-[#191919]/92 text-white shadow-[0_20px_50px_rgba(0,0,0,0.35)] backdrop-blur-[8px]'
            : 'border-b border-white/15 bg-transparent text-white'
        }`}
      >
        <Link to="/" className="flex items-center gap-3 shrink-0" aria-label="Gorod Logistics home">
          <img src="/logo-cropped.png" alt="Gorod Logistics" className="h-9 md:h-11 w-auto drop-shadow-sm" />
        </Link>

        <nav
          className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-7 xl:gap-11 lg:flex"
          aria-label="Main navigation"
        >
          {nav.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `relative px-1 pt-1.5 pb-2 text-[11px] font-bold uppercase tracking-[0.16em] transition-colors ${
                  isActive
                    ? 'text-white after:absolute after:bottom-0 after:left-1/2 after:h-[2px] after:w-6 after:-translate-x-1/2 after:bg-[#852929]'
                    : 'text-white/80 hover:text-white'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <Link
            to="/contact"
            className="hidden items-center gap-2 rounded-full border border-white/25 bg-white/[0.08] px-6 py-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-white transition-all hover:border-[#852929] hover:bg-[#852929] sm:inline-flex"
          >
            Enquire <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/[0.08] text-white transition-colors hover:border-[#852929] hover:bg-[#852929] lg:hidden"
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Fullscreen Shadow Black Menu Overlay (matched to Marine NavigationMenu) */}
      {open && (
        <div
          className="fixed inset-0 top-[64px] md:top-[90px] z-40 flex flex-col justify-between overflow-y-auto bg-[#191919] px-[clamp(24px,4.5vw,64px)] py-8 text-white lg:hidden"
          role="dialog"
          aria-label="Mobile navigation"
        >
          <div className="space-y-2">
            <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.16em] text-[#C96A6A]">
              01 / NAVIGATION
            </p>
            <nav className="flex flex-col divide-y divide-white/10 border-y border-white/10">
              {nav.map(([to, label], index) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between py-4 transition-colors ${
                      isActive ? 'text-[#C96A6A]' : 'text-white hover:text-[#C96A6A]'
                    }`
                  }
                >
                  <span className="font-headline text-[26px] font-extrabold tracking-[-0.02em]">
                    {label}
                  </span>
                  <span className="font-mono text-[12px] text-[#C1C1C1]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="pt-8 space-y-4">
            <Link
              to="/contact"
              onClick={() => setOpen(false)}
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[9px] bg-[#852929] px-6 text-[11px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#6E2020]"
            >
              Enquire Now <ArrowUpRight className="h-4 w-4" />
            </Link>
            <p className="text-center text-[11px] uppercase tracking-[0.16em] text-[#C1C1C1]">
              Public Customs-Bonded Warehouse · Thiruvananthapuram
            </p>
          </div>
        </div>
      )}
    </header>
  );
};
