import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, Highlighter, Trash2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  deleteReaderHighlight,
  fetchAllUserSavedItems,
  isAdminUser,
} from '../lib/storyMetrics';
import { AuthorDeskTab } from './AuthorDeskTab';
import { describeStoryChapter } from '../lib/storyLookup';

export function AccountModal({
  open,
  onClose,
  user,
  stories = [],
  onSignOut,
  onJumpToPassage,
  onOpenAdminPanel,
}) {
  const initialName = user?.user_metadata?.pen_name || user?.email?.split('@')[0] || '';
  const isAdmin = isAdminUser(user);
  const [tab, setTab] = useState('profile'); // 'profile' | 'saved' | 'admin'
  const [penName, setPenName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passSaving, setPassSaving] = useState(false);
  const [passMsg, setPassMsg] = useState('');
  const [passErr, setPassErr] = useState('');

  const [savedState, setSavedState] = useState({
    loaded: false,
    bookmarks: [],
    highlights: [],
  });

  useEffect(() => {
    if (!open || !user?.id || tab !== 'saved') return undefined;
    let cancelled = false;
    fetchAllUserSavedItems(user.id).then((res) => {
      if (cancelled) return;
      setSavedState({
        loaded: true,
        bookmarks: res.bookmarks,
        highlights: res.highlights,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [open, user?.id, tab]);

  const savedLoading = tab === 'saved' && !savedState.loaded;
  const bookmarks = savedState.bookmarks;
  const highlights = savedState.highlights;

  const savedCountLabel = useMemo(() => {
    const total = bookmarks.length + highlights.length;
    return total > 0 ? ` (${total})` : '';
  }, [bookmarks.length, highlights.length]);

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

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    setPassMsg('');
    setPassErr('');
    if (newPassword.length < 6) {
      setPassErr('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassErr('Passwords do not match.');
      return;
    }
    setPassSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      setPassMsg('Password updated.');
    } catch (error) {
      setPassErr(error.message || 'Could not update password.');
    } finally {
      setPassSaving(false);
    }
  };

  const handleRemoveHighlight = async (hlId) => {
    const prev = savedState;
    setSavedState((s) => ({
      ...s,
      highlights: s.highlights.filter((item) => item.id !== hlId),
    }));
    try {
      await deleteReaderHighlight(hlId, user.id);
    } catch {
      setSavedState(prev);
    }
  };

  const tabs = isAdmin
    ? [
        { id: 'profile', label: 'Profile' },
        { id: 'password', label: 'Password' },
        { id: 'saved', label: `Saved${savedCountLabel}` },
        { id: 'admin', label: 'Author Desk' },
      ]
    : [
        { id: 'profile', label: 'Profile' },
        { id: 'password', label: 'Password' },
        { id: 'saved', label: `Saved${savedCountLabel}` },
      ];

  return (
    <div
      onClick={onClose}
      style={{ backgroundColor: 'rgba(20, 18, 15, 0.72)', backdropFilter: 'blur(4px)' }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`ir-framed-box w-full ${tab === 'admin' ? 'max-w-2xl' : 'max-w-lg'} max-h-[88vh] overflow-y-auto p-6 sm:p-9`}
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
            className="mt-4 flex flex-wrap gap-x-4 gap-y-1"
            style={{ borderBottom: '1px solid var(--rule)' }}
          >
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'saved') {
                    setSavedState((s) => ({ ...s, loaded: false }));
                  }
                  setTab(item.id);
                }}
                style={{
                  fontFamily: 'var(--sans)',
                  fontSize: '0.66rem',
                  letterSpacing: '0.13em',
                  textTransform: 'uppercase',
                  padding: '0.68rem 0.15rem',
                  background: 'transparent',
                  border: 0,
                  borderBottom: tab === item.id ? '2px solid var(--gold)' : '2px solid transparent',
                  color: tab === item.id ? 'var(--ink)' : 'var(--ink-muted)',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'admin' && isAdmin ? (
            <div>
              {onOpenAdminPanel && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdminPanel();
                    }}
                    className="ir-btn ir-btn--solid ir-btn--sm"
                  >
                    <span>Open Full Admin Panel →</span>
                  </button>
                </div>
              )}
              <AuthorDeskTab
                user={user}
                stories={stories}
                onJumpToPassage={onJumpToPassage}
                onCloseModal={onClose}
                describeLocation={(sId, cId) => describeStoryChapter(sId, cId, stories)}
              />
            </div>
          ) : tab === 'profile' ? (
            <>
              <div
                className="mt-5 pb-4"
                style={{ borderBottom: '1px solid var(--rule)' }}
              >
                <span className="ir-small-caps block">Signed in email</span>
                <p style={{ margin: '0.3rem 0 0', color: 'var(--ink)', wordBreak: 'break-word' }}>
                  {user.email}
                </p>
                {isAdmin && onOpenAdminPanel && (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAdminPanel();
                      }}
                      className="ir-btn ir-btn--solid ir-btn--sm w-full sm:w-auto"
                    >
                      <span>Open Admin Panel →</span>
                    </button>
                  </div>
                )}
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

                {err && <p style={{ color: 'var(--oxblood)', fontSize: '0.92rem' }}>{err}</p>}
                {msg && <p style={{ color: 'var(--gold)', fontSize: '0.92rem' }}>{msg}</p>}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={saving}
                    className="ir-btn ir-btn--solid ir-btn--sm"
                  >
                    <span>{saving ? 'Saving…' : 'Save Pen Name'}</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTab('password')}
                      className="ir-btn ir-btn--ghost ir-btn--sm"
                    >
                      Change Password
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onSignOut();
                        onClose();
                      }}
                      className="ir-btn ir-btn--ghost ir-btn--sm"
                      style={{ color: 'var(--oxblood)', borderColor: 'var(--oxblood)' }}
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              </form>
            </>
          ) : tab === 'password' ? (
            <form onSubmit={handlePasswordSave} className="mt-5 space-y-3.5">
              <span className="ir-small-caps block">Set or Change Password</span>
              <div>
                <label htmlFor="account-new-pass" className="ir-small-caps block mb-1">
                  New Password (min 6 characters)
                </label>
                <input
                  id="account-new-pass"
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
                <label htmlFor="account-confirm-pass" className="ir-small-caps block mb-1">
                  Confirm Password
                </label>
                <input
                  id="account-confirm-pass"
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="ir-input"
                />
              </div>

              {passErr && (
                <p style={{ color: 'var(--oxblood)', fontSize: '0.92rem' }}>{passErr}</p>
              )}
              {passMsg && <p style={{ color: 'var(--gold)', fontSize: '0.92rem' }}>{passMsg}</p>}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  disabled={passSaving}
                  className="ir-btn ir-btn--solid ir-btn--sm"
                >
                  <span>{passSaving ? 'Updating…' : 'Update Password'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onSignOut();
                    onClose();
                  }}
                  className="ir-btn ir-btn--ghost ir-btn--sm"
                  style={{ color: 'var(--oxblood)', borderColor: 'var(--oxblood)' }}
                >
                  Sign Out
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-5 space-y-6">
              {savedLoading ? (
                <p style={{ color: 'var(--ink-muted)', fontStyle: 'italic' }}>
                  Loading your bookmarks and highlights…
                </p>
              ) : (
                <>
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Bookmark className="w-3.5 h-3.5" style={{ color: 'var(--oxblood)' }} />
                      <span className="ir-small-caps">Saved Reading Lines</span>
                    </div>
                    {bookmarks.length === 0 ? (
                      <p style={{ color: 'var(--ink-muted)', fontStyle: 'italic', margin: 0 }}>
                        No reading lines saved yet. Tap any passage while reading to save your spot.
                      </p>
                    ) : (
                      <ul className="space-y-2.5" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                        {bookmarks.map((bm) => {
                          const { storyTitle, chLabel } = describeStoryChapter(
                            bm.story_id,
                            bm.chapter_id,
                            stories
                          );
                          return (
                            <li
                              key={`${bm.story_id}-${bm.chapter_id}`}
                              style={{
                                border: '1px solid var(--rule)',
                                padding: '0.75rem 0.9rem',
                                background: 'var(--paper-raised)',
                              }}
                              className="flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <span className="ir-small-caps block">{storyTitle}</span>
                                <p
                                  style={{
                                    margin: '0.15rem 0 0',
                                    color: 'var(--ink)',
                                    fontSize: '0.96rem',
                                  }}
                                >
                                  {chLabel} · ¶{Number(bm.paragraph_idx) + 1}
                                </p>
                              </div>
                              {onJumpToPassage && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onJumpToPassage(
                                      bm.story_id,
                                      bm.chapter_id,
                                      Number(bm.paragraph_idx || 0)
                                    );
                                    onClose();
                                  }}
                                  className="ir-section-link shrink-0"
                                  style={{ color: 'var(--gold)' }}
                                >
                                  Resume →
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  <div style={{ borderTop: '1px solid var(--rule)', paddingTop: '1.25rem' }}>
                    <div className="flex items-center gap-2 mb-3">
                      <Highlighter className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
                      <span className="ir-small-caps">Highlighted Passages</span>
                    </div>
                    {highlights.length === 0 ? (
                      <p style={{ color: 'var(--ink-muted)', fontStyle: 'italic', margin: 0 }}>
                        No highlights yet. Tap a paragraph in any chapter and choose Highlight.
                      </p>
                    ) : (
                      <ul className="space-y-3" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                        {highlights.map((hl) => {
                          const { storyTitle, chLabel } = describeStoryChapter(
                            hl.story_id,
                            hl.chapter_id,
                            stories
                          );
                          return (
                            <li
                              key={hl.id}
                              style={{
                                borderLeft: '2px solid var(--gold)',
                                paddingLeft: '0.85rem',
                                paddingTop: '0.2rem',
                                paddingBottom: '0.2rem',
                              }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="ir-small-caps">
                                  {storyTitle} · {chLabel}
                                </span>
                                <div className="flex items-center gap-2">
                                  {onJumpToPassage && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onJumpToPassage(
                                          hl.story_id,
                                          hl.chapter_id,
                                          Number(hl.paragraph_idx || 0)
                                        );
                                        onClose();
                                      }}
                                      className="ir-section-link"
                                    >
                                      Open →
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveHighlight(hl.id)}
                                    aria-label="Remove highlight"
                                    className="ir-icon-btn"
                                    style={{ height: '1.6rem', minWidth: '1.6rem', padding: '0 0.35rem' }}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                              <p
                                style={{
                                  margin: '0.35rem 0 0',
                                  color: 'var(--ink-soft)',
                                  fontStyle: 'italic',
                                  fontSize: '0.96rem',
                                  lineHeight: 1.55,
                                }}
                              >
                                “{hl.quote_text}”
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
