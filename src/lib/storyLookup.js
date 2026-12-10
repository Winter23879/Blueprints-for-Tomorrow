import { INITIAL_CHAPTERS } from '../data/storyChapters';
import { toRoman } from './roman';

/**
 * Resolve story title, chapter label, and index from loaded CMS stories or Blueprints.
 */
export function describeStoryChapter(storyId, chapterId, stories = []) {
  if (storyId === 'blueprints') {
    const idx = INITIAL_CHAPTERS.findIndex((c) => c.id === chapterId);
    const ch = idx >= 0 ? INITIAL_CHAPTERS[idx] : null;
    const chLabel = ch ? `Ch. ${toRoman(ch.number)} · ${ch.title}` : chapterId;
    return {
      storyTitle: 'Blueprints for Tomorrow',
      storySlug: 'blueprints-for-tomorrow',
      chLabel,
      chapter: ch,
      chapterIdx: idx >= 0 ? idx : 0,
    };
  }

  const story = stories.find((s) => s.id === storyId);
  const chapters = story?.chapters || [];
  const idx = chapters.findIndex((c) => c.id === chapterId);
  const ch = idx >= 0 ? chapters[idx] : null;

  let chLabel = chapterId;
  if (ch) {
    const num = Number(ch.chapterNumber || ch.number || 0);
    chLabel = num > 0 ? `Ch. ${toRoman(num)} · ${ch.title}` : ch.title;
  } else {
    const numMatch = String(chapterId || '').match(/-ch(\d+)$/);
    if (numMatch) {
      chLabel = `Ch. ${toRoman(Number(numMatch[1]))}`;
    }
  }

  return {
    storyTitle: story?.title || (storyId === 'xyz' ? 'Cold Filter Coffee' : storyId),
    storySlug: story?.slug || (storyId === 'xyz' ? 'cold-filter-coffee' : storyId),
    chLabel,
    chapter: ch,
    chapterIdx: idx >= 0 ? idx : 0,
  };
}
