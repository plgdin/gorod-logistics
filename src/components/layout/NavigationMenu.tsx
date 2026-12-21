import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

interface MenuItem {
  num: string;
  label: string;
  align: 'left' | 'right';
  preview: string;
  to: string;
}

const MENU_ITEMS: MenuItem[] = [
  { num: '01', label: 'HOME PAGE', align: 'right', preview: '/images/about-hub.jpg', to: '/' },
  { num: '02', label: 'OUR SERVICES', align: 'left', preview: '/images/menu-services.jpg', to: '/services' },
  { num: '03', label: 'FACILITIES', align: 'right', preview: '/images/menu-facilities.jpg', to: '/facilities' },
  { num: '04', label: 'ABOUT US', align: 'left', preview: '/images/menu-about.jpg', to: '/about' },
  { num: '05', label: 'SEA & AIR TARIFFS', align: 'right', preview: '/images/menu-sea.jpg', to: '/tariffs/sea-cargo' },
  { num: '06', label: 'CBW PORTAL', align: 'left', preview: '/images/menu-portal.jpg', to: '/login' },
];

interface NavigationMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NavigationMenu: React.FC<NavigationMenuProps> = ({ isOpen, onClose }) => {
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

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    e.preventDefault();
    onClose();
    navigate(to);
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
              onClick={(e) => handleNavClick(e, item.to)}
            >
              {item.label}
              <div className="nav-overlay__preview">
                <img src={item.preview} alt={item.label} />
              </div>
            </a>
            {item.align === 'right' && <span className="nav-overlay__num">{item.num}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
};
