/**
 * Build a direct hash URL for a chapter and copy it to the clipboard.
 */
export async function copyChapterUrl(storySlug, chapterNumber) {
  const shareUrl = `${window.location.origin}/#/${storySlug}/ch/${Number(chapterNumber)}`;
  try {
    await navigator.clipboard.writeText(shareUrl);
    return shareUrl;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = shareUrl;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return shareUrl;
  }
}
