import { supabase } from './supabase';

export const ADMIN_EMAIL = 'inkwellreveries@proton.me';

export function isAdminUser(user) {
  return Boolean(user?.email && user.email.trim().toLowerCase() === ADMIN_EMAIL);
}

export async function fetchStoryStats(storyId) {
  const { data, error } = await supabase
    .from('chapter_stats')
    .select('chapter_id, views_count, likes_count, comments_count')
    .eq('story_id', storyId);

  if (error || !data) return {};
  const map = {};
  for (const row of data) {
    map[row.chapter_id] = {
      views: Number(row.views_count || 0),
      likes: Number(row.likes_count || 0),
      comments: Number(row.comments_count || 0),
    };
  }
  return map;
}

export async function fetchAllStatsSummary() {
  const { data, error } = await supabase
    .from('chapter_stats')
    .select('story_id, views_count, likes_count, comments_count');

  if (error || !data) return {};
  const summary = {};
  for (const row of data) {
    if (!summary[row.story_id]) {
      summary[row.story_id] = { views: 0, likes: 0, comments: 0 };
    }
    summary[row.story_id].views += Number(row.views_count || 0);
    summary[row.story_id].likes += Number(row.likes_count || 0);
    summary[row.story_id].comments += Number(row.comments_count || 0);
  }
  return summary;
}

export async function recordChapterViewOncePerSession(storyId, chapterId) {
  const sessionKey = `inkwell_viewed_${storyId}_${chapterId}`;
  try {
    if (sessionStorage.getItem(sessionKey)) {
      const { data } = await supabase
        .from('chapter_stats')
        .select('views_count, likes_count, comments_count')
        .eq('story_id', storyId)
        .eq('chapter_id', chapterId)
        .maybeSingle();
      return data ? Number(data.views_count || 0) : null;
    }
  } catch {
    // ignore sessionStorage restrictions
  }

  const { data, error } = await supabase.rpc('increment_chapter_view', {
    p_story_id: storyId,
    p_chapter_id: chapterId,
  });

  if (!error) {
    try {
      sessionStorage.setItem(sessionKey, '1');
    } catch {
      // ignore
    }
    return Number(data || 0);
  }
  return null;
}

export async function fetchChapterEngagement(storyId, chapterId, userId) {
  const [statsRes, commentsRes, likeRes] = await Promise.all([
    supabase
      .from('chapter_stats')
      .select('views_count, likes_count, comments_count')
      .eq('story_id', storyId)
      .eq('chapter_id', chapterId)
      .maybeSingle(),
    supabase
      .from('chapter_comments')
      .select('id, user_id, author_name, body, parent_id, likes_count, dislikes_count, created_at')
      .eq('story_id', storyId)
      .eq('chapter_id', chapterId)
      .order('created_at', { ascending: false })
      .limit(200),
    userId
      ? supabase
          .from('chapter_likes')
          .select('chapter_id')
          .eq('story_id', storyId)
          .eq('chapter_id', chapterId)
          .eq('user_id', userId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const comments = commentsRes.data || [];
  let userReactions = {};

  if (userId && comments.length > 0) {
    const ids = comments.map((c) => c.id);
    const { data: reactionsData } = await supabase
      .from('comment_reactions')
      .select('comment_id, reaction')
      .eq('user_id', userId)
      .in('comment_id', ids);

    if (reactionsData) {
      for (const r of reactionsData) {
        userReactions[r.comment_id] = Number(r.reaction);
      }
    }
  }

  return {
    views: Number(statsRes.data?.views_count || 0),
    likes: Number(statsRes.data?.likes_count || 0),
    commentsCount: Number(statsRes.data?.comments_count || 0),
    liked: Boolean(likeRes.data),
    comments,
    userReactions,
  };
}

export async function toggleChapterLike(storyId, chapterId, userId, currentlyLiked) {
  if (!userId) throw new Error('Sign in required');
  if (currentlyLiked) {
    const { error } = await supabase
      .from('chapter_likes')
      .delete()
      .eq('story_id', storyId)
      .eq('chapter_id', chapterId)
      .eq('user_id', userId);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase.from('chapter_likes').insert({
    story_id: storyId,
    chapter_id: chapterId,
    user_id: userId,
  });
  if (error) throw error;
  return true;
}

const SPAM_LINK_PATTERN = /(https?:\/\/|www\.|t\.me\/|bit\.ly\/|tinyurl\.com\/|discord\.gg\/)/i;
const REVIEW_FLAG_PATTERN =
  /(https?:\/\/|www\.|t\.me\/|bit\.ly\/|tinyurl\.com\/|discord\.gg\/|(.)\2{7,}|\b(?:fuck|fucking|bitch|asshole|dick|cock|pussy|slut|whore|porn|xxx|nude|nudes|sex|hentai|escort|casino|betting|crypto|airdrop|whatsapp\s*me|dm\s*me|telegram|onlyfans|madarchod|behenchod|bhosdike|chutiya|gandu|randi|harami)\b)/i;

export function isCommentFlagged(text) {
  return REVIEW_FLAG_PATTERN.test(text || '');
}

export async function postChapterComment(storyId, chapterId, userId, body, parentId = null) {
  if (!userId) throw new Error('Sign in required');
  const trimmed = body.trim();
  if (!trimmed) throw new Error('Comment cannot be empty');
  if (SPAM_LINK_PATTERN.test(trimmed)) {
    throw new Error('Links are not allowed in margin notes.');
  }

  const payload = {
    story_id: storyId,
    chapter_id: chapterId,
    user_id: userId,
    body: trimmed,
  };
  if (parentId) payload.parent_id = parentId;

  const { data, error } = await supabase
    .from('chapter_comments')
    .insert(payload)
    .select('id, user_id, author_name, body, parent_id, likes_count, dislikes_count, created_at')
    .single();

  if (error) {
    if (error.code === '42501') {
      throw new Error('Commenting is currently restricted for this account.');
    }
    throw error;
  }
  return data;
}

export async function deleteChapterComment(commentId, userId, isAdmin = false) {
  let query = supabase.from('chapter_comments').delete().eq('id', commentId);
  if (!isAdmin) {
    query = query.eq('user_id', userId);
  }
  const { error } = await query;
  if (error) throw error;
}

export async function toggleCommentReaction(commentId, userId, nextReaction, currentReaction) {
  if (!userId) throw new Error('Sign in required');
  if (currentReaction === nextReaction) {
    const { error } = await supabase
      .from('comment_reactions')
      .delete()
      .eq('comment_id', commentId)
      .eq('user_id', userId);
    if (error) throw error;
    return 0;
  }
  const { error } = await supabase
    .from('comment_reactions')
    .upsert({
      comment_id: commentId,
      user_id: userId,
      reaction: nextReaction,
    });
  if (error) throw error;
  return nextReaction;
}

/* ---------- Reader Highlights & Bookmarks ---------- */

export async function fetchChapterHighlights(storyId, chapterId, userId) {
  if (!userId) return [];
  const { data, error } = await supabase
    .from('reader_highlights')
    .select('id, paragraph_idx, quote_text, created_at')
    .eq('user_id', userId)
    .eq('story_id', storyId)
    .eq('chapter_id', chapterId);

  if (error || !data) return [];
  return data;
}

export async function toggleParagraphHighlight(
  storyId,
  chapterId,
  paragraphIdx,
  quoteText,
  userId,
  currentlyHighlighted
) {
  if (!userId) throw new Error('Sign in required');
  if (currentlyHighlighted) {
    const { error } = await supabase
      .from('reader_highlights')
      .delete()
      .eq('user_id', userId)
      .eq('story_id', storyId)
      .eq('chapter_id', chapterId)
      .eq('paragraph_idx', paragraphIdx);
    if (error) throw error;
    return false;
  }
  const trimmed = (quoteText || '').trim().slice(0, 1950);
  const { error } = await supabase.from('reader_highlights').upsert(
    {
      user_id: userId,
      story_id: storyId,
      chapter_id: chapterId,
      paragraph_idx: paragraphIdx,
      quote_text: trimmed || 'Highlighted passage',
    },
    { onConflict: 'user_id,story_id,chapter_id,paragraph_idx' }
  );
  if (error) throw error;
  return true;
}

export async function fetchReaderBookmark(storyId, userId) {
  if (!userId) return null;
  const { data, error } = await supabase
    .from('reader_bookmarks')
    .select('chapter_id, paragraph_idx, updated_at')
    .eq('user_id', userId)
    .eq('story_id', storyId)
    .maybeSingle();

  if (error || !data) return null;
  return data;
}

export async function saveReaderBookmark(storyId, chapterId, paragraphIdx, userId) {
  if (!userId) throw new Error('Sign in required');
  const { error } = await supabase.from('reader_bookmarks').upsert(
    {
      user_id: userId,
      story_id: storyId,
      chapter_id: chapterId,
      paragraph_idx: Math.max(0, Number(paragraphIdx) || 0),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,story_id' }
  );
  if (error) throw error;
}

export async function fetchAllUserSavedItems(userId) {
  if (!userId) return { bookmarks: [], highlights: [] };
  const [bmRes, hlRes] = await Promise.all([
    supabase
      .from('reader_bookmarks')
      .select('story_id, chapter_id, paragraph_idx, updated_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false }),
    supabase
      .from('reader_highlights')
      .select('id, story_id, chapter_id, paragraph_idx, quote_text, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);
  return {
    bookmarks: bmRes.data || [],
    highlights: hlRes.data || [],
  };
}

export async function deleteReaderHighlight(highlightId, userId) {
  if (!userId) throw new Error('Sign in required');
  const { error } = await supabase
    .from('reader_highlights')
    .delete()
    .eq('id', highlightId)
    .eq('user_id', userId);
  if (error) throw error;
}

/* ---------- Author Moderation Desk ---------- */

export async function fetchAuthorModerationData() {
  const [commentsRes, blockedRes, subsRes, profilesRes, chapterStatsRes] = await Promise.all([
    supabase
      .from('chapter_comments')
      .select(
        'id, story_id, chapter_id, user_id, author_name, body, parent_id, likes_count, dislikes_count, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(500),
    supabase
      .from('blocked_commenters')
      .select('user_id, author_name, reason, created_at')
      .order('created_at', { ascending: false }),
    supabase
      .from('newsletter_subscribers')
      .select('id, email, created_at')
      .order('created_at', { ascending: false })
      .limit(1000),
    supabase
      .from('profiles')
      .select('id, pen_name, created_at')
      .order('created_at', { ascending: false })
      .limit(1000),
    supabase
      .from('chapter_stats')
      .select('story_id, chapter_id, views_count, likes_count, comments_count'),
  ]);

  const chapterStats = chapterStatsRes.data || [];
  const summary = {};
  for (const row of chapterStats) {
    if (!summary[row.story_id]) {
      summary[row.story_id] = { views: 0, likes: 0, comments: 0 };
    }
    summary[row.story_id].views += Number(row.views_count || 0);
    summary[row.story_id].likes += Number(row.likes_count || 0);
    summary[row.story_id].comments += Number(row.comments_count || 0);
  }

  return {
    comments: commentsRes.data || [],
    blockedUsers: blockedRes.data || [],
    subscribers: subsRes.data || [],
    profiles: profilesRes.data || [],
    chapterStats,
    summary,
  };
}

export async function blockCommenter(userId, authorName, reason = 'Spam or abusive content') {
  const { error } = await supabase.from('blocked_commenters').upsert(
    {
      user_id: userId,
      author_name: authorName || 'Reader',
      reason,
    },
    { onConflict: 'user_id' }
  );
  if (error) throw error;
}

export async function unblockCommenter(userId) {
  const { error } = await supabase.from('blocked_commenters').delete().eq('user_id', userId);
  if (error) throw error;
}
