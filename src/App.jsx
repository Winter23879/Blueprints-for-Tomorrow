import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Edit3,
  History,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

import { CHARACTER_ROSTER, INITIAL_CHAPTERS } from './data/storyChapters';
import { soundEngine } from './audio/soundEngine';
import { detectLineMood } from './audio/moodDetector';
import { SceneBackdrop } from './components/SceneBackdrop';
import { CharacterSprite } from './components/CharacterSprite';
import { PhoneOverlay } from './components/PhoneOverlay';
import { StoryStudio } from './components/StoryStudio';
import { PlainNovelReader } from './components/PlainNovelReader';
import { XYZ_NOVEL } from './data/xyzStory';

const STORAGE_KEY = 'verma_story_vn_v1';
const IS_AUTHOR_MODE =
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('studio') === '1';

export default function App() {
  const [chapters, setChapters] = useState(() => {
    if (!IS_AUTHOR_MODE) return INITIAL_CHAPTERS;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return INITIAL_CHAPTERS;
  });

  const [activeStory, setActiveStory] = useState('blueprints'); // 'blueprints' | 'xyz'
  const [mode, setMode] = useState('player'); // 'player' | 'studio'
  const [started, setStarted] = useState(false); // Title overlay unlocks Web Audio cleanly
  const [chapterIdx, setChapterIdx] = useState(0);
  const [lineIdx, setLineIdx] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [muted, setMuted] = useState(false);
  const [logOpen, setLogOpen] = useState(false);

  const chapter = chapters[chapterIdx] || chapters[0];
  const currentLine = chapter.lines[lineIdx] || chapter.lines[0];
  const fullText = currentLine?.text || '';
  const isTyping = typedChars < fullText.length;
  const isLastLine = lineIdx >= chapter.lines.length - 1;
  const resolvedMoodId = detectLineMood(currentLine);

  // Persist user edits only in author studio mode
  useEffect(() => {
    if (!IS_AUTHOR_MODE) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(chapters));
    } catch {
      // ignore
    }
  }, [chapters]);

  const selectStory = (nextStory) => {
    if (nextStory === activeStory) return;
    soundEngine.stopAll();
    setAutoPlay(false);
    setLogOpen(false);
    if (nextStory === 'xyz') {
      setStarted(false);
    }
    setActiveStory(nextStory);
  };

  // Sync adaptive BGM mood & one-shot SFX when line advances after story start
  const lastSfxKeyRef = useRef('');
  useEffect(() => {
    if (activeStory !== 'blueprints' || !started || mode !== 'player' || !currentLine) return;
    soundEngine.playBgm(resolvedMoodId);
    const sfxKey = `${chapter.id}-${currentLine.id}`;
    if (currentLine.sfx && lastSfxKeyRef.current !== sfxKey) {
      lastSfxKeyRef.current = sfxKey;
      soundEngine.playSfx(currentLine.sfx);
    }
  }, [activeStory, started, mode, chapter.id, currentLine, resolvedMoodId]);

  // Typewriter progression
  useEffect(() => {
    if (!started || mode !== 'player') return undefined;
    if (typedChars >= fullText.length) return undefined;
    const timer = setTimeout(() => {
      setTypedChars((c) => Math.min(fullText.length, c + 2));
    }, 18);
    return () => clearTimeout(timer);
  }, [started, mode, typedChars, fullText]);

  // Auto-play progression
  useEffect(() => {
    if (!started || !autoPlay || mode !== 'player' || isTyping || isLastLine) return undefined;
    const timer = setTimeout(() => {
      setLineIdx((i) => i + 1);
      setTypedChars(0);
    }, 2400);
    return () => clearTimeout(timer);
  }, [started, autoPlay, mode, isTyping, isLastLine]);

  const advance = () => {
    if (!started) {
      soundEngine.ensureContext();
      setStarted(true);
      setTypedChars(0);
      return;
    }
    if (logOpen) return;

    if (isTyping) {
      setTypedChars(fullText.length);
      return;
    }
    if (!isLastLine) {
      soundEngine.playSfx('advance');
      setLineIdx((i) => i + 1);
      setTypedChars(0);
    }
  };

  const goBack = (e) => {
    if (e) e.stopPropagation();
    if (lineIdx > 0) {
      setLineIdx((i) => i - 1);
      setTypedChars(9999);
    }
  };

  // Keyboard shortcuts (Space / Enter / RightArrow to advance, LeftArrow to go back)
  useEffect(() => {
    if (activeStory !== 'blueprints' || mode !== 'player') return undefined;
    const onKey = (e) => {
      if (logOpen) {
        if (e.key === 'Escape') setLogOpen(false);
        return;
      }
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        advance();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (activeStory === 'xyz') {
    return (
      <PlainNovelReader
        onBackToLibrary={() => {
          soundEngine.stopAll();
          setStarted(false);
          setActiveStory('blueprints');
        }}
      />
    );
  }

  if (IS_AUTHOR_MODE && mode === 'studio') {
    return (
      <StoryStudio
        chapters={chapters}
        setChapters={setChapters}
        activeChapterIdx={chapterIdx}
        setActiveChapterIdx={setChapterIdx}
        onPlayFromLine={(cIdx, lIdx) => {
          setChapterIdx(cIdx);
          setLineIdx(lIdx);
          setTypedChars(0);
          setStarted(true);
          soundEngine.ensureContext();
          setMode('player');
        }}
        onResetStory={() => {
          setChapters(INITIAL_CHAPTERS);
          setChapterIdx(0);
          setLineIdx(0);
          localStorage.removeItem(STORAGE_KEY);
        }}
      />
    );
  }

  const speakerMeta = currentLine?.speaker ? CHARACTER_ROSTER[currentLine.speaker] : null;
  const visibleText = fullText.slice(0, typedChars);
  const hasStageChars = (currentLine?.stageChars || []).length > 0;

  return (
    <div
      onClick={advance}
      className="relative h-[100dvh] w-screen overflow-hidden select-none touch-manipulation bg-[#0b0d12] cursor-pointer"
    >
      {/* Background & Atmospheric Effects */}
      <SceneBackdrop bgId={currentLine?.bg} weather={currentLine?.weather} />

      {/* Animated Character Sprites */}
      {(currentLine?.stageChars || []).map((sc) => (
        <CharacterSprite
          key={`${sc.charId}-${sc.position}`}
          charId={sc.charId}
          expression={sc.expression}
          position={sc.position}
          stageCount={currentLine.stageChars.length}
          isSpeaking={!currentLine.speaker || currentLine.speaker === sc.charId}
        />
      ))}

      {/* Optional Interactive Phone Group Chat Overlay */}
      <PhoneOverlay overlay={currentLine?.phoneOverlay} />

      {/* Top Gacha VN HUD */}
      <header
        onClick={(e) => e.stopPropagation()}
        className="relative z-30 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3 bg-gradient-to-b from-black/75 to-transparent cursor-default"
      >
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.stopAll();
              setStarted(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-3 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-md hover:bg-black/75 hover:text-white transition cursor-pointer"
            title="Back to Story Library"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Stories</span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 rounded-full border border-white/15 bg-black/55 px-2.5 sm:px-3 py-1 sm:py-1.5 backdrop-blur-md">
            <BookOpen className="w-3.5 h-3.5 text-amber-300" />
            <select
              value={chapterIdx}
              onChange={(e) => {
                setChapterIdx(Number(e.target.value));
                setLineIdx(0);
                setTypedChars(0);
              }}
              aria-label="Select Chapter"
              className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
            >
              {chapters.map((ch, idx) => (
                <option key={ch.id} value={idx} className="bg-[#0d1117] text-white">
                  Ch {ch.number}: {ch.title}
                </option>
              ))}
            </select>
          </div>
          <span className="font-mono text-[10px] sm:text-[11px] text-slate-300/80">
            {lineIdx + 1}/{chapter.lines.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setAutoPlay((a) => !a)}
            className={`inline-flex items-center gap-1 rounded-full border px-2 sm:px-2.5 py-1.5 font-mono text-[11px] backdrop-blur-md cursor-pointer transition ${autoPlay
              ? 'border-amber-400/60 bg-amber-400/20 text-amber-200'
              : 'border-white/15 bg-black/50 text-slate-200 hover:bg-white/10'
              }`}
          >
            {autoPlay ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>Auto</span>
          </button>

          <button
            type="button"
            onClick={() => setLogOpen(true)}
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/50 px-2 sm:px-2.5 py-1.5 font-mono text-[11px] text-slate-200 hover:bg-white/10 backdrop-blur-md cursor-pointer"
          >
            <History className="w-3 h-3" />
            <span className="hidden sm:inline">Log</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const nextMuted = !muted;
              setMuted(nextMuted);
              soundEngine.setMuted(nextMuted);
            }}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex items-center justify-center rounded-full border border-white/15 bg-black/50 p-1.5 text-slate-200 hover:bg-white/10 backdrop-blur-md cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-sky-300" />}
          </button>

          {IS_AUTHOR_MODE && (
            <button
              type="button"
              onClick={() => {
                soundEngine.stopAll();
                setMode('studio');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/45 bg-sky-500/20 px-3 py-1.5 font-mono text-[11px] font-semibold text-sky-200 hover:bg-sky-500/30 backdrop-blur-md cursor-pointer"
            >
              <Edit3 className="w-3 h-3" />
              <span>Story Studio</span>
            </button>
          )}
        </div>
      </header>

      {/* Interactive Text Reader (centered when no character sprites, bottom VN overlay when staged) */}
      {started && !hasStageChars && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-4 sm:px-8 pt-14 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="pointer-events-auto w-full max-w-3xl rounded-2xl border border-white/10 bg-[#0c111b]/75 p-5 sm:p-9 backdrop-blur-md shadow-[0_24px_64px_rgba(0,0,0,0.55)]">
            {speakerMeta && (
              <div className="mb-3">
                <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold tracking-wider uppercase text-slate-200">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: speakerMeta.color }} />
                  {speakerMeta.name}
                </span>
                <div className="mt-2 h-px w-full bg-gradient-to-r from-white/25 via-white/10 to-transparent" />
              </div>
            )}

            <p className="whitespace-pre-line font-story text-[16px] sm:text-xl text-slate-100 leading-relaxed min-h-[5rem] max-h-[55dvh] overflow-y-auto">
              {visibleText}
              {isTyping && <span className="inline-block w-1.5 h-4 sm:h-5 ml-1 bg-amber-300/80 animate-pulse align-middle" />}
            </p>

            <div className="mt-5 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <button
                type="button"
                onClick={goBack}
                disabled={lineIdx === 0}
                className="inline-flex items-center gap-1 text-slate-300/80 hover:text-white disabled:opacity-25 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              {!isLastLine ? (
                <span className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] text-slate-300">
                  <span>{isTyping ? 'Tap to finish' : 'Tap / Space'}</span>
                  <ChevronRight className="w-3 h-3" />
                </span>
              ) : (
                <div onClick={(e) => e.stopPropagation()} className="flex flex-wrap items-center gap-2">
                  {chapterIdx < chapters.length - 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setChapterIdx(chapterIdx + 1);
                        setLineIdx(0);
                        setTypedChars(0);
                      }}
                      className="rounded-lg bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
                    >
                      Next: Chapter {chapters[chapterIdx + 1].number} →
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setLineIdx(0);
                      setTypedChars(0);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs text-white hover:bg-white/20 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Replay
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Cinematic Dialogue Overlay (when character sprites are on stage) */}
      {started && hasStageChars && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-[#04060b] via-[#060911]/88 to-transparent pt-20 sm:pt-28 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="pointer-events-auto mx-auto w-[calc(100%-2rem)] sm:w-[calc(100%-4rem)] max-w-4xl">
            {/* Speaker Name + Subtle Equalizer Bars + Hairline Divider */}
            {speakerMeta && (
              <div className="mb-2.5">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-sm sm:text-base font-bold tracking-wide text-white drop-shadow">
                    {speakerMeta.name}
                  </span>
                  <div className="flex items-end gap-[2px] h-3 opacity-80" aria-hidden="true">
                    {[4, 9, 6, 11, 7, 10, 5, 8, 4, 6].map((h, i) => (
                      <span
                        key={i}
                        className={`w-[2px] rounded-full bg-slate-200 transition-all ${
                          isTyping ? 'animate-pulse' : 'opacity-45'
                        }`}
                        style={{ height: `${isTyping ? h : Math.max(2, Math.floor(h * 0.45))}px` }}
                      />
                    ))}
                  </div>
                </div>
                <div className="h-px w-full bg-gradient-to-r from-white/40 via-white/20 to-transparent" />
              </div>
            )}

            {/* Open Dialogue / Narration Text */}
            <p className="font-sans text-[15px] sm:text-lg font-medium text-slate-100 leading-relaxed min-h-[3.6rem] sm:min-h-[4.2rem] max-h-[25dvh] sm:max-h-none overflow-y-auto drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
              {visibleText}
              {isTyping && <span className="inline-block w-1.5 h-4 sm:h-5 ml-1 bg-white/90 animate-pulse align-middle" />}
            </p>

            {/* Subtle Edge Controls */}
            <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <button
                type="button"
                onClick={goBack}
                disabled={lineIdx === 0}
                className="inline-flex items-center gap-1 text-slate-300/80 hover:text-white disabled:opacity-25 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              {!isLastLine ? (
                <span className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-slate-300">
                  <span>{isTyping ? 'Tap to finish' : 'Tap / Space'}</span>
                  <ChevronRight className="w-3 h-3" />
                </span>
              ) : (
                <div onClick={(e) => e.stopPropagation()} className="flex flex-wrap items-center gap-2">
                  {chapterIdx < chapters.length - 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setChapterIdx(chapterIdx + 1);
                        setLineIdx(0);
                        setTypedChars(0);
                      }}
                      className="rounded-lg bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
                    >
                      Next: Chapter {chapters[chapterIdx + 1].number} →
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setLineIdx(0);
                      setTypedChars(0);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs text-white hover:bg-white/20 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Replay
                  </button>
                  {IS_AUTHOR_MODE && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.stopAll();
                        setMode('studio');
                      }}
                      className="rounded-lg border border-sky-400/40 bg-sky-500/20 px-2.5 py-1 text-xs text-sky-200 hover:bg-sky-500/30 cursor-pointer"
                    >
                      Edit / Write Next
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Story Library Landing Overlay */}
      {!started && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-0 z-40 overflow-y-auto bg-[#070a10]/85 backdrop-blur-md p-4 sm:p-8 flex items-center justify-center cursor-default"
        >
          <div className="w-full max-w-3xl space-y-6 my-auto">
            <div className="text-center space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-amber-300/90">
                Story Library
              </p>
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
                Choose a Story to Read
              </h1>
              <p className="text-xs sm:text-sm text-slate-400">
                Pick between an interactive visual novel with music or a distraction-free text reader.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              {/* Card 1: Blueprints for Tomorrow */}
              <div className="flex flex-col justify-between rounded-2xl border border-amber-400/25 bg-[#0e131d]/95 p-5 sm:p-6 shadow-2xl">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-300/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-amber-200">
                      <Volume2 className="w-3 h-3" />
                      Visual Novel · Audio
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      CH {chapter.number}
                    </span>
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-white">
                      Blueprints for Tomorrow
                    </h2>
                    <p className="mt-1 font-story italic text-sm text-slate-300">
                      {chapter.title} — {chapter.subtitle}
                    </p>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Tap anywhere or press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">Space</kbd> to
                    advance scenes, with ambient music and character portraits.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    advance();
                  }}
                  className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300 transition cursor-pointer shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Begin Reading (With Music)</span>
                </button>
              </div>

              {/* Card 2: Cold Filter Coffee */}
              <div className="flex flex-col justify-between rounded-2xl border border-white/15 bg-[#0e131d]/95 p-5 sm:p-6 shadow-2xl">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/30 bg-sky-300/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-sky-200">
                      <BookOpen className="w-3 h-3" />
                      Plain Text Reader
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {XYZ_NOVEL.chapters.length} Chapters
                    </span>
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-white">
                      Cold Filter Coffee
                    </h2>
                    <p className="mt-1 font-story italic text-sm text-slate-300">
                      Quiet, uninterrupted long-form reading
                    </p>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Scrollable full-chapter reader with Paper, Dark, and Midnight themes, adjustable font size, and instant chapter switching.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    selectStory('xyz');
                  }}
                  className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-bold text-white hover:bg-white/20 transition cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Read {XYZ_NOVEL.chapters.length} Chapters</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dialogue Backlog Modal */}
      {logOpen && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setLogOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[80vh] flex flex-col rounded-2xl border border-white/15 bg-[#0e131d] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-3">
              <h2 className="font-bold text-white">Dialogue Log — Chapter {chapter.number}</h2>
              <button
                type="button"
                onClick={() => setLogOpen(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 pr-2">
              {chapter.lines.slice(0, lineIdx + 1).map((l, idx) => {
                const sp = l.speaker ? CHARACTER_ROSTER[l.speaker] : null;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      setLineIdx(idx);
                      setTypedChars(9999);
                      setLogOpen(false);
                    }}
                    className="w-full text-left rounded-xl border border-white/10 bg-white/[0.03] p-3 hover:border-sky-400/40 cursor-pointer"
                  >
                    <span
                      className="block font-mono text-[10px] font-semibold uppercase mb-1"
                      style={{ color: sp ? sp.color : '#94a3b8' }}
                    >
                      {sp ? sp.name : 'Narration'}
                    </span>
                    <p className="font-story text-sm text-slate-200">{l.text}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
