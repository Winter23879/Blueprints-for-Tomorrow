/**
 * Format a Date object into the journal's editorial date format (e.g. "10 December 2026").
 */
export function formatEditorialDate(date = new Date()) {
  try {
    return date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

/**
 * Turn a story title into a URL-safe slug.
 */
export function slugifyStoryTitle(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

/**
 * Count words and estimated reading minutes from structured paragraphs.
 */
export function computeParagraphStats(paragraphs = []) {
  const wordCount = paragraphs
    .filter((p) => p && p.text)
    .map((p) => `${p.text} ${p.thoughtTail || ''}`.trim().split(/\s+/).filter(Boolean).length)
    .reduce((a, b) => a + b, 0);
  return {
    wordCount,
    readMins: Math.max(1, Math.ceil(wordCount / 200)),
  };
}

/**
 * Convert structured chapter paragraphs back into plain editable text.
 * - *** => scene break
 * - > ... => monologue / inner voice
 * - ~ ... ~ => centered verse / lyric stanza
 * - ((...)) => muted thought tail at end of paragraph
 */
export function paragraphsToPlainText(paragraphs = []) {
  return paragraphs
    .map((p) => {
      if (!p) return '';
      if (p.type === 'break') return '***';
      if (p.type === 'lyric') {
        return `~\n${(p.text || '').trim()}\n~`;
      }
      if (p.type === 'monologue') {
        const lines = String(p.text || '')
          .split('\n')
          .map((line) => `> ${line}`);
        return lines.join('\n');
      }
      const base = (p.text || '').trim();
      if (p.thoughtTail) {
        return `${base} ((${p.thoughtTail.trim()}))`;
      }
      return base;
    })
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Parse plain author text into structured editorial paragraphs.
 */
export function plainTextToParagraphs(rawText = '', { useDropCap = true } = {}) {
  const normalized = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const result = [];
  let opened = false;
  let i = 0;

  const flushNarrativeBlock = (blockLines) => {
    const joined = blockLines.join('\n').trim();
    if (!joined) return;

    // Standalone scene break
    if (/^(?:\*\s*\*\s*\*|✦\s*✦\s*✦|-{3,})$/.test(joined)) {
      result.push({ type: 'break' });
      return;
    }

    // Monologue block if every line starts with ">"
    if (blockLines.every((l) => l.trim().startsWith('>'))) {
      const cleaned = blockLines.map((l) => l.replace(/^\s*>\s?/, '')).join('\n').trim();
      if (cleaned) result.push({ type: 'monologue', text: cleaned });
      return;
    }

    let text = joined.replace(/\n+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    let thoughtTail = '';

    const tailMatch = text.match(/^(.*?)\s*\(\(([^)]+)\)\)\s*$/);
    if (tailMatch) {
      text = tailMatch[1].trim();
      thoughtTail = tailMatch[2].trim();
    }

    if (!opened && useDropCap && !thoughtTail && result.every((r) => r.type === 'lyric')) {
      opened = true;
      result.push({ type: 'opening', text });
    } else if (thoughtTail) {
      result.push({ text, thoughtTail });
    } else {
      result.push({ text });
    }
  };

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    // Skip blank lines
    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced lyric / poetry stanza (~ ... ~)
    if (trimmed === '~') {
      i += 1;
      const verseLines = [];
      while (i < lines.length && lines[i].trim() !== '~') {
        verseLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].trim() === '~') i += 1;
      const verseText = verseLines.join('\n').trim();
      if (verseText) result.push({ type: 'lyric', text: verseText });
      continue;
    }

    // Scene break on its own line
    if (/^(?:\*\s*\*\s*\*|✦\s*✦\s*✦|-{3,})$/.test(trimmed)) {
      result.push({ type: 'break' });
      i += 1;
      continue;
    }

    // Collect contiguous non-blank lines into one paragraph block
    const block = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      lines[i].trim() !== '~' &&
      !/^(?:\*\s*\*\s*\*|✦\s*✦\s*✦|-{3,})$/.test(lines[i].trim())
    ) {
      block.push(lines[i]);
      i += 1;
    }
    flushNarrativeBlock(block);
  }

  return result;
}
