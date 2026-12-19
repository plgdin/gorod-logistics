import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';

export const MainLayout: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const isHome = pathname === '/';

  return (
    <div
      className={`min-h-screen flex flex-col selection:bg-[#852929] selection:text-white ${
        isHome ? 'bg-[#0b0b0c] text-white' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};
