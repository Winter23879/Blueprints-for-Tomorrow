import React, { useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../lib/supabase';

export function AccountModal({ open, onClose, user, onSignOut }) {
  const initialName = user?.user_metadata?.pen_name || user?.email?.split('@')[0] || '';
  const [penName, setPenName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  if (!open || !user) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmed = penName.trim();
    if (trimmed.length < 2) {
      setErr('Pen Name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const [authRes, profRes] = await Promise.all([
        supabase.auth.updateUser({ data: { pen_name: trimmed } }),
        supabase.from('profiles').upsert({ id: user.id, pen_name: trimmed }),
      ]);
      if (authRes.error) throw authRes.error;
      if (profRes.error) throw profRes.error;
      setMsg('Pen Name updated.');
    } catch (error) {
      setErr(error.message || 'Could not update Pen Name.');
    } finally {
      setSaving(false);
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
        aria-labelledby="account-dialog-title"
      >
        <div className="relative z-10">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="ir-eyebrow" style={{ marginBottom: '0.55rem' }}>
                Reader Pass
              </p>
              <h2 id="account-dialog-title" className="ir-heading" style={{ fontSize: '1.85rem' }}>
                Your Account
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account dialog"
              className="ir-icon-btn"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className="mt-5 pb-4"
            style={{ borderBottom: '1px solid var(--rule)' }}
          >
            <span className="ir-small-caps block">Signed in email</span>
            <p style={{ margin: '0.3rem 0 0', color: 'var(--ink)' }}>{user.email}</p>
          </div>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div>
              <label htmlFor="account-pen-name" className="ir-small-caps block mb-1.5">
                Pen Name (shown on margin notes)
              </label>
              <input
                id="account-pen-name"
                type="text"
                required
                minLength={2}
                maxLength={32}
                value={penName}
                onChange={(e) => setPenName(e.target.value)}
                className="ir-input"
              />
            </div>

            {err && (
              <p style={{ color: 'var(--oxblood)', fontSize: '0.92rem' }}>{err}</p>
            )}
            {msg && (
              <p style={{ color: 'var(--gold)', fontSize: '0.92rem' }}>{msg}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="ir-btn ir-btn--solid ir-btn--sm"
              >
                <span>{saving ? 'Saving…' : 'Save Pen Name'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onSignOut();
                  onClose();
                }}
                className="ir-btn ir-btn--ghost ir-btn--sm"
              >
                Sign Out
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
