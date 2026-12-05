import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { SEO } from '../components/ui/SEO';
import { CBW_DETAILS } from '../features/sop/sopData';

type AuthTab = 'signin' | 'register';

export const LoginPage: React.FC = () => {
  const {
    login,
    register,
    isSupabaseConfigured,
    authMode,
    currentUser,
    error,
    clearError,
  } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AuthTab>('signin');
  const [emailInput, setEmailInput] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [badgeNumber, setBadgeNumber] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [registerNotice, setRegisterNotice] = useState<string | null>(null);

  useEffect(() => {
    if (authMode === 'supabase' && currentUser) {
      navigate('/admin', { replace: true });
    }
  }, [authMode, currentUser, navigate]);

  const switchTab = (next: AuthTab) => {
    setTab(next);
    clearError();
    setRegisterNotice(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setRegisterNotice(null);
    setSubmitting(true);
    try {
      await login(emailInput, password);
      navigate('/admin');
    } catch {
      // Handled via AuthContext `error`.
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setRegisterNotice(null);

    if (password.length < 8) {
      setRegisterNotice(null);
      return;
    }

    setSubmitting(true);
    try {
      const res = await register({
        fullName,
        email: emailInput,
        password,
        department,
        badgeNumber,
      });
      setPassword('');
      setRegisterNotice(
        res.needsEmailConfirmation
          ? 'Account registered. Confirm your email link, then wait for the Warehouse Keeper to approve your account and assign your SOP role.'
          : 'Account registered. Waiting for the Warehouse Keeper to approve your account and assign your SOP role before you can sign in.'
      );
      setTab('signin');
    } catch {
      // Handled via AuthContext `error`.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#191919] font-sans text-white selection:bg-[#852929] selection:text-white">
      <SEO
        title="Staff Portal | Gorod Logistics"
        description="Staff sign-in and account registration for Gorod Logistics Warehouse Operations."
      />

      <header className="border-t-2 border-[#852929] border-b border-b-white/10">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link to="/" className="flex items-center gap-3">
            <img src="/logo-tint.png" alt="Gorod Logistics" className="h-8 w-auto object-contain" />
            <span className="text-xs font-semibold text-[#c1c1c1]">
              {CBW_DETAILS.warehouseCode}
            </span>
          </Link>

          <Link
            to="/"
            className="text-xs text-[#c1c1c1] underline decoration-white/25 underline-offset-4 transition-colors hover:text-white"
          >
            Back to website
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-12">
        <div className="w-full max-w-md rounded-lg border border-white/10 bg-[#202020] p-7 shadow-xl sm:p-8">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                {tab === 'signin' ? 'Staff Sign In' : 'Register Staff Account'}
              </h1>
              <p className="mt-1 text-xs text-[#a0a0a0]">
                {tab === 'signin'
                  ? 'Sign in to open the Operations Desk.'
                  : 'Create an account. The Warehouse Keeper will assign your role.'}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-1 rounded bg-[#141414] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => switchTab('signin')}
              className={`rounded py-1.5 transition-colors ${
                tab === 'signin' ? 'bg-[#852929] text-white' : 'text-[#a0a0a0] hover:text-white'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => switchTab('register')}
              className={`rounded py-1.5 transition-colors ${
                tab === 'register' ? 'bg-[#852929] text-white' : 'text-[#a0a0a0] hover:text-white'
              }`}
            >
              Register
            </button>
          </div>

          {registerNotice && (
            <div
              role="status"
              className="mt-4 rounded border border-emerald-700/60 bg-emerald-950/50 px-3 py-2.5 text-xs leading-relaxed text-emerald-200"
            >
              {registerNotice}
            </div>
          )}

          {tab === 'signin' ? (
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label htmlFor="assigned-email" className="block text-xs font-medium text-[#c1c1c1]">
                  Email
                </label>
                <input
                  id="assigned-email"
                  type="email"
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (error) clearError();
                  }}
                  autoComplete="username"
                  placeholder="name@gorodlogistics.com"
                  className="mt-1.5 w-full rounded border border-white/15 bg-[#161616] px-3 py-2.5 text-sm text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="assigned-password" className="text-xs font-medium text-[#c1c1c1]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="text-[11px] text-[#c1c1c1] underline decoration-white/25 underline-offset-4 transition-colors hover:text-white"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                <input
                  id="assigned-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) clearError();
                  }}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="mt-1.5 w-full rounded border border-white/15 bg-[#161616] px-3 py-2.5 text-sm text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                  required
                />
              </div>

              {!isSupabaseConfigured && (
                <div
                  role="alert"
                  className="rounded border border-[#852929] bg-[#2a1414] px-3 py-2.5 text-xs leading-relaxed text-[#f0c9c9]"
                >
                  Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded border border-[#852929] bg-[#2a1414] px-3 py-2.5 text-xs leading-relaxed text-[#f0c9c9]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !isSupabaseConfigured}
                className="w-full rounded bg-[#852929] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#9a3232] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="mt-5 space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-medium text-[#c1c1c1]">
                  Full name <span className="text-red-400">*</span>
                </label>
                <input
                  id="reg-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Anjali Menon"
                  className="mt-1.5 w-full rounded border border-white/15 bg-[#161616] px-3 py-2 text-sm text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-medium text-[#c1c1c1]">
                  Work email <span className="text-red-400">*</span>
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (error) clearError();
                  }}
                  placeholder="name@gorodlogistics.com"
                  className="mt-1.5 w-full rounded border border-white/15 bg-[#161616] px-3 py-2 text-sm text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-dept" className="block text-xs font-medium text-[#c1c1c1]">
                    Department
                  </label>
                  <input
                    id="reg-dept"
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Operations / Gate"
                    className="mt-1.5 w-full rounded border border-white/15 bg-[#161616] px-3 py-2 text-sm text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="reg-badge" className="block text-xs font-medium text-[#c1c1c1]">
                    Badge / ID
                  </label>
                  <input
                    id="reg-badge"
                    type="text"
                    value={badgeNumber}
                    onChange={(e) => setBadgeNumber(e.target.value)}
                    placeholder="GL-OPS-010"
                    className="mt-1.5 w-full rounded border border-white/15 bg-[#161616] px-3 py-2 text-sm text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium text-[#c1c1c1]">
                  Password (min 8 characters) <span className="text-red-400">*</span>
                </label>
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="mt-1.5 w-full rounded border border-white/15 bg-[#161616] px-3 py-2 text-sm text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                  required
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded border border-[#852929] bg-[#2a1414] px-3 py-2.5 text-xs leading-relaxed text-[#f0c9c9]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !isSupabaseConfigured}
                className="w-full rounded bg-[#852929] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#9a3232] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Creating account…' : 'Create staff account'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};
