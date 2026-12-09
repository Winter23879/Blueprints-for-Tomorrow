import { supabase } from './supabase';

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
      .select('id, user_id, author_name, body, created_at')
      .eq('story_id', storyId)
      .eq('chapter_id', chapterId)
      .order('created_at', { ascending: false })
      .limit(100),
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

  return {
    views: Number(statsRes.data?.views_count || 0),
    likes: Number(statsRes.data?.likes_count || 0),
    commentsCount: Number(statsRes.data?.comments_count || 0),
    liked: Boolean(likeRes.data),
    comments: commentsRes.data || [],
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

export async function postChapterComment(storyId, chapterId, userId, body) {
  if (!userId) throw new Error('Sign in required');
  const trimmed = body.trim();
  if (!trimmed) throw new Error('Comment cannot be empty');

  const { data, error } = await supabase
    .from('chapter_comments')
    .insert({
      story_id: storyId,
      chapter_id: chapterId,
      user_id: userId,
      body: trimmed,
    })
    .select('id, user_id, author_name, body, created_at')
    .single();

  if (error) throw error;
  return data;
}

export async function deleteChapterComment(commentId, userId) {
  const { error } = await supabase
    .from('chapter_comments')
    .delete()
    .eq('id', commentId)
    .eq('user_id', userId);
  if (error) throw error;
}
