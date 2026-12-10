import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Check, Highlighter, Link2, Moon, Sun } from 'lucide-react';
import { XYZ_NOVEL } from '../data/xyzStory';
import { ChapterEngagement } from './ChapterEngagement';
import {
  fetchChapterHighlights,
  fetchReaderBookmark,
  fetchStoryStats,
  saveReaderBookmark,
  toggleParagraphHighlight,
} from '../lib/storyMetrics';
import { copyChapterUrl } from '../lib/share';
import { pluralize, toRoman } from '../lib/roman';
import { BrandMark } from './BrandMark';
import { ChapterSelect } from './ChapterSelect';
import coldFilterCover from '../assets/cold-filter-coffee-cover.png';

const HINDI_DIALOGUE_PATTERN =
  /^(\u201C(?:Dev|Rakesh|Swetha)[,!]\u201D)$|\b(tu|tera|teri|tere|tujhe|tum|tumhara|tumhare|tumne|hum|humne|humein|main|maine|mera|meri|mere|mujhe|yahan|wahan|abhi|kya|kyun|kaise|kaunsa|nahi|haan|theek|hai|hain|ho|tha|thi|the|hoon|kar|karo|karna|raha|rahi|rahe|bolo|bol|chup|chal|uth|ruk|shukriya|aiyo|arey|bhai|dada|dadi|dadaji|mama|beta|ghar|paani|khana|chai|kutta|bartan|zindagi|aaj|kal|subah|raat|baat|dil|dimaag|papa|mummy|nawabzada|majdoor|gawar|ban ke|khushboo|udaa|chalke|waise|chill|sahi|galti|apply|promise|goodnight|muh|nikal|kasam|gaya|aage|dhyaan|rakhunga|oye|kha|pehle|bahar|ko|kab|aane|lagi|toh|bas|pakdi)\b/i;

function renderWithHindiItalics(text) {
  const parts = text.split(/(\u201C[^\u201D]+\u201D)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('\u201C') && part.endsWith('\u201D') && HINDI_DIALOGUE_PATTERN.test(part)) {
      return (
        <em key={idx} className="ir-prose__hindi">
          {part}
        </em>
      );
    }
    return part;
  });
}

function getChapterStats(ch) {
  const words = ch.paragraphs
    .filter((p) => p.text)
    .map((p) => `${p.text} ${p.thoughtTail || ''}`.trim().split(/\s+/).length)
    .reduce((a, b) => a + b, 0);
  return { words, readMins: Math.max(1, Math.ceil(words / 200)) };
}

export function PlainNovelReader({
  view,
  chapterIdx,
  onNavigateCover,
  onNavigateChapter,
  onBackToLibrary,
  user,
  onOpenAuth,
  onOpenAccount,
  onOpenAuthor,
  themeKey,
  onToggleTheme,
  scrollRequest = null,
}) {
  const [readSize, setReadSize] = useState(() => {
    try {
      const saved = parseFloat(localStorage.getItem('ir-size'));
      return saved >= 1.05 && saved <= 1.7 ? saved : 1.28;
    } catch {
      return 1.28;
    }
  });
  const [scrollPct, setScrollPct] = useState(0);
  const [chapterStatsMap, setChapterStatsMap] = useState({});
  const [highlightedIdxs, setHighlightedIdxs] = useState(() => new Set());
  const [bookmark, setBookmark] = useState(null);
  const [selectedLineIdx, setSelectedLineIdx] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const pendingScrollParaRef = useRef(null);
  const restoredChapterRef = useRef('');

  const chapter = XYZ_NOVEL.chapters[chapterIdx] || XYZ_NOVEL.chapters[0];
  const stats = useMemo(() => getChapterStats(chapter), [chapter]);
  const totalWords = useMemo(
    () => XYZ_NOVEL.chapters.reduce((sum, ch) => sum + getChapterStats(ch).words, 0),
    []
  );

  useEffect(() => {
    document.documentElement.style.setProperty('--read-size', `${readSize}rem`);
    try {
      localStorage.setItem('ir-size', String(readSize));
    } catch {
      // ignore
    }
  }, [readSize]);

  useEffect(() => {
    if (view !== 'cover') return;
    let cancelled = false;
    fetchStoryStats('xyz').then((map) => {
      if (!cancelled) setChapterStatsMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, [view]);

  // Load logged-in reader's highlights & saved bookmark line
  useEffect(() => {
    if (!user?.id) return undefined;
    let cancelled = false;
    Promise.all([
      view === 'chapter'
        ? fetchChapterHighlights('xyz', chapter.id, user.id)
        : Promise.resolve([]),
      fetchReaderBookmark('xyz', user.id),
    ]).then(([hlRows, bm]) => {
      if (cancelled) return;
      setHighlightedIdxs(new Set(hlRows.map((r) => r.paragraph_idx)));
      setBookmark(bm);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id, view, chapter.id]);

  // Scroll to saved bookmark or requested passage / comments section
  useEffect(() => {
    if (view !== 'chapter') return;
    if (scrollRequest && scrollRequest.chapterId === chapter.id) {
      if (scrollRequest.targetId) {
        pendingScrollParaRef.current = `id:${scrollRequest.targetId}`;
      } else {
        pendingScrollParaRef.current = scrollRequest.paragraphIdx;
      }
    }
    if (pendingScrollParaRef.current === null) return;
    const target = pendingScrollParaRef.current;
    const timer = setTimeout(() => {
      const el =
        typeof target === 'string' && target.startsWith('id:')
          ? document.getElementById(target.slice(3))
          : document.querySelector(`[data-para-idx="${target}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: typeof target === 'string' ? 'start' : 'center' });
        pendingScrollParaRef.current = null;
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [view, chapter.id, scrollRequest]);

  useEffect(() => {
    if (view !== 'chapter') {
      restoredChapterRef.current = '';
      return undefined;
    }

    const scrollKey = `inkwell_scroll_xyz_${chapter.id}`;
    if (restoredChapterRef.current !== chapter.id) {
      restoredChapterRef.current = chapter.id;
      if (pendingScrollParaRef.current === null) {
        try {
          const savedY = Number(localStorage.getItem(scrollKey) || 0);
          requestAnimationFrame(() => {
            window.scrollTo({ top: savedY > 40 ? savedY : 0, behavior: 'instant' });
          });
        } catch {
          window.scrollTo({ top: 0, behavior: 'instant' });
        }
      }
    }

    let saveTimer = null;
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setScrollPct(max > 0 ? Math.min(100, Math.round((doc.scrollTop / max) * 100)) : 0);

      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        try {
          localStorage.setItem(scrollKey, String(Math.round(window.scrollY || doc.scrollTop || 0)));
        } catch {
          // ignore
        }
      }, 200);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (saveTimer) clearTimeout(saveTimer);
    };
  }, [view, chapter.id]);

  const penName = user?.user_metadata?.pen_name || user?.email?.split('@')[0] || '';
  const prevChapter = chapterIdx > 0 ? XYZ_NOVEL.chapters[chapterIdx - 1] : null;
  const nextChapter =
    chapterIdx < XYZ_NOVEL.chapters.length - 1 ? XYZ_NOVEL.chapters[chapterIdx + 1] : null;

  const activeHighlights = useMemo(
    () => (user?.id ? highlightedIdxs : new Set()),
    [user?.id, highlightedIdxs]
  );
  const activeBookmark = user?.id ? bookmark : null;

  const bookmarkedChapterIdx = activeBookmark
    ? XYZ_NOVEL.chapters.findIndex((c) => c.id === activeBookmark.chapter_id)
    : -1;
  const bookmarkedChapter =
    bookmarkedChapterIdx >= 0 ? XYZ_NOVEL.chapters[bookmarkedChapterIdx] : null;

  const handleToggleHighlight = async (idx, text) => {
    if (!user) {
      onOpenAuth('Sign in with your Reader Pass to highlight passages.');
      return;
    }
    const isHl = activeHighlights.has(idx);
    setHighlightedIdxs((prev) => {
      const next = new Set(prev);
      if (isHl) next.delete(idx);
      else next.add(idx);
      return next;
    });
    try {
      await toggleParagraphHighlight('xyz', chapter.id, idx, text, user.id, isHl);
    } catch {
      setHighlightedIdxs((prev) => {
        const next = new Set(prev);
        if (isHl) next.add(idx);
        else next.delete(idx);
        return next;
      });
    }
  };

  const handleSaveBookmark = async (idx) => {
    if (!user) {
      onOpenAuth('Sign in with your Reader Pass to save your reading line.');
      return;
    }
    const nextBm = { chapter_id: chapter.id, paragraph_idx: idx };
    setBookmark(nextBm);
    setSelectedLineIdx(null);
    try {
      await saveReaderBookmark('xyz', chapter.id, idx, user.id);
    } catch {
      // ignore network errors
    }
  };

  const jumpToBookmark = () => {
    if (!bookmarkedChapter || !activeBookmark) return;
    setSelectedLineIdx(null);
    if (view === 'chapter' && bookmarkedChapterIdx === chapterIdx) {
      const el = document.querySelector(`[data-para-idx="${activeBookmark.paragraph_idx}"]`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      pendingScrollParaRef.current = activeBookmark.paragraph_idx;
      onNavigateChapter(bookmarkedChapterIdx);
    }
  };

  const handleCopyChapterLink = async () => {
    await copyChapterUrl('cold-filter-coffee', chapter.number);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="ir-page">
      {view === 'chapter' && (
        <div
          className="ir-read-progress"
          style={{ width: `${scrollPct}%` }}
          aria-hidden="true"
        />
      )}

      <a className="ir-skip" href="#main">
        Skip to content
      </a>

      {/* Sticky Reader Header */}
      <header className="ir-header ir-reader-header">
        <div className="ir-wrap ir-header-inner">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToLibrary}
              className="ir-brand"
              aria-label="Inkwell Reveries, back to library"
            >
              <BrandMark />
              <span className="ir-brand__name">
                Inkwell <em>Reveries</em>
              </span>
            </button>

            {view === 'chapter' && (
              <>
                <span className="ir-sep hidden sm:inline-block" aria-hidden="true" />
                <button
                  type="button"
                  onClick={onNavigateCover}
                  className="ir-section-link hidden sm:inline-block"
                >
                  Contents
                </button>
                <ChapterSelect
                  chapters={XYZ_NOVEL.chapters}
                  valueIdx={chapterIdx}
                  onChange={onNavigateChapter}
                  roman
                />
              </>
            )}
          </div>

          <div className="ir-header-tools">
            {view === 'chapter' && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setReadSize((s) => Math.max(1.05, Number((s - 0.08).toFixed(2))))
                  }
                  className="ir-icon-btn"
                  aria-label="Decrease text size"
                >
                  A−
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setReadSize((s) => Math.min(1.7, Number((s + 0.08).toFixed(2))))
                  }
                  className="ir-icon-btn"
                  aria-label="Increase text size"
                >
                  A+
                </button>
                <span className="ir-sep" aria-hidden="true" />
              </>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-pressed={themeKey === 'night'}
              aria-label={themeKey === 'night' ? 'Switch to Paper mode' : 'Switch to Night mode'}
              className="ir-icon-btn"
            >
              {themeKey === 'night' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">
                {themeKey === 'night' ? 'Paper' : 'Night'}
              </span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={onOpenAccount}
                title={`Signed in as ${penName} (manage Reader Pass)`}
                className="ir-icon-btn ir-icon-btn--bordered"
              >
                <span className="max-w-[75px] truncate">{penName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth()}
                className="ir-icon-btn ir-icon-btn--bordered"
              >
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="main">
        {view === 'cover' ? (
          /* EDITION COVER & TABLE OF CONTENTS */
          <section className="ir-section">
            <div className="ir-wrap">
              <div className="mb-8">
                <button
                  type="button"
                  onClick={onBackToLibrary}
                  className="ir-section-link"
                >
                  ← Back to library
                </button>
              </div>

              <div className="ir-feature">
                <div className="ir-feature__cover">
                  <div className="border border-[var(--rule-strong)]">
                    <img
                      src={coldFilterCover}
                      alt="Cold Filter Coffee book cover by Winter"
                      className="block w-full aspect-[2/3] object-cover"
                    />
                  </div>
                  <div className="mt-4 space-y-2">
                    <button
                      type="button"
                      onClick={() =>
                        bookmarkedChapter ? jumpToBookmark() : onNavigateChapter(chapterIdx)
                      }
                      className="ir-btn ir-btn--solid w-full"
                    >
                      <span>
                        {bookmarkedChapter
                          ? `Resume Saved Line · Ch. ${toRoman(bookmarkedChapter.number)}`
                          : chapterIdx > 0
                          ? `Continue · Chapter ${toRoman(chapter.number)}`
                          : 'Begin Reading'}
                      </span>
                      <span className="ir-arrow" aria-hidden="true">
                        →
                      </span>
                    </button>
                    {chapterIdx > 0 && (
                      <button
                        type="button"
                        onClick={() => onNavigateChapter(0)}
                        className="ir-btn ir-btn--ghost ir-btn--sm w-full"
                      >
                        From Chapter I
                      </button>
                    )}
                  </div>
                </div>

                <div className="ir-feature__body">
                  <p className="ir-eyebrow">
                    {XYZ_NOVEL.tags.join(' · ')}
                  </p>
                  <h2>{XYZ_NOVEL.title}</h2>
                  <p className="ir-feature__byline">
                    by{' '}
                    <button
                      type="button"
                      onClick={onOpenAuthor}
                      className="ir-section-link"
                      style={{ textTransform: 'none', letterSpacing: 'normal', fontFamily: 'inherit', fontSize: 'inherit', fontStyle: 'italic' }}
                    >
                      {XYZ_NOVEL.author}
                    </button>{' '}
                    · {XYZ_NOVEL.status} · {XYZ_NOVEL.language} · {totalWords.toLocaleString()} words
                  </p>
                  <p className="ir-feature__text">{XYZ_NOVEL.synopsis}</p>

                  <h3
                    className="ir-small-caps"
                    style={{ marginTop: '2.5rem', marginBottom: '1rem', fontSize: '0.68rem' }}
                  >
                    Table of Contents
                  </h3>

                  <ol className="ir-chapter-list">
                    {XYZ_NOVEL.chapters.map((ch, idx) => {
                      const chStats = getChapterStats(ch);
                      const remote = chapterStatsMap[ch.id];
                      const isCurrent = idx === chapterIdx;
                      return (
                        <li key={ch.id}>
                          <button
                            type="button"
                            onClick={() => onNavigateChapter(idx)}
                            className={`ir-chapter-row ${
                              isCurrent ? 'ir-chapter-row--current' : ''
                            }`}
                          >
                            <span className="ir-chapter-row__no">{Number(ch.number)}</span>
                            <span className="ir-chapter-row__title">
                              {ch.title}
                              <small>
                                {ch.publishedAt} · {chStats.words.toLocaleString()} words
                                {remote
                                  ? ` · ${pluralize(remote.views, 'view')} · ${pluralize(remote.likes, 'like')} · ${pluralize(remote.comments, 'note')}`
                                  : ''}
                              </small>
                            </span>
                            <span className="ir-chapter-row__meta">{chStats.readMins} min</span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                  <p
                    className="mt-5 font-story italic text-base"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    The next chapter will be available shortly.
                  </p>
                </div>
              </div>
            </div>
          </section>
        ) : (
          /* CHAPTER READING PAGE */
          <div className="ir-wrap ir-reader">
            <article className="ir-chapter">
              <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onNavigateCover}
                  className="ir-section-link"
                >
                  ← {XYZ_NOVEL.title} Contents
                </button>
                <div className="flex flex-wrap items-center gap-4">
                  {bookmarkedChapter && activeBookmark && (
                    <button
                      type="button"
                      onClick={jumpToBookmark}
                      className="ir-section-link"
                      style={{ color: 'var(--gold)' }}
                    >
                      Jump to saved line (Ch. {toRoman(bookmarkedChapter.number)}, ¶
                      {activeBookmark.paragraph_idx + 1}) →
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyChapterLink}
                    className="ir-comment-action"
                    title="Copy direct link to this chapter"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
                        <span style={{ color: 'var(--gold)' }}>Link copied</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="w-3.5 h-3.5" />
                        <span>Copy link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <header className="ir-chapter-head">
                <p className="ir-eyebrow">Chapter {chapter.number}</p>
                <h1>{chapter.title}</h1>
                <div className="ir-chapter-head__meta">
                  <span>{XYZ_NOVEL.title}</span>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={onOpenAuthor}
                    style={{
                      background: 'transparent',
                      border: 0,
                      padding: 0,
                      cursor: 'pointer',
                      color: 'inherit',
                      textDecoration: 'underline',
                      textUnderlineOffset: '3px',
                    }}
                  >
                    by {XYZ_NOVEL.author}
                  </button>
                  <span>·</span>
                  <span>{chapter.publishedAt}</span>
                  <span>·</span>
                  <span>{stats.readMins} minute read</span>
                  <span>·</span>
                  <span>{stats.words.toLocaleString()} words</span>
                </div>
                <div className="ir-ornament" aria-hidden="true">
                  ❦
                </div>
              </header>

              <p
                className="ir-small-caps text-center mb-8"
                style={{ fontSize: '0.62rem', opacity: 0.8 }}
              >
                Tap any passage to highlight or save your reading line
              </p>

              <div className="ir-prose" style={{ fontSize: `${readSize}rem` }}>
                {chapter.paragraphs.map((p, idx) => {
                  if (p.type === 'break') {
                    return (
                      <div key={idx} className="ir-prose__scene-break" aria-hidden="true">
                        ✦ ✦ ✦
                      </div>
                    );
                  }

                  const isHl = activeHighlights.has(idx);
                  const isBm =
                    activeBookmark?.chapter_id === chapter.id &&
                    activeBookmark?.paragraph_idx === idx;
                  const isSelected = selectedLineIdx === idx;
                  const fullParaText = `${p.text || ''} ${p.thoughtTail || ''}`.trim();

                  const lineCls = [
                    'ir-prose-line ir-prose-line--interactive',
                    isHl ? 'ir-prose-line--highlighted' : '',
                    isBm ? 'ir-prose-line--bookmarked' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');

                  const renderParagraphInner = () => {
                    if (p.type === 'lyric') {
                      return (
                        <p className="ir-prose__lyric" style={{ marginBottom: 0 }}>
                          {p.text}
                        </p>
                      );
                    }
                    if (p.type === 'opening') {
                      return (
                        <p className="ir-prose__opening" style={{ marginBottom: 0 }}>
                          {renderWithHindiItalics(p.text)}
                        </p>
                      );
                    }
                    if (p.type === 'monologue') {
                      return (
                        <p className="ir-prose__monologue" style={{ marginBottom: 0 }}>
                          {p.text}
                        </p>
                      );
                    }
                    return (
                      <p style={{ marginBottom: 0 }}>
                        {renderWithHindiItalics(p.text)}
                        {p.thoughtTail && (
                          <>
                            {' '}
                            <span className="ir-prose__thought">{p.thoughtTail}</span>
                          </>
                        )}
                      </p>
                    );
                  };

                  return (
                    <div key={idx} style={{ marginBottom: '1.25em' }}>
                      <div
                        data-para-idx={idx}
                        className={lineCls}
                        onClick={() =>
                          setSelectedLineIdx((curr) => (curr === idx ? null : idx))
                        }
                      >
                        {renderParagraphInner()}
                      </div>

                      {isSelected && (
                        <div className="ir-line-tools">
                          <button
                            type="button"
                            onClick={() => handleToggleHighlight(idx, fullParaText)}
                            className="ir-comment-action"
                            style={{ color: isHl ? 'var(--gold)' : 'var(--ink)' }}
                          >
                            <Highlighter className="w-3.5 h-3.5" />
                            <span>{isHl ? 'Remove highlight' : 'Highlight'}</span>
                          </button>

                          <span className="ir-sep" style={{ height: '0.9rem' }} aria-hidden="true" />

                          <button
                            type="button"
                            onClick={() => handleSaveBookmark(idx)}
                            className="ir-comment-action"
                            style={{ color: isBm ? 'var(--oxblood)' : 'var(--ink)' }}
                          >
                            <Bookmark
                              className="w-3.5 h-3.5"
                              style={{ fill: isBm ? 'currentColor' : 'none' }}
                            />
                            <span>{isBm ? 'Saved till here' : 'Save till this line'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <p className="ir-drop-note">
                End of Chapter {toRoman(chapter.number)}
                {!nextChapter ? ' — The next chapter will be available shortly.' : ''}
              </p>

              {chapter.authorNote && (
                <aside className="ir-author-note">
                  <span className="ir-small-caps" style={{ color: 'var(--gold)' }}>
                    Author’s Note
                  </span>
                  <p style={{ margin: '0.45rem 0 0', color: 'var(--ink-soft)' }}>
                    {chapter.authorNote}
                  </p>
                </aside>
              )}

              <nav className="ir-chapter-nav" aria-label="Chapter navigation">
                <button
                  type="button"
                  disabled={!prevChapter}
                  onClick={() => prevChapter && onNavigateChapter(chapterIdx - 1)}
                >
                  <span className="ir-dir">← Previous</span>
                  <span className="ir-t">
                    {prevChapter
                      ? `${toRoman(prevChapter.number)} — ${prevChapter.title}`
                      : 'Beginning of the novel'}
                  </span>
                </button>
                <button
                  type="button"
                  className="ir-next"
                  disabled={!nextChapter}
                  onClick={() => nextChapter && onNavigateChapter(chapterIdx + 1)}
                >
                  <span className="ir-dir">Next →</span>
                  <span className="ir-t">
                    {nextChapter
                      ? `${toRoman(nextChapter.number)} — ${nextChapter.title}`
                      : 'The next chapter will be available shortly.'}
                  </span>
                </button>
              </nav>

              {/* Permanent Views, Likes & Comments */}
              <div id="chapter-engagement">
                <ChapterEngagement
                  key={`xyz-${chapter.id}`}
                  storyId="xyz"
                  chapterId={chapter.id}
                  chapterLabel={`Chapter ${toRoman(chapter.number)}`}
                  user={user}
                  onRequireAuth={onOpenAuth}
                />
              </div>
            </article>

            {/* Sticky Right Chapter Rail */}
            <aside className="ir-rail" aria-label="Chapters in this story">
              <h2>{XYZ_NOVEL.title}</h2>
              <ol>
                {XYZ_NOVEL.chapters.map((ch, idx) => (
                  <li key={ch.id}>
                    <button
                      type="button"
                      aria-current={idx === chapterIdx ? 'true' : undefined}
                      onClick={() => onNavigateChapter(idx)}
                    >
                      <span className="ir-n">{ch.number}</span>
                      <span>{ch.title}</span>
                    </button>
                  </li>
                ))}
              </ol>
              <p className="ir-progress-note">
                Chapter {Number(chapter.number)} of {XYZ_NOVEL.chapters.length} · Published {chapter.publishedAt}.
                {!nextChapter ? ' The next chapter will be available shortly.' : ''}
              </p>
            </aside>
          </div>
        )}
      </main>

      <footer className="ir-footer">
        <div className="ir-wrap">
          <div className="ir-footer-base" style={{ marginTop: 0, borderTop: 0, paddingTop: 0 }}>
            <span>© 2026 Inkwell Reveries</span>
            <button type="button" onClick={onBackToLibrary} className="ir-section-link">
              Back to the library
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
