import React, { useEffect, useMemo, useState } from 'react';
import {
  CornerDownRight,
  Eye,
  Heart,
  MessageSquare,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import {
  deleteChapterComment,
  fetchChapterEngagement,
  isAdminUser,
  postChapterComment,
  recordChapterViewOncePerSession,
  toggleChapterLike,
  toggleCommentReaction,
} from '../lib/storyMetrics';
import { pluralize } from '../lib/roman';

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
  const [userReactions, setUserReactions] = useState({});
  const [loading, setLoading] = useState(true);
  const [likeBusy, setLikeBusy] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [posting, setPosting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Reply state
  const [replyingToId, setReplyingToId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replyPosting, setReplyPosting] = useState(false);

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
        setUserReactions(engagement.userReactions || {});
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

  // Organize into top-level comments and replies map
  const { topComments, repliesByParent } = useMemo(() => {
    const top = [];
    const repliesMap = {};
    for (const c of comments) {
      if (!c.parent_id) {
        top.push(c);
      } else {
        if (!repliesMap[c.parent_id]) repliesMap[c.parent_id] = [];
        repliesMap[c.parent_id].push(c);
      }
    }
    // Sort replies oldest-first so conversation reads naturally top to bottom
    for (const key of Object.keys(repliesMap)) {
      repliesMap[key].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    }
    return { topComments: top, repliesByParent: repliesMap };
  }, [comments]);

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
      const created = await postChapterComment(storyId, chapterId, user.id, commentText, null);
      setComments((prev) => [created, ...prev]);
      setCommentText('');
    } catch (err) {
      setErrorMsg(err.message || 'Could not post comment.');
    } finally {
      setPosting(false);
    }
  };

  const handlePostReply = async (e, parentId) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth('Sign in with your Reader Pass to reply.');
      return;
    }
    if (!replyText.trim() || replyPosting) return;
    setReplyPosting(true);
    try {
      const created = await postChapterComment(storyId, chapterId, user.id, replyText, parentId);
      setComments((prev) => [...prev, created]);
      setReplyText('');
      setReplyingToId(null);
    } catch (err) {
      setErrorMsg(err.message || 'Could not post reply.');
    } finally {
      setReplyPosting(false);
    }
  };

  const handleDelete = async (commentId) => {
    if (!user) return;
    const previous = comments;
    setComments((prev) => prev.filter((c) => c.id !== commentId && c.parent_id !== commentId));
    try {
      await deleteChapterComment(commentId, user.id, isAdminUser(user));
    } catch {
      setComments(previous);
    }
  };

  const handleReact = async (commentId, nextReaction) => {
    if (!user) {
      onRequireAuth('Sign in with your Reader Pass to like or dislike comments.');
      return;
    }
    const current = userReactions[commentId] || 0;
    const target = current === nextReaction ? 0 : nextReaction;

    // Optimistic update
    setUserReactions((prev) => ({ ...prev, [commentId]: target }));
    setComments((prev) =>
      prev.map((c) => {
        if (c.id !== commentId) return c;
        let likesCount = Number(c.likes_count || 0);
        let dislikesCount = Number(c.dislikes_count || 0);
        if (current === 1) likesCount = Math.max(0, likesCount - 1);
        if (current === -1) dislikesCount = Math.max(0, dislikesCount - 1);
        if (target === 1) likesCount += 1;
        if (target === -1) dislikesCount += 1;
        return { ...c, likes_count: likesCount, dislikes_count: dislikesCount };
      })
    );

    try {
      await toggleCommentReaction(commentId, user.id, nextReaction, current);
    } catch {
      // Revert on failure
      setUserReactions((prev) => ({ ...prev, [commentId]: current }));
      const refreshed = await fetchChapterEngagement(storyId, chapterId, user.id);
      setComments(refreshed.comments);
      setUserReactions(refreshed.userReactions || {});
    }
  };

  const penName = user?.user_metadata?.pen_name || user?.email?.split('@')[0] || 'Reader';
  const isAdmin = isAdminUser(user);

  const renderCommentNode = (c, isReply = false, rootParentId = null) => {
    const myReaction = userReactions[c.id] || 0;
    const likeCount = Number(c.likes_count || 0);
    const dislikeCount = Number(c.dislikes_count || 0);
    const replyTargetId = rootParentId || c.id;

    return (
      <div key={c.id}>
        <div className="flex items-baseline justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-2.5">
            {isReply && (
              <CornerDownRight
                className="w-3 h-3 self-center"
                style={{ color: 'var(--gold)' }}
                aria-hidden="true"
              />
            )}
            <span
              style={{
                fontFamily: 'var(--display)',
                fontSize: isReply ? '1.05rem' : '1.15rem',
                fontWeight: 600,
                color: 'var(--ink)',
              }}
            >
              {c.author_name}
            </span>
            <span className="ir-small-caps">{formatDate(c.created_at)}</span>
          </div>
          {(user?.id === c.user_id || isAdmin) && (
            <button
              type="button"
              onClick={() => handleDelete(c.id)}
              aria-label={isAdmin && user?.id !== c.user_id ? 'Remove comment (Author)' : 'Delete comment'}
              title={isAdmin && user?.id !== c.user_id ? 'Remove note (Author)' : 'Delete comment'}
              className="ir-icon-btn"
              style={{ height: '1.8rem', minWidth: '1.8rem', padding: '0 0.4rem' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <p
          style={{
            margin: '0.45rem 0 0',
            whiteSpace: 'pre-wrap',
            color: 'var(--ink-soft)',
            fontSize: isReply ? '0.98rem' : '1.05rem',
            lineHeight: 1.62,
          }}
        >
          {c.body}
        </p>

        {/* Like / Dislike / Reply Actions */}
        <div className="mt-2.5 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => handleReact(c.id, 1)}
            aria-pressed={myReaction === 1}
            className="ir-comment-action"
            style={{ color: myReaction === 1 ? 'var(--gold)' : 'var(--ink-muted)' }}
          >
            <ThumbsUp
              className="w-3 h-3"
              style={{ fill: myReaction === 1 ? 'currentColor' : 'none' }}
            />
            <span>{likeCount}</span>
          </button>

          <button
            type="button"
            onClick={() => handleReact(c.id, -1)}
            aria-pressed={myReaction === -1}
            className="ir-comment-action"
            style={{ color: myReaction === -1 ? 'var(--oxblood)' : 'var(--ink-muted)' }}
          >
            <ThumbsDown
              className="w-3 h-3"
              style={{ fill: myReaction === -1 ? 'currentColor' : 'none' }}
            />
            <span>{dislikeCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!user) {
                onRequireAuth('Sign in with your Reader Pass to reply.');
                return;
              }
              setReplyingToId((curr) => (curr === replyTargetId ? null : replyTargetId));
              setReplyText(isReply ? `@${c.author_name} ` : '');
            }}
            className="ir-comment-action"
          >
            <span>Reply</span>
          </button>
        </div>
      </div>
    );
  };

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
            <span>{loading ? '—' : pluralize(views, 'view')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5" title="Reader likes">
            <Heart
              className="w-3.5 h-3.5"
              style={{
                color: liked ? 'var(--oxblood)' : 'var(--gold)',
                fill: liked ? 'var(--oxblood)' : 'none',
              }}
            />
            <span>{loading ? '—' : pluralize(likes, 'like')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5" title="Reader comments">
            <MessageSquare className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            <span>{loading ? '—' : pluralize(comments.length, 'note')}</span>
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
              Sign in with your Reader Pass to like, reply, highlight passages, and save your reading line.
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
          {!loading && topComments.length === 0 && (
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
          {topComments.map((c) => {
            const replies = repliesByParent[c.id] || [];
            return (
              <article
                key={c.id}
                style={{
                  padding: '1.25rem 0.25rem',
                  borderBottom: '1px solid var(--rule)',
                }}
              >
                {renderCommentNode(c, false, c.id)}

                {/* Replies Thread */}
                {replies.length > 0 && (
                  <div
                    className="mt-4 space-y-3.5"
                    style={{
                      borderLeft: '1px solid var(--rule-strong)',
                      paddingLeft: '1.15rem',
                      marginLeft: '0.45rem',
                    }}
                  >
                    {replies.map((r) => renderCommentNode(r, true, c.id))}
                  </div>
                )}

                {/* Inline Reply Form */}
                {replyingToId === c.id && (
                  <form
                    onSubmit={(e) => handlePostReply(e, c.id)}
                    className="mt-4"
                    style={{
                      borderLeft: '2px solid var(--gold)',
                      paddingLeft: '1rem',
                      marginLeft: '0.45rem',
                    }}
                  >
                    <label htmlFor={`reply-input-${c.id}`} className="ir-small-caps block mb-1.5">
                      Replying to {c.author_name}
                    </label>
                    <textarea
                      id={`reply-input-${c.id}`}
                      rows={2}
                      maxLength={2000}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write your reply…"
                      className="ir-input"
                      style={{ resize: 'vertical' }}
                    />
                    <div className="mt-2.5 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingToId(null);
                          setReplyText('');
                        }}
                        className="ir-btn ir-btn--ghost ir-btn--sm"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={replyPosting || !replyText.trim()}
                        className="ir-btn ir-btn--solid ir-btn--sm"
                      >
                        {replyPosting ? 'Sending…' : 'Post Reply'}
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
