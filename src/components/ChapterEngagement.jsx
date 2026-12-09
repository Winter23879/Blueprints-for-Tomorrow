import React, { useEffect, useState } from 'react';
import { Eye, Heart, MessageSquare, Trash2 } from 'lucide-react';
import {
  deleteChapterComment,
  fetchChapterEngagement,
  postChapterComment,
  recordChapterViewOncePerSession,
  toggleChapterLike,
} from '../lib/storyMetrics';

function formatDate(isoString) {
  try {
    return new Date(isoString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function ChapterEngagement({
  storyId,
  chapterId,
  chapterLabel,
  user,
  onRequireAuth,
  compact = false,
}) {
  const [views, setViews] = useState(0);
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [likeBusy, setLikeBusy] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [posting, setPosting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const [engagement, updatedViews] = await Promise.all([
          fetchChapterEngagement(storyId, chapterId, user?.id),
          recordChapterViewOncePerSession(storyId, chapterId),
        ]);
        if (cancelled) return;
        setViews(updatedViews !== null ? Math.max(updatedViews, engagement.views) : engagement.views);
        setLikes(engagement.likes);
        setLiked(engagement.liked);
        setComments(engagement.comments);
      } catch {
        // Keep silent if offline
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [storyId, chapterId, user?.id]);

  const handleToggleLike = async () => {
    if (!user) {
      onRequireAuth('Sign in with your Reader Pass to like chapters.');
      return;
    }
    if (likeBusy) return;
    setLikeBusy(true);
    const prevLiked = liked;
    setLiked(!prevLiked);
    setLikes((c) => Math.max(0, c + (prevLiked ? -1 : 1)));
    try {
      await toggleChapterLike(storyId, chapterId, user.id, prevLiked);
    } catch {
      setLiked(prevLiked);
      setLikes((c) => Math.max(0, c + (prevLiked ? 1 : -1)));
    } finally {
      setLikeBusy(false);
    }
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth('Sign in with your Reader Pass to leave a margin note.');
      return;
    }
    if (!commentText.trim() || posting) return;
    setPosting(true);
    setErrorMsg('');
    try {
      const created = await postChapterComment(storyId, chapterId, user.id, commentText);
      setComments((prev) => [created, ...prev]);
      setCommentText('');
    } catch (err) {
      setErrorMsg(err.message || 'Could not post comment.');
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = async (commentId) => {
    if (!user) return;
    const previous = comments;
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    try {
      await deleteChapterComment(commentId, user.id);
    } catch {
      setComments(previous);
    }
  };

  const penName = user?.user_metadata?.pen_name || user?.email?.split('@')[0] || 'Reader';

  return (
    <section
      style={{
        marginTop: compact ? '1.25rem' : '3.25rem',
        paddingTop: compact ? '1.25rem' : '2.25rem',
        borderTop: '1px solid var(--rule)',
      }}
    >
      {/* Permanent Views, Likes & Comments Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5 ir-small-caps">
          <span className="inline-flex items-center gap-1.5" title="Total chapter views">
            <Eye className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            <span>{loading ? '—' : `${views.toLocaleString()} views`}</span>
          </span>
          <span className="inline-flex items-center gap-1.5" title="Reader likes">
            <Heart
              className="w-3.5 h-3.5"
              style={{
                color: liked ? 'var(--oxblood)' : 'var(--gold)',
                fill: liked ? 'var(--oxblood)' : 'none',
              }}
            />
            <span>{loading ? '—' : `${likes.toLocaleString()} likes`}</span>
          </span>
          <span className="inline-flex items-center gap-1.5" title="Reader comments">
            <MessageSquare className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            <span>{loading ? '—' : `${comments.length} notes`}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={handleToggleLike}
          disabled={likeBusy}
          className={`ir-btn ir-btn--sm ${liked ? 'ir-btn--solid' : 'ir-btn--ghost'}`}
        >
          <Heart
            className="w-3.5 h-3.5"
            style={{ fill: liked ? 'currentColor' : 'none' }}
          />
          <span>{liked ? 'Liked' : 'Like chapter'}</span>
        </button>
      </div>

      {/* Margin Notes / Comments */}
      <div className="mt-8">
        <div
          className="flex items-baseline justify-between gap-3 pb-3 mb-5"
          style={{ borderBottom: '1px solid var(--rule)' }}
        >
          <h3 className="ir-heading" style={{ fontSize: '1.65rem', margin: 0 }}>
            Reader Margin Notes
          </h3>
          {chapterLabel && <span className="ir-small-caps">{chapterLabel}</span>}
        </div>

        {user ? (
          <form
            onSubmit={handlePostComment}
            style={{
              border: '1px solid var(--rule-strong)',
              background: 'var(--paper-raised)',
              padding: '1.2rem',
            }}
          >
            <label htmlFor={`comment-input-${chapterId}`} className="ir-small-caps block mb-2">
              Leave a note as {penName}
            </label>
            <textarea
              id={`comment-input-${chapterId}`}
              rows={3}
              maxLength={2000}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write your thoughts in the margin…"
              className="ir-input"
              style={{ resize: 'vertical' }}
            />
            {errorMsg && (
              <p className="mt-2 text-sm" style={{ color: 'var(--oxblood)' }}>
                {errorMsg}
              </p>
            )}
            <div className="mt-3 flex justify-end">
              <button
                type="submit"
                disabled={posting || !commentText.trim()}
                className="ir-btn ir-btn--solid ir-btn--sm"
              >
                <span>{posting ? 'Publishing…' : 'Publish Note'}</span>
                <span className="ir-arrow" aria-hidden="true">→</span>
              </button>
            </div>
          </form>
        ) : (
          <div
            className="flex flex-wrap items-center justify-between gap-4"
            style={{
              border: '1px solid var(--rule-strong)',
              background: 'var(--paper-raised)',
              padding: '1.25rem 1.4rem',
            }}
          >
            <p style={{ margin: 0, color: 'var(--ink-soft)', fontSize: '1rem' }}>
              Sign in with your Reader Pass to like chapters and leave a note in the margin.
            </p>
            <button
              type="button"
              onClick={() => onRequireAuth('Sign in to leave a note on this chapter.')}
              className="ir-btn ir-btn--solid ir-btn--sm"
            >
              <span>Sign In / Register</span>
              <span className="ir-arrow" aria-hidden="true">→</span>
            </button>
          </div>
        )}

        <div className="mt-6">
          {!loading && comments.length === 0 && (
            <p
              style={{
                padding: '1.5rem 0',
                textAlign: 'center',
                fontStyle: 'italic',
                color: 'var(--ink-muted)',
              }}
            >
              No margin notes on this chapter yet.
            </p>
          )}
          {comments.map((c) => (
            <article
              key={c.id}
              style={{
                padding: '1.25rem 0.25rem',
                borderBottom: '1px solid var(--rule)',
              }}
            >
              <div className="flex items-baseline justify-between gap-3">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span
                    style={{
                      fontFamily: 'var(--display)',
                      fontSize: '1.15rem',
                      fontWeight: 600,
                      color: 'var(--ink)',
                    }}
                  >
                    {c.author_name}
                  </span>
                  <span className="ir-small-caps">{formatDate(c.created_at)}</span>
                </div>
                {user?.id === c.user_id && (
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    aria-label="Delete comment"
                    className="ir-icon-btn"
                    style={{ height: '1.8rem', minWidth: '1.8rem', padding: '0 0.4rem' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p
                style={{
                  margin: '0.5rem 0 0',
                  whiteSpace: 'pre-wrap',
                  color: 'var(--ink-soft)',
                  fontSize: '1.05rem',
                  lineHeight: 1.62,
                }}
              >
                {c.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
