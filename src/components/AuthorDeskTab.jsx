import React, { useEffect, useMemo, useState } from 'react';
import { Ban, Check, Copy, RefreshCw, ShieldAlert, Trash2, UserCheck } from 'lucide-react';
import {
  blockCommenter,
  deleteChapterComment,
  fetchAuthorModerationData,
  isCommentFlagged,
  unblockCommenter,
} from '../lib/storyMetrics';
import { pluralize } from '../lib/roman';
import { copyTextToClipboard } from '../lib/share';

function formatShortDate(iso) {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function AuthorDeskTab({ user, onJumpToPassage, onCloseModal, describeLocation }) {
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [state, setState] = useState({
    loaded: false,
    comments: [],
    blockedUsers: [],
    subscribers: [],
    summary: {},
  });
  const [search, setSearch] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [showSubscribers, setShowSubscribers] = useState(false);
  const [copiedSubs, setCopiedSubs] = useState(false);
  const [actionMsg, setActionMsg] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchAuthorModerationData().then((res) => {
      if (cancelled) return;
      setState({ loaded: true, ...res });
    });
    return () => {
      cancelled = true;
    };
  }, [refreshNonce]);

  const blockedIds = useMemo(
    () => new Set(state.blockedUsers.map((b) => b.user_id)),
    [state.blockedUsers]
  );

  const flaggedCount = useMemo(
    () => state.comments.filter((c) => isCommentFlagged(c.body)).length,
    [state.comments]
  );

  const filteredComments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.comments.filter((c) => {
      if (flaggedOnly && !isCommentFlagged(c.body)) return false;
      if (!q) return true;
      const loc = describeLocation(c.story_id, c.chapter_id);
      return (
        c.body.toLowerCase().includes(q) ||
        (c.author_name || '').toLowerCase().includes(q) ||
        loc.storyTitle.toLowerCase().includes(q) ||
        loc.chLabel.toLowerCase().includes(q)
      );
    });
  }, [state.comments, flaggedOnly, search, describeLocation]);

  const totals = useMemo(() => {
    let views = 0;
    let likes = 0;
    let notes = 0;
    for (const s of Object.values(state.summary || {})) {
      views += Number(s.views || 0);
      likes += Number(s.likes || 0);
      notes += Number(s.comments || 0);
    }
    return { views, likes, notes };
  }, [state.summary]);

  const handleDelete = async (comment) => {
    const prev = state.comments;
    setState((s) => ({
      ...s,
      comments: s.comments.filter((c) => c.id !== comment.id && c.parent_id !== comment.id),
    }));
    setActionMsg('');
    try {
      await deleteChapterComment(comment.id, user.id, true);
      setActionMsg(`Deleted note by ${comment.author_name}.`);
    } catch (err) {
      setState((s) => ({ ...s, comments: prev }));
      setActionMsg(err.message || 'Could not delete note.');
    }
  };

  const handleBlock = async (comment) => {
    if (comment.user_id === user.id || blockedIds.has(comment.user_id)) return;
    setActionMsg('');
    try {
      await blockCommenter(comment.user_id, comment.author_name);
      setState((s) => ({
        ...s,
        blockedUsers: [
          {
            user_id: comment.user_id,
            author_name: comment.author_name,
            reason: 'Spam or abusive content',
            created_at: new Date().toISOString(),
          },
          ...s.blockedUsers,
        ],
      }));
      setActionMsg(`Blocked ${comment.author_name} from commenting.`);
    } catch (err) {
      setActionMsg(err.message || 'Could not block reader.');
    }
  };

  const handleUnblock = async (blocked) => {
    const prev = state.blockedUsers;
    setState((s) => ({
      ...s,
      blockedUsers: s.blockedUsers.filter((b) => b.user_id !== blocked.user_id),
    }));
    try {
      await unblockCommenter(blocked.user_id);
      setActionMsg(`Unblocked ${blocked.author_name}.`);
    } catch (err) {
      setState((s) => ({ ...s, blockedUsers: prev }));
      setActionMsg(err.message || 'Could not unblock reader.');
    }
  };

  const handleCopySubscribers = async () => {
    const list = state.subscribers.map((s) => s.email).join(', ');
    if (!list) return;
    await copyTextToClipboard(list);
    setCopiedSubs(true);
    setTimeout(() => setCopiedSubs(false), 2000);
  };

  if (!state.loaded) {
    return (
      <div className="mt-5">
        <p style={{ color: 'var(--ink-muted)', fontStyle: 'italic' }}>
          Loading moderation desk &amp; site totals…
        </p>
      </div>
    );
  }

  return (
    <div className="mt-5 space-y-5">
      {/* Live Site Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[
          { label: 'Views', value: totals.views.toLocaleString() },
          { label: 'Chapter Likes', value: totals.likes.toLocaleString() },
          { label: 'Reader Notes', value: totals.notes.toLocaleString() },
          { label: 'Subscribers', value: state.subscribers.length.toLocaleString() },
        ].map((stat) => (
          <div
            key={stat.label}
            style={{
              border: '1px solid var(--rule)',
              background: 'var(--paper-raised)',
              padding: '0.65rem 0.75rem',
            }}
          >
            <span className="ir-small-caps block">{stat.label}</span>
            <strong
              style={{
                fontFamily: 'var(--display)',
                fontSize: '1.35rem',
                fontWeight: 600,
                color: 'var(--ink)',
              }}
            >
              {stat.value}
            </strong>
          </div>
        ))}
      </div>

      {actionMsg && (
        <p
          className="ir-small-caps"
          style={{
            margin: 0,
            padding: '0.5rem 0.75rem',
            border: '1px solid var(--gold)',
            color: 'var(--gold)',
          }}
        >
          {actionMsg}
        </p>
      )}

      {/* Search, Flag Filter & Refresh */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="ir-small-caps">
            All Reader Notes ({filteredComments.length})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFlaggedOnly((v) => !v)}
              className="ir-btn ir-btn--ghost ir-btn--sm"
              style={{
                padding: '0.35rem 0.65rem',
                borderColor: flaggedOnly || flaggedCount > 0 ? 'var(--oxblood)' : undefined,
                color: flaggedOnly || flaggedCount > 0 ? 'var(--oxblood)' : undefined,
              }}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>
                {flaggedOnly ? 'Show all' : `Flagged (${flaggedCount})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setRefreshNonce((n) => n + 1)}
              className="ir-icon-btn"
              title="Refresh notes & stats"
              aria-label="Refresh notes & stats"
              style={{ height: '1.9rem', minWidth: '1.9rem' }}
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by reader name, word, or chapter…"
          className="ir-input"
        />
      </div>

      {/* Comments Feed */}
      {filteredComments.length === 0 ? (
        <p style={{ color: 'var(--ink-muted)', fontStyle: 'italic', margin: 0 }}>
          {flaggedOnly
            ? 'No flagged comments found.'
            : 'No reader notes match your filter.'}
        </p>
      ) : (
        <ul className="space-y-3" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {filteredComments.map((c) => {
            const { storyTitle, chLabel } = describeLocation(c.story_id, c.chapter_id);
            const flagged = isCommentFlagged(c.body);
            const isBlocked = blockedIds.has(c.user_id);

            return (
              <li
                key={c.id}
                style={{
                  border: `1px solid ${flagged ? 'var(--oxblood)' : 'var(--rule)'}`,
                  background: 'var(--paper-raised)',
                  padding: '0.8rem 0.9rem',
                }}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong
                        style={{
                          fontFamily: 'var(--display)',
                          fontSize: '1.08rem',
                          color: 'var(--ink)',
                        }}
                      >
                        {c.author_name}
                      </strong>
                      {c.parent_id && <span className="ir-small-caps">Reply</span>}
                      {flagged && (
                        <span className="ir-small-caps" style={{ color: 'var(--oxblood)' }}>
                          Review
                        </span>
                      )}
                      {isBlocked && (
                        <span className="ir-small-caps" style={{ color: 'var(--oxblood)' }}>
                          Blocked
                        </span>
                      )}
                    </div>
                    <span className="ir-small-caps block">
                      {storyTitle} · {chLabel} · {formatShortDate(c.created_at)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {onJumpToPassage && (
                      <button
                        type="button"
                        onClick={() => {
                          onJumpToPassage(c.story_id, c.chapter_id, 0);
                          onCloseModal();
                        }}
                        className="ir-section-link"
                        style={{ marginRight: '0.25rem' }}
                      >
                        Open →
                      </button>
                    )}
                    {c.user_id !== user.id && !isBlocked && (
                      <button
                        type="button"
                        onClick={() => handleBlock(c)}
                        title={`Block ${c.author_name} from commenting`}
                        aria-label={`Block ${c.author_name}`}
                        className="ir-icon-btn"
                        style={{ height: '1.75rem', minWidth: '1.75rem', padding: '0 0.4rem' }}
                      >
                        <Ban className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(c)}
                      title="Delete comment"
                      aria-label="Delete comment"
                      className="ir-icon-btn"
                      style={{
                        height: '1.75rem',
                        minWidth: '1.75rem',
                        padding: '0 0.4rem',
                        color: 'var(--oxblood)',
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p
                  style={{
                    margin: '0.45rem 0 0',
                    color: 'var(--ink-soft)',
                    fontSize: '0.96rem',
                    lineHeight: 1.55,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {c.body}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {/* Blocked Readers */}
      {state.blockedUsers.length > 0 && (
        <div style={{ borderTop: '1px solid var(--rule)', paddingTop: '1rem' }}>
          <span className="ir-small-caps block mb-2">
            Blocked Commenters ({state.blockedUsers.length})
          </span>
          <ul className="space-y-2" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {state.blockedUsers.map((b) => (
              <li
                key={b.user_id}
                style={{
                  border: '1px solid var(--rule)',
                  padding: '0.55rem 0.75rem',
                }}
                className="flex items-center justify-between gap-2"
              >
                <div>
                  <span style={{ color: 'var(--ink)', fontWeight: 600 }}>{b.author_name}</span>
                  <span className="ir-small-caps block">
                    Blocked {formatShortDate(b.created_at)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleUnblock(b)}
                  className="ir-comment-action"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Unblock</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Thursday Letter Subscribers */}
      <div style={{ borderTop: '1px solid var(--rule)', paddingTop: '1rem' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowSubscribers((v) => !v)}
            className="ir-section-link"
          >
            {showSubscribers ? 'Hide' : 'Show'} Thursday Letter Subscribers (
            {pluralize(state.subscribers.length, 'reader')})
          </button>
          {state.subscribers.length > 0 && (
            <button
              type="button"
              onClick={handleCopySubscribers}
              className="ir-comment-action"
            >
              {copiedSubs ? (
                <>
                  <Check className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
                  <span style={{ color: 'var(--gold)' }}>Emails copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy all emails</span>
                </>
              )}
            </button>
          )}
        </div>
        {showSubscribers && state.subscribers.length > 0 && (
          <ul className="mt-3 space-y-1.5" style={{ listStyle: 'none', padding: 0, margin: '0.75rem 0 0' }}>
            {state.subscribers.map((sub) => (
              <li
                key={sub.id}
                className="flex items-center justify-between gap-2 text-sm"
                style={{ color: 'var(--ink-soft)' }}
              >
                <span>{sub.email}</span>
                <span className="ir-small-caps">{formatShortDate(sub.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
