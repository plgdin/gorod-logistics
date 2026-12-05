import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, User } from 'lucide-react';
import { useOptionalAuth } from '../../features/auth/AuthContext';
import { CBW_DETAILS, SOP_ROLES } from '../../features/sop/sopData';
import type { DbHealth } from '../../lib/supabase';

interface StationHeaderProps {
  dbHealth?: DbHealth | null;
}

export const StationHeader: React.FC<StationHeaderProps> = ({ dbHealth }) => {
  const auth = useOptionalAuth();
  const currentUser = auth?.currentUser ?? null;
  const currentRole = auth?.currentRole ?? null;
  const logout = auth?.logout ?? (async () => {});
  const isSupabaseConfigured = auth?.isSupabaseConfigured ?? false;
  const navigate = useNavigate();

  const roleMeta =
    SOP_ROLES.find((role) => role.id === currentRole) ||
    SOP_ROLES.find((role) => role.id === 'warehouse_keeper');

  return (
    <header className="sop-print-hide sticky top-0 z-30 h-14 border-b border-white/15 bg-[#191919] text-white">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-5">
          <Link
            to="/admin"
            className="flex items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <img
              src="/logo-tint.png"
              alt="Gorod Logistics"
              className="h-7 w-auto object-contain"
            />
            <div className="hidden items-center gap-2 sm:flex">
              <span className="h-5 w-px bg-white/15" />
              <span className="font-mono text-xs font-semibold tracking-wider text-white">
                CBW {CBW_DETAILS.warehouseCode}
              </span>
              <span className="text-white/25">/</span>
              <span className="hidden font-mono text-xs text-[#C1C1C1] lg:inline">
                BOND {CBW_DETAILS.bondNumber}
              </span>
            </div>
          </Link>

          <nav className="flex h-14 items-center gap-1 sm:gap-2" aria-label="Station sections">
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `relative flex h-full items-center px-3 text-[10px] font-bold uppercase tracking-[0.18em] transition-colors ${
                  isActive ? 'text-white' : 'text-[#C1C1C1] hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>Operations Desk</span>
                  {isActive && (
                    <span className="absolute inset-x-2 bottom-0 h-[2px] bg-[#852929]" />
                  )}
                </>
              )}
            </NavLink>

            <NavLink
              to="/sop"
              className={({ isActive }) =>
                `relative flex h-full items-center px-3 text-[10px] font-bold uppercase tracking-[0.18em] transition-colors ${
                  isActive ? 'text-white' : 'text-[#C1C1C1] hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>SOP Manual &amp; Tools</span>
                  {isActive && (
                    <span className="absolute inset-x-2 bottom-0 h-[2px] bg-[#852929]" />
                  )}
                </>
              )}
            </NavLink>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {dbHealth !== undefined && (
            <div
              className="hidden items-center gap-2 rounded-[2px] border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] text-[#C1C1C1] md:flex"
              title={dbHealth?.detail || dbHealth?.message}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  !isSupabaseConfigured
                    ? 'bg-[#852929]'
                    : dbHealth?.ok
                      ? 'bg-white'
                      : 'bg-[#852929]'
                }`}
              />
              <span>
                {!isSupabaseConfigured
                  ? 'DB UNCONFIGURED'
                  : dbHealth
                    ? dbHealth.ok
                      ? 'LEDGER SYNCED'
                      : dbHealth.message.toUpperCase()
                    : 'SYNCING…'}
              </span>
            </div>
          )}

          <div className="hidden items-center gap-2.5 border-l border-white/15 pl-3 sm:flex">
            <div className="flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-white/5 text-[#C1C1C1]">
              <User className="h-3.5 w-3.5" />
            </div>
            <div className="text-right leading-tight">
              <div className="text-xs font-semibold text-white">
                {currentUser?.full_name || 'Staff Officer'}
              </div>
              <div className="font-mono text-[10px] text-[#C1C1C1]">
                {currentUser?.badge_number || '—'} · {roleMeta?.title || 'Unassigned'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              void logout();
              navigate('/login');
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-[4px] border border-white/15 px-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#C1C1C1] transition-colors hover:border-white/40 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
};
