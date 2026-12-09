import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Feather,
  Heart,
  History,
  LogOut,
  MessageSquare,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  User,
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
import { AuthModal } from './components/AuthModal';
import { ChapterEngagement } from './components/ChapterEngagement';
import { XYZ_NOVEL } from './data/xyzStory';
import { supabase } from './lib/supabase';
import { fetchAllStatsSummary } from './lib/storyMetrics';

const STORAGE_KEY = 'verma_story_vn_v1';
const PROGRESS_KEY = 'inkwell_reading_progress_v1';
const THEME_KEY = 'inkwell_theme_v1';

const IS_AUTHOR_MODE =
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('studio') === '1';

function parseHashRoute(hashStr, bpChapters) {
  const raw = (hashStr || '').replace(/^#\/?/, '').trim();
  if (!raw) return { screen: 'library' };

  const parts = raw.split('/').filter(Boolean);
  if (parts[0] === 'cold-filter-coffee') {
    if (parts[1] === 'ch' && parts[2]) {
      const chNum = Number(parts[2]);
      const idx = XYZ_NOVEL.chapters.findIndex(
        (c) => Number(c.number) === chNum || c.id === parts[2]
      );
      return {
        screen: 'xyz-chapter',
        chapterIdx: idx >= 0 ? idx : 0,
      };
    }
    return { screen: 'xyz-cover' };
  }

  if (parts[0] === 'blueprints-for-tomorrow') {
    let idx = 0;
    if (parts[1] === 'ch' && parts[2]) {
      const chNum = Number(parts[2]);
      const found = bpChapters.findIndex(
        (c) => Number(c.number) === chNum || c.id === parts[2]
      );
      if (found >= 0) idx = found;
    }
    return { screen: 'blueprints', chapterIdx: idx };
  }

  return { screen: 'library' };
}

function loadSavedProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveProgress(entry) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ ...entry, updatedAt: Date.now() }));
  } catch {
    // ignore storage errors
  }
}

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

  const [themeKey, setThemeKey] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved === 'sepia' ? 'sepia' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [route, setRoute] = useState(() =>
    parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '', INITIAL_CHAPTERS)
  );
  const [savedProgress, setSavedProgress] = useState(() => loadSavedProgress());

  const [mode, setMode] = useState('player'); // 'player' | 'studio'
  const [chapterIdx, setChapterIdx] = useState(() => {
    if (route.screen === 'blueprints') return route.chapterIdx;
    const saved = loadSavedProgress();
    if (saved?.storyId === 'blueprints' && Number.isFinite(saved.chapterIdx)) {
      return Math.min(INITIAL_CHAPTERS.length - 1, Math.max(0, saved.chapterIdx));
    }
    return 0;
  });
  const [xyzChapterIdx, setXyzChapterIdx] = useState(() => {
    if (route.screen === 'xyz-chapter') return route.chapterIdx;
    const saved = loadSavedProgress();
    if (saved?.storyId === 'xyz' && Number.isFinite(saved.chapterIdx)) {
      return Math.min(XYZ_NOVEL.chapters.length - 1, Math.max(0, saved.chapterIdx));
    }
    return 0;
  });
  const [lineIdx, setLineIdx] = useState(() => {
    const saved = loadSavedProgress();
    if (saved?.storyId === 'blueprints' && Number.isFinite(saved.lineIdx)) {
      return Math.max(0, saved.lineIdx);
    }
    return 0;
  });

  const [typedChars, setTypedChars] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [muted, setMuted] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [bpEngageOpen, setBpEngageOpen] = useState(false);

  // Supabase Auth & Library stats
  const [user, setUser] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState('');
  const [statsSummary, setStatsSummary] = useState({});

  const activeStory =
    route.screen === 'xyz-cover' || route.screen === 'xyz-chapter' ? 'xyz' : 'blueprints';
  const started = route.screen === 'blueprints';

  const chapter = chapters[chapterIdx] || chapters[0];
  const safeLineIdx = Math.min(lineIdx, Math.max(0, chapter.lines.length - 1));
  const currentLine = chapter.lines[safeLineIdx] || chapter.lines[0];
  const fullText = currentLine?.text || '';
  const isTyping = typedChars < fullText.length;
  const isLastLine = safeLineIdx >= chapter.lines.length - 1;
  const resolvedMoodId = detectLineMood(currentLine);

  // Sync theme choice
  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, themeKey);
    } catch {
      // ignore
    }
  }, [themeKey]);

  const toggleTheme = useCallback(() => {
    setThemeKey((t) => (t === 'dark' ? 'sepia' : 'dark'));
  }, []);

  // Auth listener
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data?.session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Load library summary stats when on library screen
  useEffect(() => {
    if (route.screen !== 'library') return;
    let cancelled = false;
    fetchAllStatsSummary().then((summary) => {
      if (!cancelled) setStatsSummary(summary);
    });
    return () => {
      cancelled = true;
    };
  }, [route.screen]);

  // Listen to browser Back / Forward / mobile swipe-back (hashchange)
  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashRoute(window.location.hash, chapters);
      setRoute(next);
      if (next.screen !== 'blueprints') {
        soundEngine.stopAll();
        setAutoPlay(false);
        setLogOpen(false);
        setBpEngageOpen(false);
      } else {
        setChapterIdx(next.chapterIdx);
        soundEngine.ensureContext();
      }
      if (next.screen === 'xyz-chapter') {
        setXyzChapterIdx(next.chapterIdx);
      }
      if (next.screen === 'library') {
        setSavedProgress(loadSavedProgress());
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [chapters]);

  const navigateHash = useCallback((nextHash) => {
    const normalized = nextHash.startsWith('#') ? nextHash : `#${nextHash}`;
    if (window.location.hash !== normalized) {
      window.location.hash = normalized;
    } else {
      // Already at hash, ensure state reflects it
      setRoute(parseHashRoute(normalized, chapters));
    }
  }, [chapters]);

  const openLibrary = useCallback(() => {
    soundEngine.stopAll();
    setAutoPlay(false);
    setLogOpen(false);
    setBpEngageOpen(false);
    navigateHash('#/');
  }, [navigateHash]);

  const openXyzCover = useCallback(() => {
    soundEngine.stopAll();
    setAutoPlay(false);
    navigateHash('#/cold-filter-coffee');
  }, [navigateHash]);

  const openXyzChapter = useCallback(
    (idx) => {
      const target = XYZ_NOVEL.chapters[idx] || XYZ_NOVEL.chapters[0];
      setXyzChapterIdx(idx);
      const progress = {
        storyId: 'xyz',
        storyTitle: XYZ_NOVEL.title,
        chapterIdx: idx,
        chapterNumber: target.number,
        chapterTitle: target.title,
        hash: `#/cold-filter-coffee/ch/${Number(target.number)}`,
      };
      saveProgress(progress);
      setSavedProgress(progress);
      navigateHash(progress.hash);
    },
    [navigateHash]
  );

  const openBlueprintsChapter = useCallback(
    (idx, nextLineIdx = 0) => {
      const target = chapters[idx] || chapters[0];
      setChapterIdx(idx);
      setLineIdx(nextLineIdx);
      setTypedChars(nextLineIdx > 0 ? 9999 : 0);
      soundEngine.ensureContext();
      const progress = {
        storyId: 'blueprints',
        storyTitle: 'Blueprints for Tomorrow',
        chapterIdx: idx,
        lineIdx: nextLineIdx,
        chapterNumber: target.number,
        chapterTitle: target.title,
        hash: `#/blueprints-for-tomorrow/ch/${Number(target.number)}`,
      };
      saveProgress(progress);
      setSavedProgress(progress);
      navigateHash(progress.hash);
    },
    [chapters, navigateHash]
  );

  // Persist reading line progress for Blueprints
  useEffect(() => {
    if (route.screen !== 'blueprints' || mode !== 'player') return;
    const progress = {
      storyId: 'blueprints',
      storyTitle: 'Blueprints for Tomorrow',
      chapterIdx,
      lineIdx: safeLineIdx,
      chapterNumber: chapter.number,
      chapterTitle: chapter.title,
      hash: `#/blueprints-for-tomorrow/ch/${Number(chapter.number)}`,
    };
    saveProgress(progress);
  }, [route.screen, mode, chapterIdx, safeLineIdx, chapter.number, chapter.title]);

  // Persist user edits only in author studio mode
  useEffect(() => {
    if (!IS_AUTHOR_MODE) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(chapters));
    } catch {
      // ignore
    }
  }, [chapters]);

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
    if (!started || !autoPlay || mode !== 'player' || logOpen || bpEngageOpen || isTyping || isLastLine) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setLineIdx((i) => i + 1);
      setTypedChars(0);
    }, 2400);
    return () => clearTimeout(timer);
  }, [started, autoPlay, mode, logOpen, bpEngageOpen, isTyping, isLastLine]);

  const advance = () => {
    if (!started) {
      openBlueprintsChapter(chapterIdx, safeLineIdx);
      return;
    }
    if (logOpen || bpEngageOpen) return;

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
    if (safeLineIdx > 0) {
      setLineIdx((i) => i - 1);
      setTypedChars(9999);
    }
  };

  // Keyboard shortcuts (Space / Enter / RightArrow to advance, LeftArrow to go back)
  useEffect(() => {
    if (activeStory !== 'blueprints' || !started || mode !== 'player') return undefined;
    const onKey = (e) => {
      if (authModalOpen) return;
      if (logOpen || bpEngageOpen) {
        if (e.key === 'Escape') {
          setLogOpen(false);
          setBpEngageOpen(false);
        }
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

  const handleOpenAuth = useCallback((noticeText = '') => {
    setAuthNotice(noticeText);
    setAuthModalOpen(true);
  }, []);

  const handleSignOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const penName = user?.user_metadata?.pen_name || user?.email?.split('@')[0] || '';

  if (activeStory === 'xyz') {
    return (
      <>
        <PlainNovelReader
          view={route.screen === 'xyz-chapter' ? 'chapter' : 'cover'}
          chapterIdx={xyzChapterIdx}
          onNavigateCover={openXyzCover}
          onNavigateChapter={openXyzChapter}
          onBackToLibrary={openLibrary}
          user={user}
          onOpenAuth={handleOpenAuth}
          onSignOut={handleSignOut}
          themeKey={themeKey}
          onToggleTheme={toggleTheme}
        />
        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          themeKey={themeKey}
          notice={authNotice}
        />
      </>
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
          openBlueprintsChapter(cIdx, lIdx);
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

  const isSepia = themeKey === 'sepia';
  const libPage = isSepia ? 'bg-[#f6efe2] text-[#221a12]' : 'bg-[#0d0f14] text-[#e8e3d9]';
  const libCard = isSepia
    ? 'border-[#d7c8b1] bg-[#efe5d3]'
    : 'border-white/10 bg-[#13161f]/95';
  const libMuted = isSepia ? 'text-[#665543]' : 'text-slate-400';
  const libHeading = isSepia ? 'text-[#16100a]' : 'text-[#f8f5ee]';
  const libAccent = isSepia ? 'text-[#8c3a18]' : 'text-[#d4a359]';
  const libPill = isSepia
    ? 'border-[#cbbba2] bg-[#eadfcb] text-[#2b2015]'
    : 'border-white/15 bg-white/[0.04] text-slate-200';
  const libPrimaryBtn = isSepia
    ? 'bg-[#8c3a18] text-white hover:bg-[#702d11]'
    : 'bg-[#d4a359] text-[#0d0f14] hover:bg-[#e1b570]';

  const bpStats = statsSummary.blueprints || { views: 0, likes: 0, comments: 0 };
  const xyzStats = statsSummary.xyz || { views: 0, likes: 0, comments: 0 };

  return (
    <div
      onClick={advance}
      className="relative h-[100dvh] w-screen overflow-hidden select-none touch-manipulation bg-[#0d0f14] cursor-pointer"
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

      {/* Top VN HUD */}
      {started && (
        <header
          onClick={(e) => e.stopPropagation()}
          className="relative z-30 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3 bg-gradient-to-b from-black/75 to-transparent cursor-default"
        >
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={openLibrary}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-3 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-md hover:bg-black/75 hover:text-white transition cursor-pointer"
              title="Back to Inkwell Reveries"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Library</span>
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2 rounded-full border border-white/15 bg-black/55 px-2.5 sm:px-3 py-1 sm:py-1.5 backdrop-blur-md">
              <BookOpen className="w-3.5 h-3.5 text-[#d4a359]" />
              <select
                value={chapterIdx}
                onChange={(e) => openBlueprintsChapter(Number(e.target.value), 0)}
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
              {safeLineIdx + 1}/{chapter.lines.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setBpEngageOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-slate-200 hover:bg-white/10 backdrop-blur-md cursor-pointer"
              title="Likes & Reader Comments"
            >
              <MessageSquare className="w-3 h-3 text-[#d4a359]" />
              <span className="hidden sm:inline">Notes</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoPlay((a) => !a)}
              className={`inline-flex items-center gap-1 rounded-full border px-2 sm:px-2.5 py-1.5 font-mono text-[11px] backdrop-blur-md cursor-pointer transition ${
                autoPlay
                  ? 'border-[#d4a359]/60 bg-[#d4a359]/20 text-[#edd3a8]'
                  : 'border-white/15 bg-black/50 text-slate-200 hover:bg-white/10'
              }`}
            >
              {autoPlay ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span className="hidden sm:inline">Auto</span>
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
              {muted ? (
                <VolumeX className="w-4 h-4 text-rose-300" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#d4a359]" />
              )}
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
                <span>Studio</span>
              </button>
            )}
          </div>
        </header>
      )}

      {/* Interactive Text Reader (centered when no character sprites) */}
      {started && !hasStageChars && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-4 sm:px-8 pt-14 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="pointer-events-auto w-full max-w-3xl rounded-2xl border border-white/10 bg-[#0c111b]/78 p-5 sm:p-9 backdrop-blur-md shadow-[0_24px_64px_rgba(0,0,0,0.55)]">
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
              {isTyping && (
                <span className="inline-block w-1.5 h-4 sm:h-5 ml-1 bg-[#d4a359]/80 animate-pulse align-middle" />
              )}
            </p>

            <div className="mt-5 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <button
                type="button"
                onClick={goBack}
                disabled={safeLineIdx === 0}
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
                  <button
                    type="button"
                    onClick={() => setBpEngageOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#d4a359]/40 bg-[#d4a359]/15 px-2.5 py-1 text-xs text-[#edd3a8] hover:bg-[#d4a359]/25 cursor-pointer"
                  >
                    <Heart className="w-3 h-3" />
                    <span>Like & Comment</span>
                  </button>
                  {chapterIdx < chapters.length - 1 && (
                    <button
                      type="button"
                      onClick={() => openBlueprintsChapter(chapterIdx + 1, 0)}
                      className="rounded-lg bg-[#d4a359] px-3 py-1 text-xs font-bold text-[#0d0f14] hover:bg-[#e1b570] cursor-pointer"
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

            <p className="font-sans text-[15px] sm:text-lg font-medium text-slate-100 leading-relaxed min-h-[3.6rem] sm:min-h-[4.2rem] max-h-[25dvh] sm:max-h-none overflow-y-auto drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
              {visibleText}
              {isTyping && (
                <span className="inline-block w-1.5 h-4 sm:h-5 ml-1 bg-white/90 animate-pulse align-middle" />
              )}
            </p>

            <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <button
                type="button"
                onClick={goBack}
                disabled={safeLineIdx === 0}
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
                  <button
                    type="button"
                    onClick={() => setBpEngageOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#d4a359]/40 bg-[#d4a359]/15 px-2.5 py-1 text-xs text-[#edd3a8] hover:bg-[#d4a359]/25 cursor-pointer"
                  >
                    <Heart className="w-3 h-3" />
                    <span>Like & Comment</span>
                  </button>
                  {chapterIdx < chapters.length - 1 && (
                    <button
                      type="button"
                      onClick={() => openBlueprintsChapter(chapterIdx + 1, 0)}
                      className="rounded-lg bg-[#d4a359] px-3 py-1 text-xs font-bold text-[#0d0f14] hover:bg-[#e1b570] cursor-pointer"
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

      {/* INKWELL REVERIES — Classic Literary Library Home */}
      {!started && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute inset-0 z-40 overflow-y-auto transition-colors duration-200 cursor-default ${libPage}`}
        >
          {/* Editorial Masthead Bar */}
          <nav
            className={`sticky top-0 z-10 border-b backdrop-blur-md ${
              isSepia ? 'border-[#ddd0bc] bg-[#f6efe2]/92' : 'border-white/10 bg-[#0d0f14]/90'
            }`}
          >
            <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-5 py-3.5 sm:px-8">
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border ${
                    isSepia
                      ? 'border-[#8c3a18]/30 bg-[#8c3a18]/10 text-[#8c3a18]'
                      : 'border-[#d4a359]/35 bg-[#d4a359]/10 text-[#d4a359]'
                  }`}
                >
                  <Feather className="w-4 h-4" />
                </span>
                <div>
                  <span className={`block font-story text-lg font-bold tracking-tight leading-none ${libHeading}`}>
                    Inkwell Reveries
                  </span>
                  <span className={`font-mono text-[10px] uppercase tracking-[0.18em] ${libMuted}`}>
                    Literary Folio
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Toggle Paper or Dark mode"
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer ${libPill}`}
                >
                  {isSepia ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5 text-[#d4a359]" />}
                  <span className="hidden sm:inline">{isSepia ? 'Ink' : 'Paper'}</span>
                </button>

                {user ? (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    title={`Signed in as ${penName} (click to sign out)`}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer ${libPill}`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span className="max-w-[95px] truncate">{penName}</span>
                    <LogOut className="w-3 h-3 opacity-70" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenAuth()}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${libPrimaryBtn}`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Reader Pass</span>
                  </button>
                )}
              </div>
            </div>
          </nav>

          {/* Main Library Content */}
          <main className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
            <header className="max-w-2xl">
              <p className={`font-mono text-[11px] uppercase tracking-[0.22em] ${libAccent}`}>
                Selected Works · Serialized Fiction
              </p>
              <h1 className={`mt-2.5 font-story text-4xl font-bold tracking-tight sm:text-5xl ${libHeading}`}>
                Stories kept in ink &amp; quiet hours.
              </h1>
              <p className={`mt-3 font-story text-base sm:text-lg leading-relaxed ${libMuted}`}>
                Two original works told in different forms — an atmospheric visual novel with original score, and an unhurried serialized novel built for long evenings.
              </p>
            </header>

            {/* Saved Reading Bookmark Strip */}
            {savedProgress && (
              <div
                className={`mt-7 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${libCard}`}
              >
                <div className="flex items-center gap-2.5 text-xs sm:text-sm">
                  <BookOpen className={`w-4 h-4 shrink-0 ${libAccent}`} />
                  <span>
                    <span className={libMuted}>Continue reading: </span>
                    <strong className={libHeading}>{savedProgress.storyTitle}</strong>
                    <span className={libMuted}> · Chapter {savedProgress.chapterNumber}</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (savedProgress.storyId === 'xyz') {
                      openXyzChapter(savedProgress.chapterIdx || 0);
                    } else {
                      openBlueprintsChapter(savedProgress.chapterIdx || 0, savedProgress.lineIdx || 0);
                    }
                  }}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer ${libPrimaryBtn}`}
                >
                  Resume →
                </button>
              </div>
            )}

            <div className={`my-8 h-px w-full ${isSepia ? 'bg-[#d7c8b1]' : 'bg-white/10'}`} />

            {/* Curated Story Editions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Volume I: Blueprints for Tomorrow */}
              <article
                className={`flex flex-col justify-between rounded-2xl border border-l-[3px] p-6 sm:p-7 transition ${libCard} ${
                  isSepia ? 'border-l-[#8c3a18]' : 'border-l-[#d4a359]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-mono text-[10px] uppercase tracking-[0.2em] ${libAccent}`}>
                      Volume I · Audio Visual Novel
                    </span>
                    <span className={`font-mono text-[11px] ${libMuted}`}>
                      {chapters.length} {chapters.length === 1 ? 'Chapter' : 'Chapters'}
                    </span>
                  </div>

                  <h2 className={`mt-3 font-story text-2xl sm:text-3xl font-bold tracking-tight ${libHeading}`}>
                    Blueprints for Tomorrow
                  </h2>
                  <p className={`mt-1 font-story italic text-sm ${libMuted}`}>
                    {chapter.title} — {chapter.subtitle}
                  </p>

                  <p className={`mt-4 text-sm leading-relaxed ${libMuted}`}>
                    An illustrated, scored reading experience with character portraits, ambient weather, and dialogue logs. Tap or press Space to turn pages.
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-current/10">
                  <div className={`mb-4 flex items-center gap-4 font-mono text-[11px] ${libMuted}`}>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" />
                      {bpStats.views}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5" />
                      {bpStats.likes}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5" />
                      {bpStats.comments}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openBlueprintsChapter(chapterIdx, safeLineIdx)}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition cursor-pointer ${libPrimaryBtn}`}
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>
                      {safeLineIdx > 0 || chapterIdx > 0
                        ? `Resume Ch. ${chapter.number} (With Score)`
                        : 'Open Edition (With Score)'}
                    </span>
                  </button>
                </div>
              </article>

              {/* Volume II: Cold Filter Coffee */}
              <article
                className={`flex flex-col justify-between rounded-2xl border border-l-[3px] p-6 sm:p-7 transition ${libCard} ${
                  isSepia ? 'border-l-[#274c77]' : 'border-l-[#7aa2d4]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[10px] uppercase tracking-[0.2em] ${
                        isSepia ? 'text-[#274c77]' : 'text-[#8db3e2]'
                      }`}
                    >
                      Volume II · Serialized Novel
                    </span>
                    <span className={`font-mono text-[11px] ${libMuted}`}>
                      {XYZ_NOVEL.chapters.length} Chapters
                    </span>
                  </div>

                  <h2 className={`mt-3 font-story text-2xl sm:text-3xl font-bold tracking-tight ${libHeading}`}>
                    Cold Filter Coffee
                  </h2>
                  <p className={`mt-1 font-story italic text-sm ${libMuted}`}>
                    {XYZ_NOVEL.language} · {XYZ_NOVEL.status}
                  </p>

                  <p className={`mt-4 text-sm leading-relaxed ${libMuted}`}>{XYZ_NOVEL.synopsis}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-current/10">
                  <div className={`mb-4 flex items-center gap-4 font-mono text-[11px] ${libMuted}`}>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" />
                      {xyzStats.views}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5" />
                      {xyzStats.likes}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5" />
                      {xyzStats.comments}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={openXyzCover}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-sm font-bold transition cursor-pointer ${libPill} hover:opacity-85`}
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Open Table of Contents ({XYZ_NOVEL.chapters.length} Chapters)</span>
                  </button>
                </div>
              </article>
            </div>

            <footer className={`mt-12 border-t pt-6 text-center font-mono text-[11px] ${libMuted} ${isSepia ? 'border-[#d7c8b1]' : 'border-white/10'}`}>
              Inkwell Reveries · Original Stories · Sign in with your Reader Pass to leave chapter likes &amp; margin notes.
            </footer>
          </main>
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
              {chapter.lines.slice(0, safeLineIdx + 1).map((l, idx) => {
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
                    className="w-full text-left rounded-xl border border-white/10 bg-white/[0.03] p-3 hover:border-[#d4a359]/40 cursor-pointer"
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

      {/* Blueprints Chapter Likes & Comments Modal */}
      {bpEngageOpen && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setBpEngageOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0d0f14] p-5 sm:p-6 shadow-2xl cursor-default"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#d4a359]">
                  Blueprints for Tomorrow
                </span>
                <h2 className="font-story text-xl font-bold text-white">
                  Chapter {chapter.number}: {chapter.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setBpEngageOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ChapterEngagement
              key={`bp-${chapter.id}`}
              storyId="blueprints"
              chapterId={chapter.id}
              chapterLabel={`Chapter ${chapter.number}`}
              user={user}
              onRequireAuth={(msg) => handleOpenAuth(msg)}
              themeKey="dark"
              compact
            />
          </div>
        </div>
      )}

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        themeKey={started ? 'dark' : themeKey}
        notice={authNotice}
      />
    </div>
  );
}
