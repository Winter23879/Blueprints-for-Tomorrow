import { supabase } from './supabase';
import { computeParagraphStats } from './storyParser';

function normalizeStoryRow(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    author: row.author || 'Winter',
    kind: row.kind || 'novel',
    status: row.status || 'Ongoing',
    language: row.language || 'English',
    tags: Array.isArray(row.tags) ? row.tags : [],
    synopsis: row.synopsis || '',
    coverUrl: row.cover_url || '',
    isPublished: Boolean(row.is_published),
    sortOrder: Number(row.sort_order ?? 10),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeChapterMeta(row) {
  return {
    id: row.id,
    storyId: row.story_id,
    number: String(row.chapter_number).padStart(2, '0'),
    chapterNumber: Number(row.chapter_number),
    title: row.title,
    publishedAt: row.published_at || '',
    authorNote: row.author_note || '',
    wordCount: Number(row.word_count || 0),
    readMins: Math.max(1, Number(row.read_mins || 1)),
    status: row.status || 'published',
  };
}

function normalizeChapterFull(row) {
  return {
    ...normalizeChapterMeta(row),
    paragraphs: Array.isArray(row.paragraphs) ? row.paragraphs : [],
  };
}

async function loadFallbackXyzStory() {
  const mod = await import('../data/xyzStory');
  const novel = mod.XYZ_NOVEL;
  return {
    id: novel.id,
    slug: 'cold-filter-coffee',
    title: novel.title,
    author: novel.author,
    kind: 'novel',
    status: novel.status,
    language: novel.language,
    tags: novel.tags || [],
    synopsis: novel.synopsis || '',
    coverUrl: '',
    isPublished: true,
    sortOrder: 1,
    chapters: novel.chapters.map((ch) => {
      const { wordCount, readMins } = computeParagraphStats(ch.paragraphs);
      return {
        id: ch.id,
        storyId: novel.id,
        number: ch.number,
        chapterNumber: Number(ch.number),
        title: ch.title,
        publishedAt: ch.publishedAt || '',
        authorNote: ch.authorNote || '',
        wordCount,
        readMins,
        status: 'published',
        paragraphs: ch.paragraphs,
      };
    }),
  };
}

/**
 * Fetch all published stories and lightweight chapter TOCs (no full body payload).
 */
export async function fetchPublishedStoriesWithIndex() {
  try {
    const [storiesRes, chaptersRes] = await Promise.all([
      supabase
        .from('stories')
        .select(
          'id, slug, title, author, kind, status, language, tags, synopsis, cover_url, is_published, sort_order, created_at, updated_at'
        )
        .eq('is_published', true)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('chapters')
        .select(
          'id, story_id, chapter_number, title, published_at, author_note, word_count, read_mins, status'
        )
        .eq('status', 'published')
        .order('chapter_number', { ascending: true }),
    ]);

    if (storiesRes.error || !storiesRes.data || storiesRes.data.length === 0) {
      return [await loadFallbackXyzStory()];
    }

    const byStory = {};
    for (const row of chaptersRes.data || []) {
      if (!byStory[row.story_id]) byStory[row.story_id] = [];
      byStory[row.story_id].push(normalizeChapterMeta(row));
    }

    return storiesRes.data.map((s) => ({
      ...normalizeStoryRow(s),
      chapters: byStory[s.id] || [],
    }));
  } catch {
    return [await loadFallbackXyzStory()];
  }
}

/**
 * Fetch a single chapter's full paragraph body from Supabase (with offline fallback).
 */
export async function fetchChapterFull(storyId, chapterId) {
  try {
    const { data, error } = await supabase
      .from('chapters')
      .select(
        'id, story_id, chapter_number, title, published_at, author_note, paragraphs, word_count, read_mins, status'
      )
      .eq('story_id', storyId)
      .eq('id', chapterId)
      .maybeSingle();

    if (!error && data) {
      return normalizeChapterFull(data);
    }
  } catch {
    // fall through to offline fallback
  }

  if (storyId === 'xyz') {
    const fallback = await loadFallbackXyzStory();
    return fallback.chapters.find((c) => c.id === chapterId) || fallback.chapters[0] || null;
  }
  return null;
}

/* ---------- Admin Author CMS Functions ---------- */

export async function fetchAdminCmsCatalog() {
  const [storiesRes, chaptersRes] = await Promise.all([
    supabase
      .from('stories')
      .select(
        'id, slug, title, author, kind, status, language, tags, synopsis, cover_url, is_published, sort_order, created_at, updated_at'
      )
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('chapters')
      .select(
        'id, story_id, chapter_number, title, published_at, author_note, word_count, read_mins, status, updated_at'
      )
      .order('chapter_number', { ascending: true }),
  ]);

  if (storiesRes.error) throw storiesRes.error;
  if (chaptersRes.error) throw chaptersRes.error;

  const byStory = {};
  for (const row of chaptersRes.data || []) {
    if (!byStory[row.story_id]) byStory[row.story_id] = [];
    byStory[row.story_id].push(normalizeChapterMeta(row));
  }

  return (storiesRes.data || []).map((s) => ({
    ...normalizeStoryRow(s),
    chapters: byStory[s.id] || [],
  }));
}

export async function fetchAdminChapterForEdit(chapterId) {
  const { data, error } = await supabase
    .from('chapters')
    .select(
      'id, story_id, chapter_number, title, published_at, author_note, paragraphs, word_count, read_mins, status'
    )
    .eq('id', chapterId)
    .single();
  if (error) throw error;
  return normalizeChapterFull(data);
}

export async function upsertCmsStory(input) {
  const row = {
    id: input.id,
    slug: input.slug,
    title: input.title.trim(),
    author: (input.author || 'Winter').trim(),
    kind: input.kind || 'novel',
    status: input.status || 'Ongoing',
    language: (input.language || 'English').trim(),
    tags: Array.isArray(input.tags) ? input.tags.filter(Boolean) : [],
    synopsis: (input.synopsis || '').trim(),
    cover_url: (input.coverUrl || '').trim(),
    is_published: Boolean(input.isPublished),
    sort_order: Number(input.sortOrder ?? 10),
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('stories')
    .upsert(row, { onConflict: 'id' })
    .select()
    .single();
  if (error) throw error;
  return normalizeStoryRow(data);
}

export async function deleteCmsStory(storyId) {
  const { error } = await supabase.from('stories').delete().eq('id', storyId);
  if (error) throw error;
}

export async function upsertCmsChapter(input) {
  const paragraphs = Array.isArray(input.paragraphs) ? input.paragraphs : [];
  const { wordCount, readMins } = computeParagraphStats(paragraphs);

  const row = {
    id: input.id,
    story_id: input.storyId,
    chapter_number: Number(input.chapterNumber),
    title: input.title.trim(),
    published_at: (input.publishedAt || '').trim(),
    author_note: (input.authorNote || '').trim(),
    paragraphs,
    word_count: wordCount,
    read_mins: readMins,
    status: input.status === 'published' ? 'published' : 'draft',
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('chapters')
    .upsert(row, { onConflict: 'id' })
    .select(
      'id, story_id, chapter_number, title, published_at, author_note, word_count, read_mins, status'
    )
    .single();
  if (error) throw error;
  return normalizeChapterMeta(data);
}

export async function deleteCmsChapter(chapterId) {
  const { error } = await supabase.from('chapters').delete().eq('id', chapterId);
  if (error) throw error;
}

export async function uploadStoryCover(file, storySlug) {
  const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${storySlug}-${Date.now()}.${ext || 'png'}`;
  const { error: uploadErr } = await supabase.storage
    .from('story-covers')
    .upload(path, file, { upsert: true });
  if (uploadErr) throw uploadErr;
  const { data } = supabase.storage.from('story-covers').getPublicUrl(path);
  return data.publicUrl;
}

export async function exportFullStoryBackup(storyId) {
  const [storyRes, chaptersRes] = await Promise.all([
    supabase.from('stories').select('*').eq('id', storyId).single(),
    supabase
      .from('chapters')
      .select('*')
      .eq('story_id', storyId)
      .order('chapter_number', { ascending: true }),
  ]);
  if (storyRes.error) throw storyRes.error;
  if (chaptersRes.error) throw chaptersRes.error;
  return {
    exportedAt: new Date().toISOString(),
    story: storyRes.data,
    chapters: chaptersRes.data || [],
  };
}
