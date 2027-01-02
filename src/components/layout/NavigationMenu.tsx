import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { smoothScrollTo } from '../../utils/smoothScroll';
import { isHomePath } from './homeRoutes';

interface MenuItem {
  num: string;
  label: string;
  align: 'left' | 'right';
  preview: string;
  to: string;
  anchor?: string;
}

const MENU_ITEMS: MenuItem[] = [
  { num: '01', label: 'HOME PAGE', align: 'right', preview: '/images/menu-home.webp', to: '/', anchor: '#main-screen' },
  { num: '02', label: 'ABOUT US', align: 'left', preview: '/images/menu-about.webp', to: '/about', anchor: '#about' },
  { num: '03', label: 'OUR SERVICES', align: 'right', preview: '/images/menu-cases.webp', to: '/services', anchor: '#services-brochure' },
  { num: '04', label: 'FACILITIES', align: 'left', preview: '/images/menu-portal.webp', to: '/facilities' },
  { num: '05', label: 'CONTACT US', align: 'right', preview: '/images/menu-contact.webp', to: '/contact', anchor: '#contact' },
  { num: '06', label: 'CBW PORTAL', align: 'left', preview: '/images/panel1-background.webp', to: '/login' },
];

interface NavigationMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NavigationMenu: React.FC<NavigationMenuProps> = ({ isOpen, onClose }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, item: MenuItem) => {
    e.preventDefault();
    e.stopPropagation();
    onClose();

    if (isHomePath(pathname) && item.anchor) {
      window.setTimeout(() => {
        smoothScrollTo(
          item.anchor!,
          item.anchor === '#services-brochure' ? { offset: -96 } : undefined
        );
      }, 40);
      return;
    }

    navigate(item.to);
  };

  return (
    <div className={`nav-overlay ${isOpen ? '--open' : ''}`} aria-hidden={!isOpen}>
      <ul className="nav-overlay__list">
        {MENU_ITEMS.map((item) => (
          <li
            key={item.num}
            className={`nav-overlay__item ${item.align === 'right' ? '--right' : '--left'}`}
          >
            {item.align === 'left' && <span className="nav-overlay__num">{item.num}</span>}
            <a
              href={item.to}
              className="nav-overlay__link"
              tabIndex={isOpen ? 0 : -1}
              onClick={(e) => handleNavClick(e, item)}
            >
              {item.label}
              <div className="nav-overlay__preview">
                <img
                  src={item.preview}
                  alt={item.label}
                  width={item.num === '06' ? 682 : 211}
                  height={item.num === '06' ? 1024 : 263}
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </a>
            {item.align === 'right' && <span className="nav-overlay__num">{item.num}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
};
