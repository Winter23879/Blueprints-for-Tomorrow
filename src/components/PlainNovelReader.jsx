import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Clock,
  Eye,
  Feather,
  FileText,
  Heart,
  LogOut,
  MessageSquare,
  Moon,
  Sun,
  User,
} from 'lucide-react';
import { XYZ_NOVEL } from '../data/xyzStory';
import { ChapterEngagement } from './ChapterEngagement';
import { fetchStoryStats } from '../lib/storyMetrics';

const THEMES = {
  dark: {
    page: 'bg-[#0d0f14] text-slate-200',
    header: 'border-white/10 bg-[#0d0f14]/92',
    card: 'border-white/10 bg-[#141720]/90',
    heading: 'text-[#f8f5ee]',
    muted: 'text-slate-400',
    body: 'text-[#e5e0d5]',
    accent: 'text-[#d4a359]',
    accentBadge: 'bg-[#d4a359]/15 text-[#e6be7a] border border-[#d4a359]/30',
    dropCap: 'first-letter:text-[#d4a359]',
    lyric: 'border-[#d4a359]/45 text-slate-300',
    monologue:
      'border-l-2 border-[#7aa2d4]/45 bg-[#7aa2d4]/[0.06] pl-4 pr-3 py-2.5 rounded-r-xl text-[#dbe7f5] italic',
    inlineThought: 'italic text-[#b6cef0]',
    hindiDialogue: 'italic text-[#edd3a8]',
    pill: 'border-white/15 bg-white/[0.04] text-slate-200',
    primaryBtn: 'bg-[#d4a359] text-[#0d0f14] hover:bg-[#e1b570]',
    progressFill: 'bg-[#d4a359]',
    selectOpt: 'bg-[#11141c] text-white',
  },
  sepia: {
    page: 'bg-[#f6efe2] text-[#221a12]',
    header: 'border-[#ddd0bc] bg-[#f6efe2]/95',
    card: 'border-[#d7c8b1] bg-[#efe5d3]',
    heading: 'text-[#16100a]',
    muted: 'text-[#665543]',
    body: 'text-[#221a12]',
    accent: 'text-[#8c3a18]',
    accentBadge: 'bg-[#8c3a18]/12 text-[#732d10] border border-[#8c3a18]/25',
    dropCap: 'first-letter:text-[#8c3a18]',
    lyric: 'border-[#8c3a18]/50 text-[#3f3021]',
    monologue:
      'border-l-2 border-[#274c77]/50 bg-[#274c77]/[0.06] pl-4 pr-3 py-2.5 rounded-r-xl text-[#1e3550] italic',
    inlineThought: 'italic text-[#223e5e]',
    hindiDialogue: 'italic text-[#5e290d]',
    pill: 'border-[#cbbba2] bg-[#eadfcb] text-[#2b2015]',
    primaryBtn: 'bg-[#8c3a18] text-white hover:bg-[#702d11]',
    progressFill: 'bg-[#8c3a18]',
    selectOpt: 'bg-[#f6efe2] text-[#221a12]',
  },
};

const HINDI_DIALOGUE_PATTERN =
  /^(\u201C(?:Dev|Rakesh|Swetha)[,!]\u201D)$|\b(tu|tera|teri|tere|tujhe|tum|tumhara|tumhare|tumne|hum|humne|humein|main|maine|mera|meri|mere|mujhe|yahan|wahan|abhi|kya|kyun|kaise|kaunsa|nahi|haan|theek|hai|hain|ho|tha|thi|the|hoon|kar|karo|karna|raha|rahi|rahe|bolo|bol|chup|chal|uth|ruk|shukriya|aiyo|arey|bhai|dada|dadi|dadaji|mama|beta|ghar|paani|khana|chai|kutta|bartan|zindagi|aaj|kal|subah|raat|baat|dil|dimaag|papa|mummy|nawabzada|majdoor|gawar|ban ke|khushboo|udaa|chalke|waise|chill|sahi|galti|apply|promise|goodnight|muh|nikal|kasam|gaya|aage|dhyaan|rakhunga|oye|kha|pehle|bahar|ko|kab|aane|lagi|toh|bas|pakdi)\b/i;

function renderWithHindiItalics(text, hindiClass) {
  const parts = text.split(/(\u201C[^\u201D]+\u201D)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('\u201C') && part.endsWith('\u201D') && HINDI_DIALOGUE_PATTERN.test(part)) {
      return (
        <em key={idx} className={hindiClass}>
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
  onSignOut,
  themeKey,
  onToggleTheme,
}) {
  const [fontSize, setFontSize] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('inkwell_font_size'));
      return saved >= 15 && saved <= 24 ? saved : 19;
    } catch {
      return 19;
    }
  });
  const [scrollPct, setScrollPct] = useState(0);
  const [chapterStatsMap, setChapterStatsMap] = useState({});
  const restoredChapterRef = useRef('');

  const chapter = XYZ_NOVEL.chapters[chapterIdx] || XYZ_NOVEL.chapters[0];
  const theme = THEMES[themeKey] || THEMES.dark;

  const stats = useMemo(() => getChapterStats(chapter), [chapter]);
  const totalWords = useMemo(
    () => XYZ_NOVEL.chapters.reduce((sum, ch) => sum + getChapterStats(ch).words, 0),
    []
  );

  useEffect(() => {
    try {
      localStorage.setItem('inkwell_font_size', String(fontSize));
    } catch {
      // ignore
    }
  }, [fontSize]);

  // Load chapter views/likes/comments counts when viewing cover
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

  // Restore saved scroll position on reload, and persist scroll position per chapter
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

  return (
    <div className={`min-h-[100dvh] w-full transition-colors duration-200 ${theme.page}`}>
      {/* Sticky Reader Navigation Bar */}
      <header className={`sticky top-0 z-20 border-b backdrop-blur-md ${theme.header}`}>
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToLibrary}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium hover:opacity-90 cursor-pointer ${theme.pill}`}
            >
              <ArrowLeft className="w-3 h-3" />
              <span className="hidden sm:inline">Inkwell Reveries</span>
              <span className="sm:hidden">Library</span>
            </button>

            {view === 'chapter' && (
              <select
                value={chapterIdx}
                onChange={(e) => onNavigateChapter(Number(e.target.value))}
                aria-label="Jump to Chapter"
                className={`max-w-[175px] sm:max-w-xs truncate rounded-full border px-2.5 py-1 text-[11px] font-semibold focus:outline-none cursor-pointer ${theme.pill}`}
              >
                {XYZ_NOVEL.chapters.map((ch, idx) => (
                  <option key={ch.id} value={idx} className={theme.selectOpt}>
                    Ch {ch.number}: {ch.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {view === 'chapter' && (
              <>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.max(15, s - 1))}
                  className={`rounded-md border px-2 py-1 font-mono text-[11px] cursor-pointer ${theme.pill}`}
                  aria-label="Decrease font size"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.min(24, s + 1))}
                  className={`rounded-md border px-2 py-1 font-mono text-[11px] cursor-pointer ${theme.pill}`}
                  aria-label="Increase font size"
                >
                  A+
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${theme.pill}`}
              aria-label="Toggle reading theme"
            >
              {themeKey === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-[#d4a359]" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{themeKey === 'dark' ? 'Paper' : 'Dark'}</span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                title={`Signed in as ${penName} (click to sign out)`}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${theme.pill}`}
              >
                <User className="w-3 h-3" />
                <span className="max-w-[78px] truncate">{penName}</span>
                <LogOut className="w-3 h-3 opacity-70" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth()}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${theme.primaryBtn}`}
              >
                <User className="w-3 h-3" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>

        {/* Reading Progress Bar */}
        {view === 'chapter' && (
          <div className="h-[2px] w-full bg-black/10">
            <div
              className={`h-full transition-all duration-150 ${theme.progressFill}`}
              style={{ width: `${scrollPct}%` }}
            />
          </div>
        )}
      </header>

      {/* FIRST PAGE: Webnovel Cover, Synopsis, Metadata & Table of Contents */}
      {view === 'cover' ? (
        <main className="mx-auto max-w-2xl px-5 py-8 sm:px-6 sm:py-14">
          <div className={`rounded-2xl border p-6 sm:p-10 ${theme.card}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${theme.accentBadge}`}
                >
                  {XYZ_NOVEL.status}
                </span>
                <span className={`font-mono text-[11px] ${theme.muted}`}>{XYZ_NOVEL.language}</span>
              </div>
              <span className={`inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest ${theme.muted}`}>
                <Feather className="w-3 h-3" />
                Inkwell Reveries Edition
              </span>
            </div>

            <h1 className={`mt-4 font-story text-4xl font-bold tracking-tight sm:text-5xl ${theme.heading}`}>
              {XYZ_NOVEL.title}
            </h1>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {XYZ_NOVEL.tags.map((tag) => (
                <span key={tag} className={`rounded-full border px-2.5 py-0.5 text-[11px] ${theme.pill}`}>
                  {tag}
                </span>
              ))}
            </div>

            <div className={`mt-6 border-t pt-5 ${themeKey === 'dark' ? 'border-white/10' : 'border-[#d7c8b1]'}`}>
              <h2 className={`font-mono text-[11px] uppercase tracking-widest ${theme.muted}`}>Synopsis</h2>
              <p className={`mt-2 font-story text-[17px] leading-relaxed ${theme.body}`}>
                {XYZ_NOVEL.synopsis}
              </p>
            </div>

            <div className={`mt-6 flex flex-wrap items-center gap-4 text-xs ${theme.muted}`}>
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                {XYZ_NOVEL.chapters.length} Chapters Published
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                {totalWords.toLocaleString()} words total
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />~{Math.max(1, Math.ceil(totalWords / 200))} min total
              </span>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateChapter(chapterIdx)}
                className={`w-full sm:w-auto rounded-full px-7 py-3 text-sm font-bold cursor-pointer ${theme.primaryBtn}`}
              >
                {chapterIdx > 0
                  ? `Continue · Chapter ${chapter.number}`
                  : `Start Reading · ${chapter.title}`}
              </button>
              {chapterIdx > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigateChapter(0)}
                  className={`w-full sm:w-auto rounded-full border px-5 py-3 text-xs font-semibold cursor-pointer ${theme.pill}`}
                >
                  From Chapter 1
                </button>
              )}
            </div>
          </div>

          {/* Table of Contents */}
          <section className="mt-8">
            <h2 className={`mb-3 font-mono text-xs uppercase tracking-widest ${theme.muted}`}>
              Table of Contents
            </h2>
            <div className="space-y-2">
              {XYZ_NOVEL.chapters.map((ch, idx) => {
                const chStats = getChapterStats(ch);
                const remote = chapterStatsMap[ch.id];
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => onNavigateChapter(idx)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left hover:opacity-95 cursor-pointer ${theme.card}`}
                  >
                    <div className="min-w-0">
                      <span className={`font-mono text-[11px] font-bold ${theme.accent}`}>CH {ch.number}</span>
                      <p className={`truncate font-story text-base font-semibold ${theme.heading}`}>{ch.title}</p>
                    </div>
                    <div className={`shrink-0 flex items-center gap-3 font-mono text-[11px] ${theme.muted}`}>
                      {remote && (
                        <>
                          <span className="hidden sm:inline-flex items-center gap-1">
                            <Eye className="w-3 h-3" />
                            {remote.views}
                          </span>
                          <span className="hidden sm:inline-flex items-center gap-1">
                            <Heart className="w-3 h-3" />
                            {remote.likes}
                          </span>
                          <span className="hidden sm:inline-flex items-center gap-1">
                            <MessageSquare className="w-3 h-3" />
                            {remote.comments}
                          </span>
                        </>
                      )}
                      <span>{chStats.words} w →</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </main>
      ) : (
        /* CHAPTER READING PAGE */
        <main className="mx-auto max-w-[65ch] px-5 py-10 sm:px-6 sm:py-14">
          <button
            type="button"
            onClick={onNavigateCover}
            className={`mb-6 inline-flex items-center gap-1.5 font-mono text-xs hover:underline cursor-pointer ${theme.muted}`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to {XYZ_NOVEL.title} Contents
          </button>

          <header
            className={`mb-10 border-b pb-6 text-center ${
              themeKey === 'dark' ? 'border-white/10' : 'border-[#d7c8b1]'
            }`}
          >
            <span className={`font-mono text-[11px] font-bold uppercase tracking-[0.22em] ${theme.accent}`}>
              {XYZ_NOVEL.title} · Chapter {chapter.number}
            </span>
            <h1 className={`mt-2 font-story text-3xl font-bold tracking-tight sm:text-4xl ${theme.heading}`}>
              {chapter.title}
            </h1>
            <p className={`mt-2 font-mono text-[11px] ${theme.muted}`}>
              {stats.words} words · ~{stats.readMins} min read
            </p>
          </header>

          <article
            className={`space-y-6 font-story leading-[1.82] ${theme.body}`}
            style={{ fontSize: `${fontSize}px` }}
          >
            {chapter.paragraphs.map((p, idx) => {
              if (p.type === 'break') {
                return (
                  <div key={idx} className={`py-3 text-center tracking-[0.6em] select-none ${theme.muted}`}>
                    * * *
                  </div>
                );
              }
              if (p.type === 'lyric') {
                return (
                  <p key={idx} className={`whitespace-pre-line border-l-2 pl-4 italic ${theme.lyric}`}>
                    {p.text}
                  </p>
                );
              }
              if (p.type === 'opening') {
                return (
                  <p
                    key={idx}
                    className={`first-letter:float-left first-letter:mr-2.5 first-letter:mt-1 first-letter:text-5xl first-letter:font-bold first-letter:leading-none ${theme.dropCap}`}
                  >
                    {renderWithHindiItalics(p.text, theme.hindiDialogue)}
                  </p>
                );
              }
              if (p.type === 'monologue') {
                return (
                  <p key={idx} className={theme.monologue}>
                    {p.text}
                  </p>
                );
              }
              return (
                <p key={idx}>
                  {renderWithHindiItalics(p.text, theme.hindiDialogue)}
                  {p.thoughtTail && (
                    <>
                      {' '}
                      <span className={theme.inlineThought}>{p.thoughtTail}</span>
                    </>
                  )}
                </p>
              );
            })}
          </article>

          {/* End of Chapter Section */}
          <footer
            className={`mt-14 border-t pt-8 ${themeKey === 'dark' ? 'border-white/10' : 'border-[#d7c8b1]'}`}
          >
            <p className={`text-center font-mono text-xs uppercase tracking-[0.25em] ${theme.muted}`}>
              — End of {chapter.title} —
            </p>

            {chapter.authorNote && (
              <div className={`mt-7 rounded-xl border p-4 sm:p-5 ${theme.card}`}>
                <span className={`font-mono text-[10px] font-bold uppercase tracking-widest ${theme.accent}`}>
                  Author’s Note
                </span>
                <p className={`mt-1.5 font-story text-[15px] leading-relaxed ${theme.body}`}>
                  {chapter.authorNote}
                </p>
              </div>
            )}

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={chapterIdx === 0}
                onClick={() => onNavigateChapter(chapterIdx - 1)}
                className={`rounded-full border px-4 py-2 font-mono text-xs disabled:opacity-35 cursor-pointer ${theme.pill}`}
              >
                ← Prev Chapter
              </button>

              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className={`inline-flex items-center gap-1 rounded-full border px-3.5 py-2 font-mono text-xs cursor-pointer ${theme.pill}`}
              >
                <ArrowUp className="w-3.5 h-3.5" />
                Top
              </button>

              {chapterIdx < XYZ_NOVEL.chapters.length - 1 ? (
                <button
                  type="button"
                  onClick={() => onNavigateChapter(chapterIdx + 1)}
                  className={`rounded-full px-4 py-2 font-mono text-xs font-bold cursor-pointer ${theme.primaryBtn}`}
                >
                  Next Chapter →
                </button>
              ) : (
                <span className={`rounded-full border px-4 py-2 font-mono text-xs opacity-60 ${theme.pill}`}>
                  Next Chapter Soon
                </span>
              )}
            </div>

            {/* Permanent Views, Likes & Comments */}
            <ChapterEngagement
              key={`xyz-${chapter.id}`}
              storyId="xyz"
              chapterId={chapter.id}
              chapterLabel={`Chapter ${chapter.number}`}
              user={user}
              onRequireAuth={onOpenAuth}
              themeKey={themeKey}
            />
          </footer>
        </main>
      )}
    </div>
  );
}
