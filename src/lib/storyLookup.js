import { XYZ_NOVEL } from '../data/xyzStory';
import { INITIAL_CHAPTERS } from '../data/storyChapters';
import { toRoman } from './roman';

/**
 * Resolve story title, chapter label, and numeric chapter number for a story/chapter pair.
 */
export function describeStoryChapter(storyId, chapterId) {
  const isXyz = storyId === 'xyz';
  const list = isXyz ? XYZ_NOVEL.chapters : INITIAL_CHAPTERS;
  const storyTitle = isXyz ? XYZ_NOVEL.title : 'Blueprints for Tomorrow';
  const idx = list.findIndex((c) => c.id === chapterId);
  const ch = idx >= 0 ? list[idx] : null;
  const chLabel = ch ? `Ch. ${toRoman(ch.number)} · ${ch.title}` : chapterId;
  return { storyTitle, chLabel, chapter: ch, chapterIdx: idx >= 0 ? idx : 0 };
}
