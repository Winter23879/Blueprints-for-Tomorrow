/**
 * Copy arbitrary text to the clipboard with a fallback textarea for restricted contexts.
 */
export async function copyTextToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
}

/**
 * Build a direct hash URL for a story/chapter and copy it to the clipboard.
 */
export async function copyChapterUrl(storySlug, chapterNumber, useLegacyRoot = false) {
  const pathPart =
    useLegacyRoot || storySlug === 'cold-filter-coffee' || storySlug === 'blueprints-for-tomorrow'
      ? storySlug
      : `story/${storySlug}`;
  const shareUrl = `${window.location.origin}/#/${pathPart}/ch/${Number(chapterNumber)}`;
  await copyTextToClipboard(shareUrl);
  return shareUrl;
}
