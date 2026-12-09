import React, { useState } from 'react';
import { Feather, KeyRound, Mail, ShieldCheck, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

export function AuthModal({ open, onClose, themeKey = 'dark', notice = '' }) {
  const [tab, setTab] = useState('login'); // 'login' | 'signup' | 'otp-login' | 'verify-otp'
  const [otpType, setOtpType] = useState('signup'); // 'signup' | 'email'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [penName, setPenName] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  if (!open) return null;

  const isSepia = themeKey === 'sepia';
  const surface = isSepia
    ? 'bg-[#f7f1e5] text-[#1c1610] border-[#d6c8b2]'
    : 'bg-[#11141c] text-slate-100 border-white/15';
  const inputCls = isSepia
    ? 'bg-[#efe5d3] border-[#cbbba2] text-[#1c1610] placeholder:text-[#7c6a56]'
    : 'bg-[#0b0d12] border-white/15 text-slate-100 placeholder:text-slate-500';
  const muted = isSepia ? 'text-[#5c4e3f]' : 'text-slate-400';
  const primaryBtn = isSepia
    ? 'bg-[#8c3a18] text-white hover:bg-[#702d11]'
    : 'bg-[#d4a359] text-[#11141c] hover:bg-[#dfb36f]';

  const resetMessages = () => {
    setErrorMsg('');
    setInfoMsg('');
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) throw error;
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    resetMessages();
    if (penName.trim().length < 2) {
      setErrorMsg('Please choose a Pen Name / Reader ID (at least 2 characters).');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { pen_name: penName.trim() },
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) throw error;

      if (data.session) {
        onClose();
        return;
      }

      setOtpType('signup');
      setTab('verify-otp');
      setInfoMsg(
        `We sent a verification OTP / link to ${cleanEmail}. Enter the 6-digit code below or click the email link.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Could not create account.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendLoginOtp = async (e) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: window.location.origin,
          data: penName.trim() ? { pen_name: penName.trim() } : undefined,
        },
      });
      if (error) throw error;
      setOtpType('email');
      setTab('verify-otp');
      setInfoMsg(
        `A one-time code has been sent to ${cleanEmail}. Check your inbox (and spam folder).`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Could not send OTP email.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: otpCode.trim(),
        type: otpType,
      });
      if (error) throw error;
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Invalid or expired OTP code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    resetMessages();
    setLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (otpType === 'signup') {
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email: cleanEmail,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: { shouldCreateUser: true },
        });
        if (error) throw error;
      }
      setInfoMsg(`A fresh OTP has been sent to ${cleanEmail}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Please wait a moment before requesting another OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-2xl border p-6 sm:p-7 shadow-2xl ${surface}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#d4a359]">
              <Feather className="w-3.5 h-3.5" />
              <span>Inkwell Reveries · Reader Pass</span>
            </div>
            <h2 className="mt-1.5 font-story text-2xl font-bold tracking-tight">
              {tab === 'signup'
                ? 'Create Your Reader Pass'
                : tab === 'verify-otp'
                ? 'Verify Your Email'
                : tab === 'otp-login'
                ? 'Sign In via Email OTP'
                : 'Sign In to Inkwell Reveries'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className={`rounded-full p-1.5 hover:opacity-75 cursor-pointer ${muted}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {notice && (
          <p className="mt-3 rounded-lg border border-[#d4a359]/30 bg-[#d4a359]/10 px-3 py-2 text-xs">
            {notice}
          </p>
        )}

        {tab !== 'verify-otp' && (
          <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl border border-current/10 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                resetMessages();
                setTab('login');
              }}
              className={`rounded-lg py-1.5 transition cursor-pointer ${
                tab === 'login' ? primaryBtn + ' font-semibold' : muted
              }`}
            >
              ID & Pass
            </button>
            <button
              type="button"
              onClick={() => {
                resetMessages();
                setTab('otp-login');
              }}
              className={`rounded-lg py-1.5 transition cursor-pointer ${
                tab === 'otp-login' ? primaryBtn + ' font-semibold' : muted
              }`}
            >
              Email OTP
            </button>
            <button
              type="button"
              onClick={() => {
                resetMessages();
                setTab('signup');
              }}
              className={`rounded-lg py-1.5 transition cursor-pointer ${
                tab === 'signup' ? primaryBtn + ' font-semibold' : muted
              }`}
            >
              Register
            </button>
          </div>
        )}

        {errorMsg && (
          <p className="mt-4 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {errorMsg}
          </p>
        )}
        {infoMsg && (
          <p className="mt-4 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            {infoMsg}
          </p>
        )}

        {tab === 'login' && (
          <form onSubmit={handlePasswordLogin} className="mt-5 space-y-3.5">
            <div>
              <label className={`block font-mono text-[11px] uppercase tracking-wider mb-1 ${muted}`}>
                Email ID
              </label>
              <div className="relative">
                <Mail className={`w-4 h-4 absolute left-3 top-3 ${muted}`} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="reader@example.com"
                  className={`w-full rounded-xl border pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-[#d4a359] ${inputCls}`}
                />
              </div>
            </div>
            <div>
              <label className={`block font-mono text-[11px] uppercase tracking-wider mb-1 ${muted}`}>
                Password
              </label>
              <div className="relative">
                <KeyRound className={`w-4 h-4 absolute left-3 top-3 ${muted}`} />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`w-full rounded-xl border pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-[#d4a359] ${inputCls}`}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className={`w-full rounded-xl py-2.5 text-sm font-bold transition cursor-pointer disabled:opacity-60 ${primaryBtn}`}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        )}

        {tab === 'signup' && (
          <form onSubmit={handleSignUp} className="mt-5 space-y-3.5">
            <div>
              <label className={`block font-mono text-[11px] uppercase tracking-wider mb-1 ${muted}`}>
                Pen Name / Reader ID
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={32}
                value={penName}
                onChange={(e) => setPenName(e.target.value)}
                placeholder="e.g. Aarav_K"
                className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-[#d4a359] ${inputCls}`}
              />
            </div>
            <div>
              <label className={`block font-mono text-[11px] uppercase tracking-wider mb-1 ${muted}`}>
                Email ID (OTP will be sent here)
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="reader@example.com"
                className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-[#d4a359] ${inputCls}`}
              />
            </div>
            <div>
              <label className={`block font-mono text-[11px] uppercase tracking-wider mb-1 ${muted}`}>
                Password (min 6 characters)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a password"
                className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-[#d4a359] ${inputCls}`}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className={`w-full rounded-xl py-2.5 text-sm font-bold transition cursor-pointer disabled:opacity-60 ${primaryBtn}`}
            >
              {loading ? 'Sending OTP...' : 'Create Account & Send Email OTP'}
            </button>
          </form>
        )}

        {tab === 'otp-login' && (
          <form onSubmit={handleSendLoginOtp} className="mt-5 space-y-3.5">
            <div>
              <label className={`block font-mono text-[11px] uppercase tracking-wider mb-1 ${muted}`}>
                Email ID
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="reader@example.com"
                className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-[#d4a359] ${inputCls}`}
              />
            </div>
            <div>
              <label className={`block font-mono text-[11px] uppercase tracking-wider mb-1 ${muted}`}>
                Pen Name (if new reader)
              </label>
              <input
                type="text"
                maxLength={32}
                value={penName}
                onChange={(e) => setPenName(e.target.value)}
                placeholder="Optional display name"
                className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-[#d4a359] ${inputCls}`}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className={`w-full rounded-xl py-2.5 text-sm font-bold transition cursor-pointer disabled:opacity-60 ${primaryBtn}`}
            >
              {loading ? 'Sending OTP...' : 'Send Login OTP to Email'}
            </button>
          </form>
        )}

        {tab === 'verify-otp' && (
          <form onSubmit={handleVerifyOtp} className="mt-5 space-y-3.5">
            <div>
              <label className={`block font-mono text-[11px] uppercase tracking-wider mb-1 ${muted}`}>
                6-Digit Email OTP
              </label>
              <div className="relative">
                <ShieldCheck className={`w-4 h-4 absolute left-3 top-3 ${muted}`} />
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="123456"
                  className={`w-full rounded-xl border pl-9 pr-3 py-2.5 font-mono text-base tracking-[0.25em] focus:outline-none focus:ring-1 focus:ring-[#d4a359] ${inputCls}`}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className={`w-full rounded-xl py-2.5 text-sm font-bold transition cursor-pointer disabled:opacity-60 ${primaryBtn}`}
            >
              {loading ? 'Verifying...' : 'Verify OTP & Continue'}
            </button>
            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={loading}
                className="underline hover:opacity-80 cursor-pointer"
              >
                Resend OTP
              </button>
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setTab('login');
                }}
                className={`hover:underline cursor-pointer ${muted}`}
              >
                ← Back to sign in
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
