import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { requestEmailOtp, requestSignupOtp } from '../../lib/emailApi';

export type UserRole =
  | 'warehouse_keeper'
  | 'admin_compliance'
  | 'warehouse_manager'
  | 'security_team'
  | 'accounts_team'
  | 'customs_bond_officer'
  | 'customer';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  badge_number: string;
  department: string;
}

export type AuthMode = 'supabase' | 'signed_out';

const VALID_ROLES: ReadonlySet<UserRole> = new Set([
  'warehouse_keeper',
  'admin_compliance',
  'warehouse_manager',
  'security_team',
  'accounts_team',
  'customs_bond_officer',
  'customer',
]);

function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && VALID_ROLES.has(value as UserRole);
}

interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  badge_number: string | null;
  department: string | null;
  is_active?: boolean;
}

export interface RegisterStaffInput {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  department?: string;
  badgeNumber?: string;
}

interface AuthContextType {
  currentUser: UserProfile | null;
  currentRole: UserRole | null;
  session: Session | null;
  loading: boolean;
  error: string | null;
  authMode: AuthMode;
  isSupabaseConfigured: boolean;
  /** Kept for backwards compatibility with existing UI. */
  isSupabaseConnected: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  sendEmailOtp: (email: string, fullName?: string) => Promise<void>;
  sendSignupOtp: (input: {
    email: string;
    password: string;
    fullName?: string;
    phone?: string;
  }) => Promise<void>;
  verifyEmailOtp: (email: string, token: string, type?: 'email' | 'signup') => Promise<void>;
  register: (input: RegisterStaffInput) => Promise<{ needsEmailConfirmation: boolean }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapProfile(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
    role: row.role,
    badge_number: row.badge_number || '—',
    department: row.department || 'Unassigned',
  };
}

function profileFromMetadata(authUser: User): UserProfile | null {
  const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
  if (!isUserRole(meta.role)) return null;

  return {
    id: authUser.id,
    email: authUser.email || '',
    full_name:
      (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
      authUser.email ||
      'Warehouse Staff',
    role: meta.role,
    badge_number:
      (typeof meta.badge_number === 'string' && meta.badge_number.trim()) || '—',
    department:
      (typeof meta.department === 'string' && meta.department.trim()) || 'Unassigned',
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>('signed_out');

  const hydrateProfile = useCallback(async (authUser: User) => {
    const { data, error: profileError } = await supabase
      .from('profiles')
      .select('id, email, full_name, role, badge_number, department, is_active')
      .eq('id', authUser.id)
      .maybeSingle<ProfileRow>();

    if (data) {
      if (data.is_active === false) {
        setCurrentUser(null);
        setError(
          'Your account is pending approval by the Warehouse Keeper. Once approved and assigned a role, sign in again.'
        );
        return;
      }
      if (isUserRole(data.role)) {
        setCurrentUser(mapProfile(data));
        return;
      }
    }

    if (profileError) {
      console.warn('Could not load profile:', profileError.message);
    }

    // The auth user exists but no usable profile row was found. Use the
    // validated role from user metadata; never invent a statutory role.
    const fallback = profileFromMetadata(authUser);
    if (fallback) {
      setCurrentUser(fallback);
      return;
    }

    setCurrentUser(null);
    setError(
      'Your staff profile is not configured with a statutory role. Ask the warehouse keeper to provision your profile before signing in.'
    );
  }, []);

  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      if (!isSupabaseConfigured) {
        if (!cancelled) {
          setLoading(false);
          setAuthMode('signed_out');
        }
        return;
      }

      const { data } = await supabase.auth.getSession();
      if (cancelled) return;

      if (data.session) {
        setSession(data.session);
        setAuthMode('supabase');
        await hydrateProfile(data.session.user);
      } else {
        setSession(null);
        setCurrentUser(null);
        setAuthMode('signed_out');
      }

      if (!cancelled) setLoading(false);
    };

    void boot();

    if (!isSupabaseConfigured) {
      return () => {
        cancelled = true;
      };
    }

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession);
        if (nextSession) {
          setAuthMode('supabase');
          void hydrateProfile(nextSession.user);
          return;
        }

        setCurrentUser(null);
        setAuthMode('signed_out');
      }
    );

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, [hydrateProfile]);

  const login = useCallback(
    async (email: string, password: string) => {
      setError(null);

      if (!isSupabaseConfigured) {
        throw new Error('Authentication is not configured. Contact the system administrator.');
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        const message =
          signInError.message === 'Invalid login credentials'
            ? 'Invalid email or password.'
            : signInError.message;
        setError(message);
        throw new Error(message);
      }

      setAuthMode('supabase');
      if (data.user) {
        await hydrateProfile(data.user);
      }
    },
    [hydrateProfile]
  );

  const register = useCallback(
    async (input: RegisterStaffInput): Promise<{ needsEmailConfirmation: boolean }> => {
      setError(null);

      if (!isSupabaseConfigured) {
        throw new Error('Authentication is not configured. Contact the system administrator.');
      }

      try {
        await requestSignupOtp({
          email: input.email,
          password: input.password,
          fullName: input.fullName,
          phone: input.phone,
          department: input.department,
          badgeNumber: input.badgeNumber,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not create account.';
        setError(message);
        throw new Error(message);
      }

      setCurrentUser(null);
      setSession(null);
      setAuthMode('signed_out');

      return {
        needsEmailConfirmation: true,
      };
    },
    []
  );

  const sendEmailOtp = useCallback(async (email: string, fullName?: string) => {
    setError(null);
    if (!isSupabaseConfigured) {
      throw new Error('Authentication is not configured. Contact the system administrator.');
    }
    try {
      await requestEmailOtp(email, fullName);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not send verification OTP.';
      setError(message);
      throw new Error(message);
    }
  }, []);

  const sendSignupOtp = useCallback(
    async (input: { email: string; password: string; fullName?: string; phone?: string }) => {
      setError(null);
      if (!isSupabaseConfigured) {
        throw new Error('Authentication is not configured. Contact the system administrator.');
      }
      try {
        await requestSignupOtp(input);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not send verification OTP.';
        setError(message);
        throw new Error(message);
      }
    },
    []
  );

  const verifyEmailOtp = useCallback(
    async (email: string, token: string, type: 'email' | 'signup' = 'signup') => {
      setError(null);
      if (!isSupabaseConfigured) {
        throw new Error('Authentication is not configured. Contact the system administrator.');
      }
      const code = token.trim();
      if (!/^\d{6,8}$/.test(code)) {
        const message = 'Enter the 6-digit or 8-digit OTP sent to your email.';
        setError(message);
        throw new Error(message);
      }

      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: code,
        type,
      });

      if (verifyError) {
        setError(verifyError.message);
        throw new Error(verifyError.message);
      }

      setSession(data.session ?? null);
      setAuthMode('supabase');
      if (data.user) {
        await hydrateProfile(data.user);
      }
    },
    [hydrateProfile]
  );

  const logout = useCallback(async () => {
    if (isSupabaseConfigured) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Offline sign-out still clears the local session below.
      }
    }
    setCurrentUser(null);
    setSession(null);
    setAuthMode('signed_out');
    setError(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      setSession(data.session);
      await hydrateProfile(data.session.user);
    }
  }, [hydrateProfile]);

  const clearError = useCallback(() => setError(null), []);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        currentRole: currentUser?.role || null,
        session,
        loading,
        error,
        authMode,
        isSupabaseConfigured,
        isSupabaseConnected: isSupabaseConfigured,
        isAuthenticated: authMode === 'supabase' && Boolean(session) && Boolean(currentUser),
        login,
        sendEmailOtp,
        sendSignupOtp,
        verifyEmailOtp,
        register,
        logout,
        refreshProfile,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useOptionalAuth = () => useContext(AuthContext);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
