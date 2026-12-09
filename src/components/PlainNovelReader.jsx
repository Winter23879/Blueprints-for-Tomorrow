import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { XYZ_NOVEL } from '../data/xyzStory';
import { ChapterEngagement } from './ChapterEngagement';
import { fetchStoryStats } from '../lib/storyMetrics';
import { toRoman } from '../lib/roman';
import { BrandMark } from './BrandMark';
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
  themeKey,
  onToggleTheme,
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

  useEffect(() => {
    if (view !== 'chapter') {
      restoredChapterRef.current = '';
      return undefined;
    }

    const scrollKey = `inkwell_scroll_xyz_${chapter.id}`;
    if (restoredChapterRef.current !== chapter.id) {
      restoredChapterRef.current = chapter.id;
      try {
        const savedY = Number(localStorage.getItem(scrollKey) || 0);
        requestAnimationFrame(() => {
          window.scrollTo({ top: savedY > 40 ? savedY : 0, behavior: 'instant' });
        });
      } catch {
        window.scrollTo({ top: 0, behavior: 'instant' });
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
                <select
                  value={chapterIdx}
                  onChange={(e) => onNavigateChapter(Number(e.target.value))}
                  aria-label="Jump to Chapter"
                  className="ir-select max-w-[130px] sm:max-w-[210px] truncate"
                >
                  {XYZ_NOVEL.chapters.map((ch, idx) => (
                    <option key={ch.id} value={idx}>
                      {toRoman(ch.number)} · {ch.title}
                    </option>
                  ))}
                </select>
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
                      onClick={() => onNavigateChapter(chapterIdx)}
                      className="ir-btn ir-btn--solid w-full"
                    >
                      <span>
                        {chapterIdx > 0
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
                    by {XYZ_NOVEL.author} · {XYZ_NOVEL.status} · {XYZ_NOVEL.language} · {totalWords.toLocaleString()} words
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
                            <span className="ir-chapter-row__no">{toRoman(ch.number)}</span>
                            <span className="ir-chapter-row__title">
                              {ch.title}
                              <small>
                                {chStats.words.toLocaleString()} words
                                {remote
                                  ? ` · ${remote.views} views · ${remote.likes} likes · ${remote.comments} notes`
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
              <div className="mb-8">
                <button
                  type="button"
                  onClick={onNavigateCover}
                  className="ir-section-link"
                >
                  ← {XYZ_NOVEL.title} Contents
                </button>
              </div>

              <header className="ir-chapter-head">
                <p className="ir-eyebrow">Chapter {chapter.number}</p>
                <h1>{chapter.title}</h1>
                <div className="ir-chapter-head__meta">
                  <span>{XYZ_NOVEL.title}</span>
                  <span>·</span>
                  <span>by {XYZ_NOVEL.author}</span>
                  <span>·</span>
                  <span>{stats.readMins} minute read</span>
                  <span>·</span>
                  <span>{stats.words.toLocaleString()} words</span>
                </div>
                <div className="ir-ornament" aria-hidden="true">
                  ❦
                </div>
              </header>

              <div className="ir-prose" style={{ fontSize: `${readSize}rem` }}>
                {chapter.paragraphs.map((p, idx) => {
                  if (p.type === 'break') {
                    return (
                      <div key={idx} className="ir-prose__scene-break" aria-hidden="true">
                        ✦ ✦ ✦
                      </div>
                    );
                  }
                  if (p.type === 'lyric') {
                    return (
                      <p key={idx} className="ir-prose__lyric">
                        {p.text}
                      </p>
                    );
                  }
                  if (p.type === 'opening') {
                    return (
                      <p key={idx} className="ir-prose__opening">
                        {renderWithHindiItalics(p.text)}
                      </p>
                    );
                  }
                  if (p.type === 'monologue') {
                    return (
                      <p key={idx} className="ir-prose__monologue">
                        {p.text}
                      </p>
                    );
                  }
                  return (
                    <p key={idx}>
                      {renderWithHindiItalics(p.text)}
                      {p.thoughtTail && (
                        <>
                          {' '}
                          <span className="ir-prose__thought">{p.thoughtTail}</span>
                        </>
                      )}
                    </p>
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
              <ChapterEngagement
                key={`xyz-${chapter.id}`}
                storyId="xyz"
                chapterId={chapter.id}
                chapterLabel={`Chapter ${toRoman(chapter.number)}`}
                user={user}
                onRequireAuth={onOpenAuth}
              />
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
                Chapter {Number(chapter.number)} of {XYZ_NOVEL.chapters.length}.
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
