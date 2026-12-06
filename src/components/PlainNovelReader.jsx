import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowUp, BookOpen, Clock, FileText, Moon, Sun } from 'lucide-react';
import { XYZ_NOVEL } from '../data/xyzStory';

const THEMES = {
  dark: {
    page: 'bg-[#0b0e14] text-slate-200',
    header: 'border-white/10 bg-[#0b0e14]/90',
    card: 'border-white/10 bg-white/[0.03]',
    heading: 'text-white',
    muted: 'text-slate-400',
    body: 'text-slate-200',
    lyric: 'border-amber-300/45 text-slate-300',
    monologue: 'border-l-2 border-sky-300/40 bg-sky-500/[0.05] pl-4 pr-3 py-2.5 rounded-r-xl text-sky-100/90 italic',
    inlineThought: 'italic text-sky-200/90',
    hindiDialogue: 'italic text-amber-100/95',
    pill: 'border-white/15 bg-white/5 text-slate-300',
  },
  sepia: {
    page: 'bg-[#f4ede0] text-[#2b241d]',
    header: 'border-[#d8cbb8] bg-[#f4ede0]/95',
    card: 'border-[#dfd3c0] bg-[#ece2d0]/70',
    heading: 'text-[#1c1610]',
    muted: 'text-[#6e6050]',
    body: 'text-[#2b241d]',
    lyric: 'border-[#b45309]/45 text-[#4a3d2f]',
    monologue: 'border-l-2 border-[#0369a1]/45 bg-[#0369a1]/[0.05] pl-4 pr-3 py-2.5 rounded-r-xl text-[#1e3a5f] italic',
    inlineThought: 'italic text-[#1e3a5f]',
    hindiDialogue: 'italic text-[#3b2914]',
    pill: 'border-[#d3c4ae] bg-[#e7dcc9] text-[#4a3d2f]',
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

export function PlainNovelReader({ onSelectStory }) {
  const [view, setView] = useState('cover'); // 'cover' | 'chapter'
  const [chapterIdx, setChapterIdx] = useState(0);
  const [themeKey, setThemeKey] = useState('dark');
  const [fontSize, setFontSize] = useState(19);
  const [scrollPct, setScrollPct] = useState(0);

  const chapter = XYZ_NOVEL.chapters[chapterIdx] || XYZ_NOVEL.chapters[0];
  const theme = THEMES[themeKey];

  const stats = useMemo(() => getChapterStats(chapter), [chapter]);
  const totalWords = useMemo(
    () => XYZ_NOVEL.chapters.reduce((sum, ch) => sum + getChapterStats(ch).words, 0),
    []
  );

  useEffect(() => {
    if (view !== 'chapter') return undefined;
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setScrollPct(max > 0 ? Math.min(100, Math.round((doc.scrollTop / max) * 100)) : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [view]);

  const openCover = () => {
    setScrollPct(0);
    setView('cover');
  };

  const openChapter = (idx) => {
    setScrollPct(0);
    setChapterIdx(idx);
    setView('chapter');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  return (
    <div className={`min-h-[100dvh] w-full transition-colors duration-200 ${theme.page}`}>
      {/* Sticky Minimal Top Navigation + Reading Controls */}
      <header className={`sticky top-0 z-20 border-b backdrop-blur-md ${theme.header}`}>
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className={`flex items-center gap-1 rounded-full border p-0.5 ${theme.pill}`}>
            <button
              type="button"
              onClick={() => onSelectStory('blueprints')}
              className="rounded-full px-2.5 py-1 text-[11px] font-medium opacity-80 hover:opacity-100 cursor-pointer"
            >
              Blueprints for Tomorrow
            </button>
            <button
              type="button"
              onClick={openCover}
              className="rounded-full bg-amber-400 px-3 py-1 text-[11px] font-bold text-slate-950 cursor-pointer"
            >
              {XYZ_NOVEL.title}
            </button>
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
              onClick={() => setThemeKey((t) => (t === 'dark' ? 'sepia' : 'dark'))}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${theme.pill}`}
              aria-label="Toggle reading theme"
            >
              {themeKey === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{themeKey === 'dark' ? 'Paper' : 'Dark'}</span>
            </button>
          </div>
        </div>

        {/* Reading Progress Bar */}
        {view === 'chapter' && (
          <div className="h-[2px] w-full bg-black/10">
            <div className="h-full bg-amber-400 transition-all duration-150" style={{ width: `${scrollPct}%` }} />
          </div>
        )}
      </header>

      {/* FIRST PAGE: Webnovel Cover, Synopsis, Metadata & Table of Contents */}
      {view === 'cover' ? (
        <main className="mx-auto max-w-2xl px-5 py-10 sm:px-6 sm:py-16">
          <div className={`rounded-2xl border p-6 sm:p-10 ${theme.card}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
                {XYZ_NOVEL.status}
              </span>
              <span className={`font-mono text-[11px] ${theme.muted}`}>{XYZ_NOVEL.language}</span>
            </div>

            <h1 className={`mt-4 text-4xl font-bold tracking-tight sm:text-5xl ${theme.heading}`}>
              {XYZ_NOVEL.title}
            </h1>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {XYZ_NOVEL.tags.map((tag) => (
                <span key={tag} className={`rounded-full border px-2.5 py-0.5 text-[11px] ${theme.pill}`}>
                  {tag}
                </span>
              ))}
            </div>

            <div className={`mt-6 border-t pt-5 ${themeKey === 'dark' ? 'border-white/10' : 'border-[#d8cbb8]'}`}>
              <h2 className={`font-mono text-[11px] uppercase tracking-widest ${theme.muted}`}>Synopsis</h2>
              <p className={`mt-2 font-story text-[17px] leading-relaxed ${theme.body}`}>
                {XYZ_NOVEL.synopsis}
              </p>
            </div>

            <div className={`mt-6 flex flex-wrap items-center gap-4 text-xs ${theme.muted}`}>
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                {XYZ_NOVEL.chapters.length}{' '}
                {XYZ_NOVEL.chapters.length === 1 ? 'Chapter Published' : 'Chapters Published'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                {totalWords} words total
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />~{Math.max(1, Math.ceil(totalWords / 200))} min total
              </span>
            </div>

            <div className="mt-7">
              <button
                type="button"
                onClick={() => openChapter(0)}
                className="w-full sm:w-auto rounded-full bg-amber-400 px-7 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                Start Reading · {chapter.title}
              </button>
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
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => openChapter(idx)}
                    className={`flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left hover:border-amber-400/50 cursor-pointer ${theme.card}`}
                  >
                    <div>
                      <span className="font-mono text-[11px] text-amber-400">CH {ch.number}</span>
                      <p className={`text-sm font-semibold ${theme.heading}`}>{ch.title}</p>
                    </div>
                    <span className={`font-mono text-xs ${theme.muted}`}>{chStats.words} words →</span>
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
            onClick={openCover}
            className={`mb-6 inline-flex items-center gap-1.5 font-mono text-xs hover:underline cursor-pointer ${theme.muted}`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to {XYZ_NOVEL.title} Cover
          </button>

          <header className={`mb-10 border-b pb-6 text-center ${themeKey === 'dark' ? 'border-white/10' : 'border-[#d8cbb8]'}`}>
            <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-amber-400">
              {XYZ_NOVEL.title} · Chapter {chapter.number}
            </span>
            <h1 className={`mt-2 text-3xl font-bold tracking-tight sm:text-4xl ${theme.heading}`}>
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
                  <p
                    key={idx}
                    className={`whitespace-pre-line border-l-2 pl-4 italic ${theme.lyric}`}
                  >
                    {p.text}
                  </p>
                );
              }
              if (p.type === 'opening') {
                return (
                  <p
                    key={idx}
                    className="first-letter:float-left first-letter:mr-2.5 first-letter:mt-1 first-letter:text-5xl first-letter:font-bold first-letter:leading-none first-letter:text-amber-400"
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
          <footer className={`mt-14 border-t pt-8 ${themeKey === 'dark' ? 'border-white/10' : 'border-[#d8cbb8]'}`}>
            <p className={`text-center font-mono text-xs uppercase tracking-[0.25em] ${theme.muted}`}>
              — End of {chapter.title} —
            </p>

            {chapter.authorNote && (
              <div className={`mt-7 rounded-xl border p-4 sm:p-5 ${theme.card}`}>
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-400">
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
                onClick={() => openChapter(chapterIdx - 1)}
                className={`rounded-full border px-4 py-2 font-mono text-xs disabled:opacity-35 ${theme.pill}`}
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
                  onClick={() => openChapter(chapterIdx + 1)}
                  className="rounded-full bg-amber-400 px-4 py-2 font-mono text-xs font-bold text-slate-950 cursor-pointer"
                >
                  Next Chapter →
                </button>
              ) : (
                <span className={`rounded-full border px-4 py-2 font-mono text-xs opacity-60 ${theme.pill}`}>
                  Next Chapter Soon
                </span>
              )}
            </div>
          </footer>
        </main>
      )}
    </div>
  );
}
