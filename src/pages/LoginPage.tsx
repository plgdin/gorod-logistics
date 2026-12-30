import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { supabase } from '../lib/supabase';
import { SEO } from '../components/ui/SEO';
import { CBW_DETAILS } from '../features/sop/sopData';

type AuthTab = 'signin' | 'register' | 'verify_otp' | 'forgot';

export const LoginPage: React.FC = () => {
  const {
    login,
    sendSignupOtp,
    verifyEmailOtp,
    register,
    isSupabaseConfigured,
    authMode,
    currentUser,
    error,
    clearError,
  } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AuthTab>('signin');
  const [verifyOrigin, setVerifyOrigin] = useState<'signin' | 'register'>('register');
  const [emailInput, setEmailInput] = useState('');
  const [password, setPassword] = useState('');
  const [pendingPassword, setPendingPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (authMode === 'supabase' && currentUser) {
      navigate(currentUser.role === 'customer' ? '/portal' : '/admin', { replace: true });
    }
  }, [authMode, currentUser, navigate]);

  const switchTab = (next: AuthTab) => {
    setTab(next);
    clearError();
    setNotice(null);
    setLocalError(null);
    setOtpCode('');
    if (next !== 'verify_otp') {
      setPendingPassword('');
    }
  };

  const handleResendVerificationOtp = async () => {
    clearError();
    setNotice(null);
    setLocalError(null);
    if (!pendingPassword) {
      setLocalError('Session expired. Go back and submit your details again.');
      return;
    }
    setSubmitting(true);
    try {
      await sendSignupOtp({
        email: emailInput,
        password: pendingPassword,
        fullName: verifyOrigin === 'register' ? fullName : undefined,
        phone: verifyOrigin === 'register' ? mobileNumber : undefined,
      });
      setOtpCode('');
      setNotice(`Verification code sent to ${emailInput.trim()}.`);
    } catch {
      // Handled via AuthContext `error`.
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setNotice(null);
    setLocalError(null);
    setSubmitting(true);
    try {
      await verifyEmailOtp(emailInput, otpCode, 'signup');
      setPendingPassword('');
    } catch {
      // Handled via AuthContext `error`.
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setNotice(null);
    setLocalError(null);
    setSubmitting(true);
    try {
      await login(emailInput, password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/email\s+not\s+confirmed/i.test(msg)) {
        clearError();
        setPendingPassword(password);
        setVerifyOrigin('signin');
        setOtpCode('');
        try {
          await sendSignupOtp({ email: emailInput, password });
          setNotice(
            `Your email is not verified yet. Verification code sent to ${emailInput.trim()}.`
          );
        } catch {
          // Handled via AuthContext `error`; still show verification screen.
        }
        setTab('verify_otp');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setNotice(null);
    setLocalError(null);

    if (password.length < 8) {
      setLocalError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        fullName,
        email: emailInput,
        password,
        phone: mobileNumber,
      });
      setPendingPassword(password);
      setVerifyOrigin('register');
      setPassword('');
      setOtpCode('');
      setNotice(`Verification code sent to ${emailInput.trim()}.`);
      setTab('verify_otp');
    } catch {
      // Handled via AuthContext `error`.
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setNotice(null);
    setLocalError(null);

    const trimmed = emailInput.trim();
    if (!trimmed) {
      setLocalError('Enter your email address.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) {
        setLocalError(resetError.message);
        return;
      }
      setNotice('Password reset link sent. Check your email inbox.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayedError = localError || error;

  return (
    <div className="flex min-h-screen flex-col bg-[#191919] font-sans text-white selection:bg-[#852929] selection:text-white">
      <SEO
        title="Portal Sign In | Gorod Logistics"
        description="Sign in or create an account for Gorod Logistics."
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
          <div className="border-b border-white/10 pb-4">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {tab === 'signin'
                ? 'Sign In'
                : tab === 'register'
                  ? 'Create Account'
                  : tab === 'verify_otp'
                    ? 'Verify Your Email'
                    : 'Reset Password'}
            </h1>
            <p className="mt-1 text-sm text-[#a0a0a0]">
              {tab === 'signin'
                ? 'Sign in with your email and password.'
                : tab === 'register'
                  ? 'Fill in your details to create an account.'
                  : tab === 'verify_otp'
                    ? `Enter the verification code sent to ${emailInput.trim()}.`
                    : 'Enter your email to receive a password reset link.'}
            </p>
          </div>

          {(tab === 'signin' || tab === 'register') && (
            <div className="mt-4 grid grid-cols-2 gap-1 rounded bg-[#141414] p-1 text-xs font-semibold sm:text-sm">
              <button
                type="button"
                onClick={() => switchTab('signin')}
                className={`rounded py-2 transition-colors ${
                  tab === 'signin' ? 'bg-[#852929] text-white' : 'text-[#a0a0a0] hover:text-white'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => switchTab('register')}
                className={`rounded py-2 transition-colors ${
                  tab === 'register' ? 'bg-[#852929] text-white' : 'text-[#a0a0a0] hover:text-white'
                }`}
              >
                Register
              </button>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mt-4 rounded border border-emerald-700/60 bg-emerald-950/50 px-3 py-2.5 text-xs leading-relaxed text-emerald-200"
            >
              {notice}
            </div>
          )}

          {tab === 'signin' && (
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
                  placeholder="name@company.com"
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
                    onClick={() => switchTab('forgot')}
                    className="text-[11px] text-[#c1c1c1] underline decoration-white/25 underline-offset-4 transition-colors hover:text-white"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative mt-1.5">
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
                    className="w-full rounded border border-white/15 bg-[#161616] py-2.5 pl-3 pr-10 text-sm text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#a0a0a0] hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {!isSupabaseConfigured && (
                <div
                  role="alert"
                  className="rounded border border-[#852929] bg-[#2a1414] px-3 py-2.5 text-xs leading-relaxed text-[#f0c9c9]"
                >
                  Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
                </div>
              )}

              {displayedError && (
                <div
                  role="alert"
                  className="rounded border border-[#852929] bg-[#2a1414] px-3 py-2.5 text-xs leading-relaxed text-[#f0c9c9]"
                >
                  {displayedError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !isSupabaseConfigured}
                className="h-11 w-full rounded bg-[#852929] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#9a3232] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          )}

          {tab === 'verify_otp' && (
            <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
              <div>
                <label htmlFor="otp-code" className="block text-xs font-medium text-[#c1c1c1]">
                  Email verification code
                </label>
                <input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  pattern="\d{6,8}"
                  value={otpCode}
                  onChange={(e) => {
                    setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 8));
                    if (error) clearError();
                  }}
                  placeholder="Enter code"
                  className="mt-1.5 w-full rounded border border-white/15 bg-[#161616] px-3 py-2.5 text-center font-mono text-lg tracking-[0.35em] text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                  required
                />
              </div>

              {displayedError && (
                <div
                  role="alert"
                  className="rounded border border-[#852929] bg-[#2a1414] px-3 py-2.5 text-xs leading-relaxed text-[#f0c9c9]"
                >
                  {displayedError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !isSupabaseConfigured || otpCode.length < 6}
                className="h-11 w-full rounded bg-[#852929] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#9a3232] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Verifying…' : 'Verify & Continue'}
              </button>

              <div className="flex items-center justify-between text-xs text-[#c1c1c1]">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleResendVerificationOtp()}
                  className="underline decoration-white/25 underline-offset-4 hover:text-white disabled:opacity-50"
                >
                  Resend code
                </button>
                <button
                  type="button"
                  onClick={() => switchTab(verifyOrigin)}
                  className="underline decoration-white/25 underline-offset-4 hover:text-white"
                >
                  {verifyOrigin === 'register' ? 'Back to Register' : 'Back to Sign in'}
                </button>
              </div>
            </form>
          )}

          {tab === 'register' && (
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
                  Email <span className="text-red-400">*</span>
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (error) clearError();
                  }}
                  placeholder="name@company.com"
                  className="mt-1.5 w-full rounded border border-white/15 bg-[#161616] px-3 py-2 text-sm text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-xs font-medium text-[#c1c1c1]">
                  Mobile Number <span className="text-red-400">*</span>
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="e.g. +91 98765 43210"
                  className="mt-1.5 w-full rounded border border-white/15 bg-[#161616] px-3 py-2 text-sm text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium text-[#c1c1c1]">
                  Password (min 8 characters) <span className="text-red-400">*</span>
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full rounded border border-white/15 bg-[#161616] py-2 pl-3 pr-10 text-sm text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#a0a0a0] hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {displayedError && (
                <div
                  role="alert"
                  className="rounded border border-[#852929] bg-[#2a1414] px-3 py-2.5 text-xs leading-relaxed text-[#f0c9c9]"
                >
                  {displayedError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !isSupabaseConfigured}
                className="h-11 w-full rounded bg-[#852929] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#9a3232] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Creating account…' : 'Create account'}
              </button>
            </form>
          )}

          {tab === 'forgot' && (
            <form onSubmit={handleForgotPassword} className="mt-5 space-y-4">
              <div>
                <label htmlFor="forgot-email" className="block text-xs font-medium text-[#c1c1c1]">
                  Email <span className="text-red-400">*</span>
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="name@company.com"
                  className="mt-1.5 w-full rounded border border-white/15 bg-[#161616] px-3 py-2.5 text-sm text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                  required
                />
              </div>

              {displayedError && (
                <div
                  role="alert"
                  className="rounded border border-[#852929] bg-[#2a1414] px-3 py-2.5 text-xs leading-relaxed text-[#f0c9c9]"
                >
                  {displayedError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !isSupabaseConfigured}
                className="h-11 w-full rounded bg-[#852929] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#9a3232] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Sending link…' : 'Send Reset Link'}
              </button>

              <button
                type="button"
                onClick={() => switchTab('signin')}
                className="w-full text-center text-xs text-[#c1c1c1] underline decoration-white/25 underline-offset-4 hover:text-white"
              >
                Back to Sign in
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};
