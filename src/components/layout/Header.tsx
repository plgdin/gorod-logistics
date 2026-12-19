import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowUpRight, Menu, X } from 'lucide-react';

export const Header: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();
  const isHome = pathname === '/';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const nav = [
    ['/', 'Home'],
    ['/services', 'Services'],
    ['/facilities', 'Facilities'],
    ['/about', 'About us'],
    ['/contact', 'Contact'],
    ['/login', 'CBW Portal'],
  ] as const;

  const isLightText = isHome || !scrolled;

  return (
    <header
      className={`liquid-header ${scrolled || open ? 'liquid-header--scrolled' : ''} ${
        !isHome ? 'liquid-header--light' : ''
      }`}
    >
      <div className="liquid-header__bar">
        <Link to="/" className="relative z-10 flex items-center gap-3" aria-label="Gorod Logistics home">
          <img
            src={isLightText ? '/logo-tint.png' : '/logo-cropped.png'}
            alt="Gorod Logistics"
            className="h-11 w-auto drop-shadow-sm transition-all duration-300"
          />
        </Link>

        <nav
          className="relative z-10 hidden items-center gap-7 lg:flex xl:gap-10"
          aria-label="Main navigation"
        >
          {nav.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `relative pb-1 text-xs font-semibold tracking-[0.08em] transition-colors ${
                  isLightText
                    ? 'text-white/85 hover:text-white'
                    : 'text-[#191919]/80 hover:text-[#852929]'
                } ${
                  isActive
                    ? 'after:absolute after:bottom-0 after:left-1/2 after:h-[2px] after:w-5 after:-translate-x-1/2 after:bg-[#852929]'
                    : ''
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="relative z-10 flex items-center gap-3">
          <Link
            to="/contact"
            className={`hidden items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-semibold tracking-[0.06em] transition-all sm:inline-flex ${
              isLightText
                ? 'border-white/35 bg-white/10 text-white hover:border-[#852929] hover:bg-[#852929]'
                : 'border-[#191919]/25 bg-white/70 text-[#191919] hover:border-[#852929] hover:bg-[#852929] hover:text-white'
            }`}
          >
            <span>Enquire</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className={`rounded-full p-2 transition-colors lg:hidden ${
              isLightText ? 'text-white hover:bg-white/10' : 'text-[#191919] hover:bg-black/5'
            }`}
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          className="pointer-events-auto mx-4 mt-2 rounded-2xl border border-white/15 bg-[#121214]/90 p-4 text-white shadow-2xl backdrop-blur-xl lg:hidden"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-1">
            {nav.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className="rounded-xl px-4 py-3 text-sm font-semibold text-white/90 transition-colors hover:bg-white/10 hover:text-white"
              >
                {label}
              </NavLink>
            ))}
            <Link
              to="/contact"
              onClick={() => setOpen(false)}
              className="mt-2 rounded-full bg-[#852929] px-5 py-3 text-center text-sm font-semibold text-white hover:bg-[#6e2020]"
            >
              Enquire Now
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
};
