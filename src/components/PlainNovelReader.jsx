import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { XYZ_NOVEL } from '../data/xyzStory';

export function PlainNovelReader({ onSelectStory }) {
  const [chapterIdx, setChapterIdx] = useState(0);
  const chapter = XYZ_NOVEL.chapters[chapterIdx] || XYZ_NOVEL.chapters[0];

  return (
    <div className="min-h-[100dvh] w-full bg-[#0b0e14] text-slate-200">
      {/* Sticky Minimal Top Header */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0b0e14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 p-1">
            <button
              type="button"
              onClick={() => onSelectStory('blueprints')}
              className="rounded-full px-3 py-1 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              Blueprints for Tomorrow
            </button>
            <button
              type="button"
              className="rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950"
            >
              {XYZ_NOVEL.title}
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-300">
            <BookOpen className="w-3.5 h-3.5 text-amber-300" />
            <select
              value={chapterIdx}
              onChange={(e) => setChapterIdx(Number(e.target.value))}
              aria-label="Select XYZ Chapter"
              className="bg-transparent font-medium text-white focus:outline-none cursor-pointer"
            >
              {XYZ_NOVEL.chapters.map((ch, idx) => (
                <option key={ch.id} value={idx} className="bg-[#0d1117] text-white">
                  {ch.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {/* Plain Scrollable Book Body (No music, no animations, no click-to-reveal) */}
      <main className="mx-auto max-w-2xl px-5 py-10 sm:px-6 sm:py-14">
        <div className="mb-10 border-b border-white/10 pb-6 text-center">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-amber-300/80">
            {XYZ_NOVEL.title} · Chapter {chapter.number}
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {chapter.title}
          </h1>
        </div>

        <article className="space-y-6 font-story text-[18px] leading-[1.8] text-slate-200 sm:text-[19px]">
          {chapter.paragraphs.map((p, idx) => (
            <p
              key={idx}
              className={
                p.type === 'lyric'
                  ? 'whitespace-pre-line border-l-2 border-amber-300/40 pl-4 italic text-slate-300'
                  : undefined
              }
            >
              {p.text}
            </p>
          ))}
        </article>
      </main>
    </div>
  );
}
