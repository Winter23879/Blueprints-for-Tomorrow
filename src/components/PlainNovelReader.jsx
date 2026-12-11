import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Edit3, Link2, Moon, Sun } from 'lucide-react';
import { ChapterEngagement } from './ChapterEngagement';
import { ChapterProseBody } from './ChapterProseBody';
import {
  fetchChapterHighlights,
  fetchReaderBookmark,
  fetchStoryStats,
  isAdminUser,
  saveReaderBookmark,
  toggleParagraphHighlight,
} from '../lib/storyMetrics';
import { copyChapterUrl } from '../lib/share';
import { computeParagraphStats } from '../lib/storyParser';
import { pluralize, toRoman } from '../lib/roman';
import { BrandMark } from './BrandMark';
import { ChapterSelect } from './ChapterSelect';
import coldFilterCover from '../assets/cold-filter-coffee-cover.png';

function getMetaStats(ch) {
  if (!ch) return { words: 0, readMins: 1 };
  if (Number.isFinite(ch.wordCount) && ch.wordCount > 0) {
    return {
      words: Number(ch.wordCount),
      readMins: Math.max(1, Number(ch.readMins || Math.ceil(ch.wordCount / 200))),
    };
  }
  const { wordCount, readMins } = computeParagraphStats(ch.paragraphs || []);
  return { words: wordCount, readMins };
}

export function PlainNovelReader({
  story,
  view,
  chapterIdx,
  activeChapter,
  chapterLoading = false,
  onNavigateCover,
  onNavigateChapter,
  onBackToLibrary,
  user,
  onOpenAuth,
  onOpenAccount,
  onOpenAuthor,
  onEditInStudio,
  onBackToAdmin,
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

  const chaptersList = useMemo(
    () => (story ? story.chapters || [] : []),
    [story]
  );
  const chapterMeta = useMemo(
    () =>
      chaptersList[chapterIdx] ||
      chaptersList[0] || {
        id: `${story ? story.id : 'story'}-ch1`,
        number: '01',
        chapterNumber: 1,
        title: 'Chapter One',
        publishedAt: '',
        authorNote: '',
        wordCount: 0,
        readMins: 1,
      },
    [chaptersList, chapterIdx, story]
  );

  const chapter = useMemo(
    () =>
      activeChapter && activeChapter.id === chapterMeta.id
        ? activeChapter
        : { ...chapterMeta, paragraphs: activeChapter?.paragraphs || [] },
    [activeChapter, chapterMeta]
  );

  const stats = useMemo(() => getMetaStats(chapter), [chapter]);
  const totalWords = useMemo(
    () => chaptersList.reduce((sum, ch) => sum + getMetaStats(ch).words, 0),
    [chaptersList]
  );

  const isPoetry = story?.kind === 'poetry';
  const unitSingular = isPoetry ? 'Poem' : 'Chapter';
  const isAdmin = isAdminUser(user);
  const isDraftChapter = Boolean(chapter.status && chapter.status !== 'published');
  const coverSrc = story?.coverUrl || (story?.id === 'xyz' ? coldFilterCover : '');
  const hasParagraphs = Array.isArray(chapter.paragraphs) && chapter.paragraphs.length > 0;

  useEffect(() => {
    document.documentElement.style.setProperty('--read-size', `${readSize}rem`);
    try {
      localStorage.setItem('ir-size', String(readSize));
    } catch {
      // ignore
    }
  }, [readSize]);

  useEffect(() => {
    if (view !== 'cover' || !story?.id) return undefined;
    let cancelled = false;
    fetchStoryStats(story.id).then((map) => {
      if (!cancelled) setChapterStatsMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, [view, story?.id]);

  // Load logged-in reader's highlights & saved bookmark line
  useEffect(() => {
    if (!user?.id || !story?.id) return undefined;
    let cancelled = false;
    Promise.all([
      view === 'chapter'
        ? fetchChapterHighlights(story.id, chapter.id, user.id)
        : Promise.resolve([]),
      fetchReaderBookmark(story.id, user.id),
    ]).then(([hlRows, bm]) => {
      if (cancelled) return;
      setHighlightedIdxs(new Set(hlRows.map((r) => r.paragraph_idx)));
      setBookmark(bm);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id, view, story?.id, chapter.id]);

  // Scroll to saved bookmark or requested passage / comments section once paragraphs render
  useEffect(() => {
    if (view !== 'chapter') return undefined;
    if (scrollRequest && scrollRequest.chapterId === chapter.id) {
      pendingScrollParaRef.current = scrollRequest.targetId
        ? `id:${scrollRequest.targetId}`
        : scrollRequest.paragraphIdx;
    }
    if (pendingScrollParaRef.current === null || !hasParagraphs) return undefined;
    const target = pendingScrollParaRef.current;
    const timer = setTimeout(() => {
      const el =
        typeof target === 'string' && target.startsWith('id:')
          ? document.getElementById(target.slice(3))
          : document.querySelector(`[data-para-idx="${target}"]`);
      if (el) {
        el.scrollIntoView({
          behavior: 'smooth',
          block: typeof target === 'string' ? 'start' : 'center',
        });
        pendingScrollParaRef.current = null;
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [view, chapter.id, scrollRequest, hasParagraphs]);

  useEffect(() => {
    if (view !== 'chapter') {
      restoredChapterRef.current = '';
      return undefined;
    }

    const scrollKey = `inkwell_scroll_${story?.id || 'story'}_${chapter.id}`;
    if (hasParagraphs && restoredChapterRef.current !== chapter.id) {
      restoredChapterRef.current = chapter.id;
      if (pendingScrollParaRef.current === null) {
        try {
          const savedY = Number(localStorage.getItem(scrollKey) || 0);
          requestAnimationFrame(() => {
            window.scrollTo({ top: savedY > 40 ? savedY : 0, left: 0, behavior: 'instant' });
          });
        } catch {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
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
  }, [view, story?.id, chapter.id, hasParagraphs]);

  const navigateToChapter = (idx, e) => {
    if (e?.currentTarget) e.currentTarget.blur();
    setSelectedLineIdx(null);
    setScrollPct(0);
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    onNavigateChapter(idx);
  };

  const penName = user?.user_metadata?.pen_name || user?.email?.split('@')[0] || '';
  const prevChapter = chapterIdx > 0 ? chaptersList[chapterIdx - 1] : null;
  const nextChapter = chapterIdx < chaptersList.length - 1 ? chaptersList[chapterIdx + 1] : null;

  const activeHighlights = useMemo(
    () => (user?.id ? highlightedIdxs : new Set()),
    [user?.id, highlightedIdxs]
  );
  const activeBookmark = user?.id ? bookmark : null;

  const bookmarkedChapterIdx = activeBookmark
    ? chaptersList.findIndex((c) => c.id === activeBookmark.chapter_id)
    : -1;
  const bookmarkedChapter =
    bookmarkedChapterIdx >= 0 ? chaptersList[bookmarkedChapterIdx] : null;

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
      await toggleParagraphHighlight(story.id, chapter.id, idx, text, user.id, isHl);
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
      await saveReaderBookmark(story.id, chapter.id, idx, user.id);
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
    await copyChapterUrl(story.slug, chapter.number, story.id === 'xyz');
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

            {view === 'chapter' && chaptersList.length > 0 && (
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
                  chapters={chaptersList}
                  valueIdx={chapterIdx}
                  onChange={(idx) => navigateToChapter(idx)}
                  roman
                  compactMobile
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

            {isAdmin && onBackToAdmin && (
              <button
                type="button"
                onClick={onBackToAdmin}
                title="Open Author Admin Panel"
                className="ir-icon-btn ir-icon-btn--bordered"
                style={{ borderColor: 'var(--gold)', color: 'var(--gold)' }}
              >
                <span>Admin</span>
              </button>
            )}

            {user ? (
              <button
                type="button"
                onClick={onOpenAccount}
                title={`Signed in as ${penName} (manage Reader Pass)`}
                className="ir-icon-btn ir-icon-btn--bordered"
              >
                <span className="max-w-[52px] sm:max-w-[75px] truncate">{penName}</span>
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
                  {coverSrc ? (
                    <div className="border border-[var(--rule-strong)]">
                      <img
                        src={coverSrc}
                        alt={`${story.title} book cover by ${story.author}`}
                        className="block w-full aspect-[2/3] object-cover"
                      />
                    </div>
                  ) : (
                    <div className="ir-plate" style={{ aspectRatio: '2 / 3', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                      <span className="ir-small-caps">{story.kind}</span>
                      <p className="ir-plate__title" style={{ fontSize: '1.75rem', marginTop: '0.75rem' }}>
                        {story.title}
                      </p>
                      <p className="ir-plate__meta">by {story.author}</p>
                    </div>
                  )}

                  {chaptersList.length > 0 && (
                    <div className="mt-4 space-y-2">
                      <button
                        type="button"
                        onClick={(e) =>
                          bookmarkedChapter ? jumpToBookmark() : navigateToChapter(chapterIdx, e)
                        }
                        className="ir-btn ir-btn--solid w-full"
                      >
                        <span>
                          {bookmarkedChapter
                            ? `Resume Saved Line · ${isPoetry ? 'No.' : 'Ch.'} ${toRoman(bookmarkedChapter.number)}`
                            : chapterIdx > 0
                            ? `Continue · ${unitSingular} ${toRoman(chapter.number)}`
                            : 'Begin Reading'}
                        </span>
                        <span className="ir-arrow" aria-hidden="true">
                          →
                        </span>
                      </button>
                      {chapterIdx > 0 && (
                        <button
                          type="button"
                          onClick={(e) => navigateToChapter(0, e)}
                          className="ir-btn ir-btn--ghost ir-btn--sm w-full"
                        >
                          From {unitSingular} I
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="ir-feature__body">
                  <p className="ir-eyebrow">
                    {(story.tags || []).join(' · ') || story.kind}
                  </p>
                  <h2>{story.title}</h2>
                  <p className="ir-feature__byline">
                    by{' '}
                    <button
                      type="button"
                      onClick={onOpenAuthor}
                      className="ir-section-link"
                      style={{
                        textTransform: 'none',
                        letterSpacing: 'normal',
                        fontFamily: 'inherit',
                        fontSize: 'inherit',
                        fontStyle: 'italic',
                      }}
                    >
                      {story.author}
                    </button>{' '}
                    · {story.status} · {story.language} · {totalWords.toLocaleString()} words
                  </p>
                  <p className="ir-feature__text">{story.synopsis}</p>

                  <h3
                    className="ir-small-caps"
                    style={{ marginTop: '2.5rem', marginBottom: '1rem', fontSize: '0.68rem' }}
                  >
                    Table of Contents
                  </h3>

                  {chaptersList.length === 0 ? (
                    <p style={{ color: 'var(--ink-muted)', fontStyle: 'italic' }}>
                      First pages are being prepared. Check back soon.
                    </p>
                  ) : (
                    <ol className="ir-chapter-list">
                      {chaptersList.map((ch, idx) => {
                        const chStats = getMetaStats(ch);
                        const remote = chapterStatsMap[ch.id];
                        const isCurrent = idx === chapterIdx;
                        return (
                          <li key={ch.id}>
                            <button
                              type="button"
                              onClick={(e) => navigateToChapter(idx, e)}
                              className={`ir-chapter-row ${
                                isCurrent ? 'ir-chapter-row--current' : ''
                              }`}
                            >
                              <span className="ir-chapter-row__no">{Number(ch.number)}</span>
                              <span className="ir-chapter-row__title">
                                {ch.title}{' '}
                                {ch.status && ch.status !== 'published' && (
                                  <span
                                    className="ir-small-caps"
                                    style={{ color: 'var(--oxblood)', marginLeft: '0.4rem' }}
                                  >
                                    Draft
                                  </span>
                                )}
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
                  )}

                  {story.status === 'Ongoing' && (
                    <p
                      className="mt-5 font-story italic text-base"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      The next {unitSingular.toLowerCase()} will be available shortly.
                    </p>
                  )}

                  {story.id === 'xyz' && (
                    <aside className="ir-author-note" style={{ marginTop: '1.5rem' }}>
                      <span className="ir-small-caps" style={{ color: 'var(--gold)' }}>
                        Note to Readers
                      </span>
                      <p style={{ margin: '0.45rem 0 0', color: 'var(--ink-soft)', fontSize: '0.98rem' }}>
                        Starting from Chapter 31 onward, the narration and prose style shift a little—quieter lines, less explaining over what the scene already shows, and cleaner dialogue rhythm. It is still the exact same story, and the change is only for the best.
                      </p>
                    </aside>
                  )}
                </div>
              </div>
            </div>
          </section>
        ) : (
          /* CHAPTER READING PAGE */
          <div className="ir-wrap ir-reader">
            <article key={chapter.id} className="ir-chapter">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onNavigateCover}
                  className="ir-section-link"
                >
                  ← {story.title} Contents
                </button>
                <div className="flex flex-wrap items-center gap-4">
                  {isAdmin && onEditInStudio && (
                    <button
                      type="button"
                      onClick={() => onEditInStudio(story.id, chapter.id)}
                      className="ir-comment-action"
                      style={{ color: 'var(--gold)' }}
                      title="Edit this chapter in Write & Publish"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  )}
                  {bookmarkedChapter && activeBookmark && (
                    <button
                      type="button"
                      onClick={jumpToBookmark}
                      className="ir-section-link"
                      style={{ color: 'var(--gold)' }}
                    >
                      Jump to saved line ({isPoetry ? 'No.' : 'Ch.'} {toRoman(bookmarkedChapter.number)}, ¶
                      {activeBookmark.paragraph_idx + 1}) →
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyChapterLink}
                    className="ir-comment-action"
                    title="Copy direct link"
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

              {chaptersList.length > 1 && (
                <div className="ir-chapter-mobile-jump">
                  <ChapterSelect
                    chapters={chaptersList}
                    valueIdx={chapterIdx}
                    onChange={(idx) => navigateToChapter(idx)}
                    roman
                    fullWidth
                    ariaLabel="Switch chapter on mobile"
                  />
                </div>
              )}

              {isDraftChapter && isAdmin && (
                <div
                  className="mb-8 flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  style={{
                    border: '1px solid var(--oxblood)',
                    background: 'var(--paper-raised)',
                  }}
                >
                  <span className="ir-small-caps" style={{ color: 'var(--oxblood)' }}>
                    Admin Draft Preview · Hidden from public readers
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    {prevChapter && (
                      <button
                        type="button"
                        onClick={(e) => navigateToChapter(chapterIdx - 1, e)}
                        className="ir-section-link"
                      >
                        ← Prev ({toRoman(prevChapter.number)})
                      </button>
                    )}
                    {nextChapter && (
                      <button
                        type="button"
                        onClick={(e) => navigateToChapter(chapterIdx + 1, e)}
                        className="ir-section-link"
                        style={{ color: 'var(--gold)' }}
                      >
                        Next ({toRoman(nextChapter.number)}) →
                      </button>
                    )}
                    {onEditInStudio && (
                      <button
                        type="button"
                        onClick={() => onEditInStudio(story.id, chapter.id)}
                        className="ir-section-link"
                        style={{ color: 'var(--gold)' }}
                      >
                        Edit in Studio
                      </button>
                    )}
                    {onBackToAdmin && (
                      <button
                        type="button"
                        onClick={onBackToAdmin}
                        className="ir-section-link"
                      >
                        ← Admin Desk
                      </button>
                    )}
                  </div>
                </div>
              )}

              <header className="ir-chapter-head">
                <p className="ir-eyebrow">
                  {unitSingular} {chapter.number}
                </p>
                <h1>{chapter.title}</h1>
                <div className="ir-chapter-head__meta">
                  <span>{story.title}</span>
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
                    by {story.author}
                  </button>
                  {chapter.publishedAt && (
                    <>
                      <span>·</span>
                      <span>{chapter.publishedAt}</span>
                    </>
                  )}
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

              {chapterLoading && !hasParagraphs ? (
                <p
                  className="py-12 text-center italic"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Turning the page…
                </p>
              ) : (
                <ChapterProseBody
                  paragraphs={chapter.paragraphs}
                  readSize={readSize}
                  preserveVerseBreaks={isPoetry}
                  interactive
                  activeHighlights={activeHighlights}
                  activeBookmark={activeBookmark}
                  chapterId={chapter.id}
                  selectedLineIdx={selectedLineIdx}
                  onSelectLine={setSelectedLineIdx}
                  onToggleHighlight={handleToggleHighlight}
                  onSaveBookmark={handleSaveBookmark}
                />
              )}

              <p className="ir-drop-note">
                End of {unitSingular} {toRoman(chapter.number)}
                {!nextChapter && story.status === 'Ongoing'
                  ? ` — The next ${unitSingular.toLowerCase()} will be available shortly.`
                  : ''}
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
                  onClick={(e) => prevChapter && navigateToChapter(chapterIdx - 1, e)}
                >
                  <span className="ir-dir">← Previous</span>
                  <span className="ir-t">
                    {prevChapter
                      ? `${toRoman(prevChapter.number)} — ${prevChapter.title}`
                      : `Beginning of the ${isPoetry ? 'collection' : 'work'}`}
                  </span>
                </button>
                <button
                  type="button"
                  className="ir-next"
                  disabled={!nextChapter}
                  onClick={(e) => nextChapter && navigateToChapter(chapterIdx + 1, e)}
                >
                  <span className="ir-dir">Next →</span>
                  <span className="ir-t">
                    {nextChapter
                      ? `${toRoman(nextChapter.number)} — ${nextChapter.title}`
                      : story.status === 'Ongoing'
                      ? `The next ${unitSingular.toLowerCase()} will be available shortly.`
                      : 'Finis'}
                  </span>
                </button>
              </nav>

              {/* Permanent Views, Likes & Comments (skipped on private drafts) */}
              <div id="chapter-engagement">
                {isDraftChapter ? (
                  <div
                    className="mt-8 px-4 py-4 text-center"
                    style={{ border: '1px solid var(--rule)', background: 'var(--paper-raised)' }}
                  >
                    <p className="ir-small-caps" style={{ margin: 0, color: 'var(--ink-muted)' }}>
                      Views, likes, and reader notes are disabled while this chapter is a private draft.
                    </p>
                  </div>
                ) : (
                  <ChapterEngagement
                    key={`${story.id}-${chapter.id}`}
                    storyId={story.id}
                    chapterId={chapter.id}
                    chapterLabel={`${unitSingular} ${toRoman(chapter.number)}`}
                    user={user}
                    onRequireAuth={onOpenAuth}
                  />
                )}
              </div>
            </article>

            {/* Sticky Right Chapter Rail */}
            <aside className="ir-rail" aria-label="Contents">
              <h2>{story.title}</h2>
              <ol>
                {chaptersList.map((ch, idx) => (
                  <li key={ch.id}>
                    <button
                      type="button"
                      aria-current={idx === chapterIdx ? 'true' : undefined}
                      onClick={(e) => navigateToChapter(idx, e)}
                    >
                      <span className="ir-n">{ch.number}</span>
                      <span>
                        {ch.title}
                        {ch.status && ch.status !== 'published' && (
                          <span
                            className="ir-small-caps"
                            style={{ color: 'var(--oxblood)', marginLeft: '0.4rem' }}
                          >
                            Draft
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
              <p className="ir-progress-note">
                {unitSingular} {Number(chapter.number)} of {chaptersList.length}
                {chapter.publishedAt ? ` · Published ${chapter.publishedAt}.` : '.'}
                {!nextChapter && story.status === 'Ongoing'
                  ? ` The next ${unitSingular.toLowerCase()} will be available shortly.`
                  : ''}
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
