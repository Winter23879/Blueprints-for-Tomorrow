import React, { useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../lib/supabase';

export function AuthModal({ open, onClose, notice = '', initialTab = 'login' }) {
  const [tab, setTab] = useState(initialTab); // 'login' | 'signup' | 'otp-login' | 'verify-otp' | 'forgot-password' | 'set-password'
  const [otpType, setOtpType] = useState('signup'); // 'signup' | 'email' | 'recovery'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [penName, setPenName] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  if (!open) return null;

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

      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setTab('login');
        setInfoMsg(
          'This email is already registered and confirmed. Sign in with your password or use Email OTP.'
        );
        return;
      }

      setOtpType('signup');
      setTab('verify-otp');
      setInfoMsg(
        `A verification link and code have been dispatched to ${cleanEmail}. Click the email link or enter the verification code below.`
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
      setInfoMsg(`A sign-in email has been dispatched to ${cleanEmail}. Check your inbox.`);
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
      if (otpType === 'recovery') {
        setOtpCode('');
        setNewPassword('');
        setConfirmPassword('');
        setTab('set-password');
        setInfoMsg('Email verified. Choose your new password below.');
        return;
      }
      onClose();
    } catch (err) {
      const msg = err.message || 'Invalid or expired OTP code.';
      if (otpType === 'signup' && /expired|invalid/i.test(msg)) {
        setErrorMsg(
          'Code expired or already used. If you already clicked the email link, go back and sign in with ID & Pass or Email OTP.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetEmail = async (e) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: window.location.origin,
      });
      if (error) throw error;
      setOtpType('recovery');
      setTab('verify-otp');
      setInfoMsg(
        `A password reset link and code have been dispatched to ${cleanEmail}. Click the email link or enter the verification code below.`
      );
    } catch (err) {
      setErrorMsg(err.message || 'Could not send reset email.');
    } finally {
      setLoading(false);
    }
  };

  const handleSetNewPassword = async (e) => {
    e.preventDefault();
    resetMessages();
    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Could not update password.');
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
      } else if (otpType === 'recovery') {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: { shouldCreateUser: true },
        });
        if (error) throw error;
      }
      setInfoMsg(`A fresh email has been dispatched to ${cleanEmail}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Please wait a moment before requesting another email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{ backgroundColor: 'rgba(20, 18, 15, 0.72)', backdropFilter: 'blur(4px)' }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ir-framed-box w-full max-w-md p-7 sm:p-9"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-dialog-title"
      >
        <div className="relative z-10">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="ir-eyebrow" style={{ marginBottom: '0.55rem' }}>
                Reader Pass
              </p>
              <h2
                id="auth-dialog-title"
                className="ir-heading"
                style={{ fontSize: '1.85rem', margin: 0 }}
              >
                {tab === 'signup'
                  ? 'Register as a Reader'
                  : tab === 'verify-otp'
                  ? 'Verify Your Address'
                  : tab === 'otp-login'
                  ? 'Sign In by Email'
                  : tab === 'forgot-password'
                  ? 'Reset Your Password'
                  : tab === 'set-password'
                  ? 'Choose a New Password'
                  : 'Sign In'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign in dialog"
              className="ir-icon-btn"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {notice && (
            <p
              style={{
                borderLeft: '2px solid var(--gold)',
                paddingLeft: '0.85rem',
                color: 'var(--ink-soft)',
                fontSize: '0.96rem',
                fontStyle: 'italic',
                marginTop: '1rem',
              }}
            >
              {notice}
            </p>
          )}

          {tab !== 'verify-otp' && tab !== 'forgot-password' && tab !== 'set-password' && (
            <div
              className="mt-5 grid grid-cols-3"
              style={{ borderBottom: '1px solid var(--rule)' }}
            >
              {[
                { id: 'login', label: 'ID & Pass' },
                { id: 'otp-login', label: 'Email OTP' },
                { id: 'signup', label: 'Register' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setTab(item.id);
                  }}
                  style={{
                    fontFamily: 'var(--sans)',
                    fontSize: '0.68rem',
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    padding: '0.7rem 0.4rem',
                    background: 'transparent',
                    border: 0,
                    borderBottom: tab === item.id ? '2px solid var(--gold)' : '2px solid transparent',
                    color: tab === item.id ? 'var(--ink)' : 'var(--ink-muted)',
                    cursor: 'pointer',
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {errorMsg && (
            <p
              style={{
                marginTop: '1rem',
                border: '1px solid var(--oxblood)',
                padding: '0.65rem 0.85rem',
                color: 'var(--oxblood)',
                fontSize: '0.92rem',
              }}
            >
              {errorMsg}
            </p>
          )}

          {infoMsg && (
            <p
              style={{
                marginTop: '1rem',
                border: '1px solid var(--gold)',
                padding: '0.65rem 0.85rem',
                color: 'var(--ink-soft)',
                fontSize: '0.92rem',
              }}
            >
              {infoMsg}
            </p>
          )}

          {tab === 'login' && (
            <form onSubmit={handlePasswordLogin} className="mt-5 space-y-4">
              <div>
                <label htmlFor="auth-login-email" className="ir-small-caps block mb-1.5">
                  Email ID
                </label>
                <input
                  id="auth-login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="reader@example.com"
                  className="ir-input"
                />
              </div>
              <div>
                <label htmlFor="auth-login-pass" className="ir-small-caps block mb-1.5">
                  Password
                </label>
                <input
                  id="auth-login-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                  className="ir-input"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setTab('forgot-password');
                  }}
                  className="ir-section-link"
                >
                  Forgot password?
                </button>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="ir-btn ir-btn--solid w-full"
              >
                <span>{loading ? 'Signing in…' : 'Sign In'}</span>
                <span className="ir-arrow" aria-hidden="true">→</span>
              </button>
            </form>
          )}

          {tab === 'forgot-password' && (
            <form onSubmit={handleSendResetEmail} className="mt-5 space-y-4">
              <p style={{ color: 'var(--ink-soft)', fontSize: '0.96rem', margin: 0 }}>
                Enter the email on your Reader Pass. We&apos;ll send a reset link and verification code.
              </p>
              <div>
                <label htmlFor="auth-reset-email" className="ir-small-caps block mb-1.5">
                  Email ID
                </label>
                <input
                  id="auth-reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="reader@example.com"
                  className="ir-input"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="ir-btn ir-btn--solid w-full"
              >
                <span>{loading ? 'Dispatching…' : 'Send Reset Email'}</span>
                <span className="ir-arrow" aria-hidden="true">→</span>
              </button>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setTab('login');
                  }}
                  className="ir-section-link"
                >
                  ← Back to sign in
                </button>
              </div>
            </form>
          )}

          {tab === 'set-password' && (
            <form onSubmit={handleSetNewPassword} className="mt-5 space-y-4">
              <div>
                <label htmlFor="auth-new-pass" className="ir-small-caps block mb-1.5">
                  New Password (min 6 characters)
                </label>
                <input
                  id="auth-new-pass"
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="ir-input"
                />
              </div>
              <div>
                <label htmlFor="auth-confirm-pass" className="ir-small-caps block mb-1.5">
                  Confirm New Password
                </label>
                <input
                  id="auth-confirm-pass"
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="ir-input"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="ir-btn ir-btn--solid w-full"
              >
                <span>{loading ? 'Updating…' : 'Save New Password'}</span>
                <span className="ir-arrow" aria-hidden="true">→</span>
              </button>
            </form>
          )}

          {tab === 'signup' && (
            <form onSubmit={handleSignUp} className="mt-5 space-y-4">
              <div>
                <label htmlFor="auth-signup-pen" className="ir-small-caps block mb-1.5">
                  Pen Name / Reader ID
                </label>
                <input
                  id="auth-signup-pen"
                  type="text"
                  required
                  minLength={2}
                  maxLength={32}
                  value={penName}
                  onChange={(e) => setPenName(e.target.value)}
                  placeholder="e.g. Aarav K."
                  className="ir-input"
                />
              </div>
              <div>
                <label htmlFor="auth-signup-email" className="ir-small-caps block mb-1.5">
                  Email ID (OTP / Link sent here)
                </label>
                <input
                  id="auth-signup-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="reader@example.com"
                  className="ir-input"
                />
              </div>
              <div>
                <label htmlFor="auth-signup-pass" className="ir-small-caps block mb-1.5">
                  Password (min 6 characters)
                </label>
                <input
                  id="auth-signup-pass"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Choose a password"
                  className="ir-input"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="ir-btn ir-btn--solid w-full"
              >
                <span>{loading ? 'Sending…' : 'Register & Send Email'}</span>
                <span className="ir-arrow" aria-hidden="true">→</span>
              </button>
            </form>
          )}

          {tab === 'otp-login' && (
            <form onSubmit={handleSendLoginOtp} className="mt-5 space-y-4">
              <div>
                <label htmlFor="auth-otp-email" className="ir-small-caps block mb-1.5">
                  Email ID
                </label>
                <input
                  id="auth-otp-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="reader@example.com"
                  className="ir-input"
                />
              </div>
              <div>
                <label htmlFor="auth-otp-pen" className="ir-small-caps block mb-1.5">
                  Pen Name (for new readers)
                </label>
                <input
                  id="auth-otp-pen"
                  type="text"
                  maxLength={32}
                  value={penName}
                  onChange={(e) => setPenName(e.target.value)}
                  placeholder="Optional display name"
                  className="ir-input"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="ir-btn ir-btn--solid w-full"
              >
                <span>{loading ? 'Dispatching…' : 'Send Email OTP / Link'}</span>
                <span className="ir-arrow" aria-hidden="true">→</span>
              </button>
            </form>
          )}

          {tab === 'verify-otp' && (
            <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
              <div>
                <label htmlFor="auth-verify-code" className="ir-small-caps block mb-1.5">
                  Verification Code (8-digit OTP)
                </label>
                <input
                  id="auth-verify-code"
                  type="text"
                  inputMode="numeric"
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="Enter code from email"
                  className="ir-input"
                  style={{ letterSpacing: '0.28em' }}
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="ir-btn ir-btn--solid w-full"
              >
                <span>{loading ? 'Verifying…' : 'Verify & Continue'}</span>
                <span className="ir-arrow" aria-hidden="true">→</span>
              </button>
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={loading}
                  className="ir-section-link"
                >
                  Resend email
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setTab('login');
                  }}
                  className="ir-section-link"
                >
                  ← Back to sign in
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
