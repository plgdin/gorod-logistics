import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';

interface HeaderProps {
  menuOpen?: boolean;
  onToggleMenu?: () => void;
  isLightSection?: boolean;
  isReady?: boolean;
}

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/services', label: 'Services' },
  { to: '/facilities', label: 'Facilities' },
  { to: '/about', label: 'About Us' },
  { to: '/contact', label: 'Contact' },
  { to: '/login', label: 'CBW Portal' },
];

export const Header: React.FC<HeaderProps> = ({
  menuOpen = false,
  onToggleMenu,
  isLightSection = false,
  isReady = true,
}) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  const isLightPage = !isHome || isLightSection;

  useEffect(() => {
    const updateContrast = () => {
      const header = document.getElementById('header');
      if (!header) return;

      const isOnLightSurface = (element: Element) => {
        if (isLightPage) return true;
        const bounds = element.getBoundingClientRect();
        const x = Math.max(0, Math.min(window.innerWidth - 1, bounds.left + bounds.width / 2));
        const y = Math.max(0, Math.min(window.innerHeight - 1, bounds.top + bounds.height / 2));
        const underHeader = document
          .elementsFromPoint(x, y)
          .filter((candidate) => candidate !== header && !header.contains(candidate));

        for (const candidate of underHeader) {
          let current: Element | null = candidate;
          while (current && current !== document.documentElement) {
            const background = window.getComputedStyle(current).backgroundColor;
            const channels = background.match(/[\d.]+/g)?.map(Number);
            if (channels && channels.length >= 3) {
              const alpha = channels.length > 3 ? channels[3] : 1;
              if (alpha >= 0.5) {
                const luminance =
                  (0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]) / 255;
                return luminance > 0.68;
              }
            }
            current = current.parentElement;
          }
        }

        return false;
      };

      header
        .querySelectorAll<HTMLElement>(
          '.header__nav-item, .header__enquire-btn, .header__logo .logo, .header__burger',
        )
        .forEach((item) => item.classList.toggle('--over-light', isOnLightSurface(item)));
    };

    const handleScroll = () => {
      const currentScrollY = Math.max(
        window.scrollY || 0,
        document.documentElement.scrollTop || 0,
        document.body.scrollTop || 0,
      );
      setIsScrolled(currentScrollY > 60);
      updateContrast();
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [isLightPage, pathname]);

  return (
    <header
      id="header"
      className={`header ${isReady ? '--ready' : ''} ${menuOpen ? '--menu-opened' : ''} ${isScrolled ? '--scrolled' : ''
        } ${isLightPage ? '--light-page' : ''}`}
    >
      <div className="header__top">
        <div className="header__logo">
          <Link to="/" className="logo --pc" aria-label="Gorod Logistics home">
            <img
              src="/logo-cropped.png"
              alt="Gorod Logistics"
              className="logo-img logo-img--white"
            />
          </Link>
        </div>

        <nav className="header__nav-links" aria-label="Main navigation">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `header__nav-item ${isActive ? '--active' : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="header__actions">
          <Link to="/contact" className="header__enquire-btn">
            <span>Enquire Now</span>
            <span className="header__enquire-arrow">→</span>
          </Link>
          <button
            type="button"
            className={`header__burger ${menuOpen ? '--open' : ''}`}
            onClick={onToggleMenu}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
          >
            <svg width="24" height="18" viewBox="0 0 24 18" fill="none" aria-hidden="true">
              <line x1="0" y1="4" x2="24" y2="4" strokeLinecap="round" />
              <line x1="0" y1="14" x2="24" y2="14" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
};
