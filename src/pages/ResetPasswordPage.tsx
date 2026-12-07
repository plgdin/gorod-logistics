import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { SEO } from '../components/ui/SEO';
import { CBW_DETAILS } from '../features/sop/sopData';

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateErr) {
        setError(updateErr.message);
        return;
      }
      setDone(true);
      setTimeout(() => navigate('/login', { replace: true }), 1500);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#191919] font-sans text-white">
      <SEO title="Reset Password | Gorod Logistics" description="Set a new account password." />

      <header className="border-t-2 border-[#852929] border-b border-b-white/10">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link to="/" className="flex items-center gap-3">
            <img src="/logo-tint.png" alt="Gorod Logistics" className="h-8 w-auto object-contain" />
            <span className="text-xs font-semibold text-[#c1c1c1]">
              {CBW_DETAILS.warehouseCode}
            </span>
          </Link>
          <Link to="/login" className="text-xs text-[#c1c1c1] underline hover:text-white">
            Back to Sign In
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-12">
        <div className="w-full max-w-md rounded-lg border border-white/10 bg-[#202020] p-7 shadow-xl sm:p-8">
          <div className="border-b border-white/10 pb-4">
            <h1 className="text-2xl font-bold tracking-tight text-white">Set New Password</h1>
            <p className="mt-1 text-sm text-[#a0a0a0]">Enter your new password below.</p>
          </div>

          {done ? (
            <div className="mt-5 rounded border border-emerald-700/60 bg-emerald-950/50 px-3 py-3 text-xs text-emerald-200">
              Password updated. Redirecting to Sign In…
            </div>
          ) : (
            <form onSubmit={handleReset} className="mt-5 space-y-4">
              <div>
                <label htmlFor="new-pass" className="block text-xs font-medium text-[#c1c1c1]">
                  New password (min 8 characters)
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="new-pass"
                    type={showNew ? 'text' : 'password'}
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full rounded border border-white/15 bg-[#161616] py-2.5 pl-3 pr-10 text-sm text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#a0a0a0] hover:text-white"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirm-pass" className="block text-xs font-medium text-[#c1c1c1]">
                  Confirm new password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="confirm-pass"
                    type={showConfirm ? 'text' : 'password'}
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full rounded border border-white/15 bg-[#161616] py-2.5 pl-3 pr-10 text-sm text-white placeholder:text-[#6f6f6f] focus:border-white/50 focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#a0a0a0] hover:text-white"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded border border-[#852929] bg-[#2a1414] px-3 py-2.5 text-xs text-[#f0c9c9]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="h-11 w-full rounded bg-[#852929] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#9a3232] disabled:opacity-60"
              >
                {submitting ? 'Updating…' : 'Update Password'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};

