import React, { useState } from 'react';
import { Play, Plus, Trash2, Download, RotateCcw, ArrowLeft } from 'lucide-react';
import { CHARACTER_ROSTER, SCENE_BACKGROUNDS } from '../data/storyChapters';
import { MOOD_LIST } from '../audio/moodDetector';

const BGM_OPTIONS = [
  { id: 'auto', label: 'Auto-Detect (Follows Scene & Feeling)' },
  ...MOOD_LIST.map((m) => ({ id: m.id, label: m.label })),
];

export function StoryStudio({
  chapters,
  setChapters,
  activeChapterIdx,
  setActiveChapterIdx,
  onPlayFromLine,
  onResetStory,
}) {
  const chapter = chapters[activeChapterIdx] || chapters[0];
  const [selectedLineIdx, setSelectedLineIdx] = useState(0);
  const line = chapter.lines[selectedLineIdx] || chapter.lines[0];

  const updateLine = (patch) => {
    setChapters((prev) =>
      prev.map((ch, cIdx) => {
        if (cIdx !== activeChapterIdx) return ch;
        return {
          ...ch,
          lines: ch.lines.map((l, lIdx) => (lIdx === selectedLineIdx ? { ...l, ...patch } : l)),
        };
      })
    );
  };

  const addLineAfter = () => {
    const newLine = {
      id: `line_${Date.now()}`,
      bg: line?.bg || 'icu',
      weather: line?.weather || 'cloudy',
      bgm: line?.bgm || 'auto',
      speaker: line?.speaker || 'maya',
      stageChars: line?.stageChars ? line.stageChars.map((s) => ({ ...s })) : [{ charId: 'maya', expression: 'warm', position: 'center' }],
      text: 'New dialogue or narration line...',
    };
    setChapters((prev) =>
      prev.map((ch, cIdx) => {
        if (cIdx !== activeChapterIdx) return ch;
        const nextLines = [...ch.lines];
        nextLines.splice(selectedLineIdx + 1, 0, newLine);
        return { ...ch, lines: nextLines };
      })
    );
    setSelectedLineIdx(selectedLineIdx + 1);
  };

  const deleteLine = () => {
    if (chapter.lines.length <= 1) return;
    setChapters((prev) =>
      prev.map((ch, cIdx) => {
        if (cIdx !== activeChapterIdx) return ch;
        return { ...ch, lines: ch.lines.filter((_, idx) => idx !== selectedLineIdx) };
      })
    );
    setSelectedLineIdx(Math.max(0, selectedLineIdx - 1));
  };

  const addChapter = () => {
    const num = String(chapters.length + 1).padStart(2, '0');
    const newCh = {
      id: `ch_${Date.now()}`,
      number: num,
      title: `Chapter ${chapters.length + 1}`,
      subtitle: 'Untitled Scene',
      lines: [
        {
          id: `l_${Date.now()}`,
          bg: 'icu',
          weather: 'cloudy',
          bgm: 'icu_solemn',
          speaker: 'mom',
          stageChars: [
            { charId: 'maya', expression: 'injured_icu', position: 'left' },
            { charId: 'mom', expression: 'crying', position: 'right' },
          ],
          text: 'Write your new scene here...',
        },
      ],
    };
    setChapters((prev) => [...prev, newCh]);
    setActiveChapterIdx(chapters.length);
    setSelectedLineIdx(0);
  };

  const updateStageSlot = (pos, charId, expression) => {
    const existing = (line?.stageChars || []).filter((s) => s.position !== pos);
    if (charId) {
      existing.push({
        charId,
        expression: expression || CHARACTER_ROSTER[charId]?.expressions[0] || 'warm',
        position: pos,
      });
    }
    updateLine({ stageChars: existing });
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(chapters, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'web-novel-script.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#0c1018] text-slate-100 flex flex-col">
      {/* Studio Top Bar */}
      <header className="border-b border-white/10 bg-[#121722] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onPlayFromLine(activeChapterIdx, selectedLineIdx)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Story Player</span>
          </button>
          <div>
            <h1 className="text-sm font-bold text-white">Writer Studio // Interactive Scene Editor</h1>
            <p className="font-mono text-[10px] text-slate-400">
              Auto-saved locally · Edit dialogue, emotions (crying, bruised ICU, etc.), backgrounds &amp; music
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-xs text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={onResetStory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 font-mono text-xs text-rose-300 hover:bg-rose-500/20 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>
        </div>
      </header>

      {/* Main Editor Grid */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* Left: Chapters & Line List */}
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#10141e] p-4 flex flex-col gap-4 max-h-[88vh] overflow-y-auto">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">Chapters</span>
            <button
              type="button"
              onClick={addChapter}
              className="inline-flex items-center gap-1 rounded border border-sky-400/40 bg-sky-400/10 px-2 py-1 text-[11px] text-sky-300 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> New Chapter
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {chapters.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setActiveChapterIdx(idx);
                  setSelectedLineIdx(0);
                }}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                  idx === activeChapterIdx
                    ? 'border-sky-400 bg-sky-400/15 text-white'
                    : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                }`}
              >
                Ch {ch.number}: {ch.title}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Script Lines ({chapter.lines.length})
            </span>
            <button
              type="button"
              onClick={addLineAfter}
              className="inline-flex items-center gap-1 rounded bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 text-[11px] text-emerald-200 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Line
            </button>
          </div>

          <div className="space-y-1.5 overflow-y-auto pr-1">
            {chapter.lines.map((l, idx) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setSelectedLineIdx(idx)}
                className={`w-full text-left rounded-lg border p-2.5 text-xs transition cursor-pointer ${
                  idx === selectedLineIdx
                    ? 'border-sky-400 bg-sky-400/10 text-white'
                    : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px] text-slate-400 mb-1">
                  <span>
                    #{idx + 1} · {l.speaker ? CHARACTER_ROSTER[l.speaker]?.name || l.speaker : 'Narration'}
                  </span>
                  <span>{l.bg}</span>
                </div>
                <p className="line-clamp-2 text-[11px] leading-snug">{l.text}</p>
              </button>
            ))}
          </div>
        </aside>

        {/* Right: Line & Stage Inspector */}
        <section className="lg:col-span-8 p-5 sm:p-6 space-y-5 overflow-y-auto">
          {line && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <h2 className="text-base font-bold text-white">
                  Editing Line #{selectedLineIdx + 1} ({chapter.title})
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPlayFromLine(activeChapterIdx, selectedLineIdx)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Play From Here</span>
                  </button>
                  <button
                    type="button"
                    onClick={deleteLine}
                    disabled={chapter.lines.length <= 1}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-xs text-rose-300 disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              {/* Textarea */}
              <div>
                <label className="block font-mono text-[11px] uppercase text-slate-400 mb-1.5">
                  Dialogue / Narration Text
                </label>
                <textarea
                  rows={4}
                  value={line.text}
                  onChange={(e) => updateLine({ text: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-[#090c13] p-3 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </div>

              {/* Speaker, Background, Weather, BGM */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">Speaker</label>
                  <select
                    value={line.speaker || ''}
                    onChange={(e) => updateLine({ speaker: e.target.value || null })}
                    className="w-full rounded-lg border border-white/15 bg-[#090c13] px-2.5 py-2 text-xs text-white"
                  >
                    <option value="">Narration (No Speaker)</option>
                    {Object.values(CHARACTER_ROSTER).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">Background</label>
                  <select
                    value={line.bg}
                    onChange={(e) => updateLine({ bg: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#090c13] px-2.5 py-2 text-xs text-white"
                  >
                    {SCENE_BACKGROUNDS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">Atmosphere</label>
                  <select
                    value={line.weather || 'cloudy'}
                    onChange={(e) => updateLine({ weather: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#090c13] px-2.5 py-2 text-xs text-white"
                  >
                    <option value="cloudy">Overcast / Calm</option>
                    <option value="rain">Falling Rain</option>
                    <option value="sunbreak">Golden Sunbreak</option>
                  </select>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">Music Track</label>
                  <select
                    value={line.bgm || 'morning_kitchen'}
                    onChange={(e) => updateLine({ bgm: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#090c13] px-2.5 py-2 text-xs text-white"
                  >
                    {BGM_OPTIONS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Left / Center / Right Character Slots */}
              <div className="space-y-2">
                <span className="block font-mono text-[11px] uppercase text-slate-400">
                  Characters On Screen &amp; Expressions (e.g. injured_icu, crying, worried)
                </span>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {['left', 'center', 'right'].map((pos) => {
                    const slot = (line.stageChars || []).find((s) => s.position === pos);
                    const charMeta = slot ? CHARACTER_ROSTER[slot.charId] : null;
                    return (
                      <div key={pos} className="rounded-xl border border-white/10 bg-[#121722] p-3 space-y-2">
                        <span className="block font-mono text-[10px] uppercase text-sky-300">{pos} Slot</span>
                        <select
                          value={slot?.charId || ''}
                          onChange={(e) => updateStageSlot(pos, e.target.value, null)}
                          className="w-full rounded border border-white/15 bg-[#090c13] px-2 py-1.5 text-xs text-white"
                        >
                          <option value="">Empty</option>
                          {Object.values(CHARACTER_ROSTER).map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                        {charMeta && (
                          <select
                            value={slot.expression}
                            onChange={(e) => updateStageSlot(pos, slot.charId, e.target.value)}
                            className="w-full rounded border border-white/15 bg-[#090c13] px-2 py-1.5 text-xs text-amber-200"
                          >
                            {charMeta.expressions.map((exp) => (
                              <option key={exp} value={exp}>
                                Expression: {exp}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
