import React, { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { smoothScrollTo } from '../../utils/smoothScroll';
import { isHomePath } from './homeRoutes';

interface HeaderProps {
  menuOpen?: boolean;
  onToggleMenu?: () => void;
}

const NAV_LINKS = [
  { to: '/', label: 'Home', anchor: '#main-screen' },
  { to: '/about', label: 'About Us', anchor: '#about' },
  { to: '/services', label: 'Services', anchor: '#services-brochure' },
  { to: '/facilities', label: 'Facilities' },
  { to: '/contact', label: 'Contact', anchor: '#contact' },
  { to: '/login', label: 'CBW Portal' },
] as const;

export const Header: React.FC<HeaderProps> = ({
  menuOpen = false,
  onToggleMenu,
}) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isHome = isHomePath(pathname);
  const isDayMode = pathname === '/day';

  // Preload alternate hero image on idle so it never steals bandwidth from LCP
  useEffect(() => {
    if (!isHome) return;
    const altHero = isDayMode ? '/opt/hero-night.webp' : '/opt/hero-day.webp';
    const preload = () => {
      const img = new Image();
      img.src = altHero;
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(preload, { timeout: 3000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(preload, 2000);
    return () => window.clearTimeout(timer);
  }, [isHome, isDayMode]);

  const handleThemeToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const nextPath = isDayMode ? '/' : '/day';
    const doc = document as Document & {
      startViewTransition?: (callback: () => void) => {
        ready: Promise<void>;
      };
    };

    if (!doc.startViewTransition) {
      navigate(nextPath, { replace: true });
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(rect.left + rect.width / 2);
    const y = Math.round(rect.top + rect.height / 2);
    const endRadius =
      Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) * 1.04;

    const transition = doc.startViewTransition(() => {
      flushSync(() => {
        navigate(nextPath, { replace: true });
      });
    });

    transition.ready
      .then(() => {
        const easing = 'cubic-bezier(0.22, 1, 0.36, 1)';
        const duration = 760;

        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration,
            easing,
            pseudoElement: '::view-transition-new(root)',
          }
        );

        document.documentElement.animate(
          {
            transform: ['scale(1)', 'scale(1.018)'],
            filter: ['brightness(1)', 'brightness(0.86)'],
          },
          {
            duration,
            easing,
            pseudoElement: '::view-transition-old(root)',
          }
        );
      })
      .catch(() => undefined);
  };

  useEffect(() => {
    const updateContrast = () => {
      const header = document.getElementById('header');
      if (!header) return;

      const isOnLightSurface = (element: Element) => {
        const bounds = element.getBoundingClientRect();
        const x = Math.max(0, Math.min(window.innerWidth - 1, bounds.left + bounds.width / 2));
        const y = Math.max(0, Math.min(window.innerHeight - 1, bounds.top + bounds.height / 2));
        const underHeader = document.elementsFromPoint(x, y).filter(
          (candidate) => candidate !== header && !header.contains(candidate)
        );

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
          '.header__nav-item, .header__theme-btn, .header__enquire-btn, .header__logo .logo, .header__burger'
        )
        .forEach((item) => item.classList.toggle('--over-light', isOnLightSurface(item)));
    };

    const handleScroll = () => {
      const currentScrollY = Math.max(
        window.scrollY || 0,
        document.documentElement.scrollTop || 0,
        document.body.scrollTop || 0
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
  }, [pathname]);

  useEffect(() => {
    if (!isHome) {
      setActiveSection(null);
      return;
    }

    const handleActiveTrack = () => {
      const viewMiddle = window.scrollY + 200;
      const aboutEl = document.getElementById('about');
      const servicesEl = document.getElementById('services');
      const contactEl = document.getElementById('contact');

      if (contactEl && viewMiddle >= contactEl.offsetTop - 120) {
        setActiveSection('contact');
      } else if (servicesEl && viewMiddle >= servicesEl.offsetTop - 120) {
        setActiveSection('services');
      } else if (aboutEl && viewMiddle >= aboutEl.offsetTop - 120) {
        setActiveSection('about');
      } else {
        setActiveSection('home');
      }
    };

    window.addEventListener('scroll', handleActiveTrack, { passive: true });
    handleActiveTrack();
    return () => window.removeEventListener('scroll', handleActiveTrack);
  }, [isHome]);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    to: string,
    anchor?: string
  ) => {
    if (isHome && anchor) {
      e.preventDefault();
      smoothScrollTo(anchor, anchor === '#services-brochure' ? { offset: -96 } : undefined);
      return;
    }
    if (to === pathname && isHome) {
      e.preventDefault();
      smoothScrollTo('top');
    }
  };

  const handleEnquireClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (isHome && document.getElementById('inquiry-form')) {
      e.preventDefault();
      smoothScrollTo('inquiry-form', { offset: -100 });
      return;
    }
    if (!isHome) {
      e.preventDefault();
      navigate('/contact');
    }
  };

  return (
    <header
      id="header"
      className={`header --ready ${menuOpen ? '--menu-opened' : ''} ${isScrolled || !isHome ? '--scrolled' : ''
        } ${!isHome ? '--light-surface' : ''}`}
    >
      <div className="header__top">
        <div className="header__logo">
          <Link
            to="/"
            className="logo --pc"
            aria-label="Gorod Logistics home"
            onClick={(e) => {
              if (isHome) {
                e.preventDefault();
                smoothScrollTo('top');
              }
            }}
          >
            <img
              src="/logo-cropped.png"
              alt="Gorod Logistics"
              width={340}
              height={152}
              fetchPriority="high"
              decoding="async"
              className="logo-img logo-img--white"
            />
          </Link>
        </div>

        <nav className="header__nav-links" aria-label="Main navigation">
          {NAV_LINKS.map((item) => {
            const anchorKey =
              item.to === '/'
                ? 'home'
                : item.to === '/about'
                  ? 'about'
                  : item.to === '/services'
                    ? 'services'
                    : item.to === '/contact'
                      ? 'contact'
                      : null;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={(e) =>
                  handleLinkClick(e, item.to, 'anchor' in item ? item.anchor : undefined)
                }
                className={({ isActive }) => {
                  const sectionActive = isHome && anchorKey && activeSection === anchorKey;
                  const active = isHome ? sectionActive : isActive;
                  return `header__nav-item ${active ? '--active' : ''}`;
                }}
              >
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="header__actions">
          {isHome && (
            <button
              type="button"
              className="header__theme-btn"
              onClick={handleThemeToggle}
              aria-label={isDayMode ? 'Switch to night mode' : 'Switch to day mode'}
              title={isDayMode ? 'Switch to night mode' : 'Switch to day mode'}
            >
              {isDayMode ? (
                <Moon size={18} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Sun size={18} strokeWidth={2} aria-hidden="true" />
              )}
            </button>
          )}

          <Link
            to="/contact"
            className="header__enquire-btn"
            onClick={handleEnquireClick}
          >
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
