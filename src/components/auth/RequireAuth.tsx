import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthContext';

export const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, loading } = useAuth();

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

  return <>{children}</>;
};
