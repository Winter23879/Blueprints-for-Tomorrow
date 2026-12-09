import React, { useEffect, useState } from 'react';
import { Eye, Heart, MessageSquare, Send, Trash2 } from 'lucide-react';
import {
  deleteChapterComment,
  fetchChapterEngagement,
  postChapterComment,
  recordChapterViewOncePerSession,
  toggleChapterLike,
} from '../lib/storyMetrics';

function formatRelativeDate(isoString) {
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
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
  themeKey = 'dark',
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

  const isSepia = themeKey === 'sepia';
  const borderCls = isSepia ? 'border-[#d6c8b2]' : 'border-white/10';
  const cardCls = isSepia ? 'border-[#d6c8b2] bg-[#efe5d3]/70' : 'border-white/10 bg-white/[0.025]';
  const mutedCls = isSepia ? 'text-[#5c4e3f]' : 'text-slate-400';
  const headingCls = isSepia ? 'text-[#140f0a]' : 'text-white';
  const bodyCls = isSepia ? 'text-[#1c1610]' : 'text-slate-200';
  const inputCls = isSepia
    ? 'bg-[#f7f1e5] border-[#cbbba2] text-[#1c1610] placeholder:text-[#7c6a56]'
    : 'bg-[#0b0d12] border-white/15 text-slate-100 placeholder:text-slate-500';
  const pillCls = isSepia
    ? 'border-[#cbbba2] bg-[#eadfcb] text-[#2b2015]'
    : 'border-white/15 bg-white/5 text-slate-200';
  const primaryBtn = isSepia
    ? 'bg-[#8c3a18] text-white hover:bg-[#702d11]'
    : 'bg-[#d4a359] text-[#11141c] hover:bg-[#dfb36f]';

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
      onRequireAuth('Sign in with your Reader Pass to leave a comment.');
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

  return (
    <section className={`${compact ? 'mt-4' : 'mt-10 border-t pt-8'} ${borderCls}`}>
      {/* Stats & Like Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={`flex items-center gap-4 font-mono text-xs ${mutedCls}`}>
          <span className="inline-flex items-center gap-1.5" title="Total chapter views">
            <Eye className="w-3.5 h-3.5" />
            <span>{loading ? '—' : views.toLocaleString()} views</span>
          </span>
          <span className="inline-flex items-center gap-1.5" title="Reader likes">
            <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
            <span>{loading ? '—' : likes.toLocaleString()} likes</span>
          </span>
          <span className="inline-flex items-center gap-1.5" title="Reader comments">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{loading ? '—' : comments.length} comments</span>
          </span>
        </div>

        <button
          type="button"
          onClick={handleToggleLike}
          disabled={likeBusy}
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
            liked
              ? 'border-rose-500/40 bg-rose-500/15 text-rose-400'
              : `${pillCls} hover:opacity-85`
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
          <span>{liked ? 'Liked' : 'Like this chapter'}</span>
        </button>
      </div>

      {/* Comments Section */}
      <div className="mt-7">
        <div className="flex items-baseline justify-between gap-2 mb-3">
          <h3 className={`font-story text-xl font-bold ${headingCls}`}>
            Reader Margin Notes
          </h3>
          {chapterLabel && (
            <span className={`font-mono text-[10px] uppercase tracking-widest ${mutedCls}`}>
              {chapterLabel}
            </span>
          )}
        </div>

        {user ? (
          <form onSubmit={handlePostComment} className={`rounded-xl border p-3.5 ${cardCls}`}>
            <textarea
              rows={3}
              maxLength={2000}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Share a thought on this chapter..."
              className={`w-full resize-y rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[#d4a359] ${inputCls}`}
            />
            {errorMsg && <p className="mt-2 text-xs text-rose-400">{errorMsg}</p>}
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className={`font-mono text-[11px] ${mutedCls}`}>
                Posting as{' '}
                <strong className={headingCls}>
                  {user.user_metadata?.pen_name || user.email?.split('@')[0] || 'Reader'}
                </strong>
              </span>
              <button
                type="submit"
                disabled={posting || !commentText.trim()}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer disabled:opacity-50 ${primaryBtn}`}
              >
                <Send className="w-3 h-3" />
                <span>{posting ? 'Posting...' : 'Post Comment'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${cardCls}`}>
            <p className={`text-sm ${mutedCls}`}>
              Sign in with your email & password (or email OTP) to like chapters and leave a note.
            </p>
            <button
              type="button"
              onClick={() => onRequireAuth('Sign in to leave a comment on this chapter.')}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer ${primaryBtn}`}
            >
              Sign In / Register
            </button>
          </div>
        )}

        <div className="mt-5 space-y-3">
          {!loading && comments.length === 0 && (
            <p className={`py-4 text-center font-story italic text-sm ${mutedCls}`}>
              No margin notes on this chapter yet. Be the first reader to leave one.
            </p>
          )}
          {comments.map((c) => (
            <div key={c.id} className={`rounded-xl border p-4 ${cardCls}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold ${headingCls}`}>{c.author_name}</span>
                  <span className={`font-mono text-[10px] ${mutedCls}`}>
                    · {formatRelativeDate(c.created_at)}
                  </span>
                </div>
                {user?.id === c.user_id && (
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    title="Delete comment"
                    className={`p-1 hover:text-rose-400 cursor-pointer ${mutedCls}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className={`mt-2 whitespace-pre-wrap font-story text-[15px] leading-relaxed ${bodyCls}`}>
                {c.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
