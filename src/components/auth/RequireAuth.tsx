import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth, type UserRole } from '../../features/auth/AuthContext';

interface RequireAuthProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export const RequireAuth: React.FC<RequireAuthProps> = ({ children, allowedRoles }) => {
  const { currentUser, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#191919] px-4 text-white">
        <img
          src="/logo-tint.png"
          alt="Gorod Logistics"
          className="h-8 w-auto opacity-85"
        />
        <div className="font-mono text-xs tracking-wider text-[#c1c1c1]">
          VERIFYING STATION CREDENTIALS…
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (currentUser.role === 'customer' && location.pathname.startsWith('/admin')) {
    return <Navigate to="/portal" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return <Navigate to={currentUser.role === 'customer' ? '/portal' : '/admin'} replace />;
  }

  return <>{children}</>;
};
