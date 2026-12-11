import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Heart,
  Highlighter,
  History,
  Link2,
  Maximize,
  MessageSquare,
  Minimize,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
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
import { AccountModal } from './components/AccountModal';
import { AdminPanel } from './components/AdminPanel';
import { AuthorModal } from './components/AuthorModal';
import { ChapterEngagement } from './components/ChapterEngagement';
import { supabase } from './lib/supabase';
import {
  fetchAdminChapterForEdit,
  fetchAdminCmsCatalog,
  fetchChapterFull,
  fetchPublishedStoriesWithIndex,
} from './lib/storyCms';
import {
  fetchAllStatsSummary,
  fetchChapterHighlights,
  fetchReaderBookmark,
  isAdminUser,
  saveReaderBookmark,
  toggleParagraphHighlight,
} from './lib/storyMetrics';
import { copyChapterUrl } from './lib/share';
import { pluralize, toRoman } from './lib/roman';
import { BrandMark } from './components/BrandMark';
import { ChapterSelect } from './components/ChapterSelect';
import coldFilterCover from './assets/cold-filter-coffee-cover.png';
import blueprintsCover from './assets/blueprints-for-tomorrow-cover.jpg';

const STORAGE_KEY = 'verma_story_vn_v1';
const PROGRESS_KEY = 'inkwell_reading_progress_v1';
const THEME_KEY = 'ir-theme';

const ROTATING_QUOTES = [
  {
    text: '“Agar woh iske ghar jaati hai, toh woh sirf palegi nahi. Jeena seekhegi.”',
    story: 'Cold Filter Coffee',
    chapterLabel: 'Chapter XXVIII · The Trust Office',
    storyId: 'xyz',
    chapterIdx: 27,
  },
  {
    text: '“Sameeksha knew it was going to rain before she even opened her eyes.”',
    story: 'Blueprints for Tomorrow',
    chapterLabel: 'Chapter I · Monsoon Dawn, Burnt Toast & Cardamom Tea',
    storyId: 'blueprints',
    chapterIdx: 0,
  },
  {
    text: '“Kya farak padta hai ab, Swetha? Usko job mil gayi. Woh khush hai. Baat khatam.”',
    story: 'Cold Filter Coffee',
    chapterLabel: 'Chapter I · The Third Step',
    storyId: 'xyz',
    chapterIdx: 0,
  },
  {
    text: '“You scrape the carbon off, add a little bit more butter, and suddenly it’s rustic.”',
    story: 'Blueprints for Tomorrow',
    chapterLabel: 'Chapter I · Monsoon Dawn, Burnt Toast & Cardamom Tea',
    storyId: 'blueprints',
    chapterIdx: 0,
  },
  {
    text: '“Bas apna khayal rakhna, beta. Waqt jab palatta hai na, toh pehle se bata ke nahi aata.”',
    story: 'Cold Filter Coffee',
    chapterLabel: 'Chapter XV · Six Clay Pots',
    storyId: 'xyz',
    chapterIdx: 14,
  },
  {
    text: '“Thoda waqt lagega. Thodi padhai, thode papers. Par main tumhe apne ghar le jaunga. Pakka.”',
    story: 'Cold Filter Coffee',
    chapterLabel: 'Chapter XXVIII · The Trust Office',
    storyId: 'xyz',
    chapterIdx: 27,
  },
];

const IS_AUTHOR_MODE =
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('studio') === '1';

function parseHashRoute(hashStr, bpChapters) {
  const raw = (hashStr || '').replace(/^#\/?/, '').trim();
  if (!raw) return { screen: 'library' };

  const parts = raw.split('/').filter(Boolean);
  if (parts[0] === 'admin') {
    return { screen: 'admin' };
  }
  if (parts[0] === 'cold-filter-coffee') {
    if (parts[1] === 'ch' && parts[2]) {
      return {
        screen: 'story-chapter',
        storySlug: 'cold-filter-coffee',
        chapterRef: parts[2],
      };
    }
    return { screen: 'story-cover', storySlug: 'cold-filter-coffee' };
  }

  if (parts[0] === 'story' && parts[1]) {
    if (parts[2] === 'ch' && parts[3]) {
      return {
        screen: 'story-chapter',
        storySlug: parts[1],
        chapterRef: parts[3],
      };
    }
    return { screen: 'story-cover', storySlug: parts[1] };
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

function getStoryPathPrefix(story) {
  if (!story || story.id === 'xyz' || story.slug === 'cold-filter-coffee') {
    return 'cold-filter-coffee';
  }
  return `story/${story.slug}`;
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

function getWordCount(ch) {
  if (!ch) return { words: 0, mins: 1 };
  if (Number.isFinite(ch.wordCount) && ch.wordCount > 0) {
    return {
      words: Number(ch.wordCount),
      mins: Math.max(1, Number(ch.readMins || Math.ceil(ch.wordCount / 200))),
    };
  }
  const words = (ch.paragraphs || [])
    .filter((p) => p.text)
    .map((p) => `${p.text} ${p.thoughtTail || ''}`.trim().split(/\s+/).length)
    .reduce((a, b) => a + b, 0);
  return { words, mins: Math.max(1, Math.ceil(words / 200)) };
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
      return saved === 'night' ? 'night' : 'paper';
    } catch {
      return 'paper';
    }
  });

  const [route, setRoute] = useState(() =>
    parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '', INITIAL_CHAPTERS)
  );

  const [mode, setMode] = useState('player'); // 'player' | 'studio'
  const [chapterIdx, setChapterIdx] = useState(() => {
    if (route.screen === 'blueprints') return route.chapterIdx;
    const saved = loadSavedProgress();
    if (saved?.storyId === 'blueprints' && Number.isFinite(saved.chapterIdx)) {
      return Math.min(INITIAL_CHAPTERS.length - 1, Math.max(0, saved.chapterIdx));
    }
    return 0;
  });
  const [cmsStories, setCmsStories] = useState([]);
  const [adminCmsStories, setAdminCmsStories] = useState([]);
  const [cmsReady, setCmsReady] = useState(false);
  const [cmsRefreshNonce, setCmsRefreshNonce] = useState(0);
  const [loadedChapterMap, setLoadedChapterMap] = useState({});
  const [adminCmsTarget, setAdminCmsTarget] = useState(null);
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
  const [bpHighlights, setBpHighlights] = useState(() => new Set());
  const [bpBookmark, setBpBookmark] = useState(null);

  // Supabase Auth & Library stats
  const [user, setUser] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState('login');
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [authorModalOpen, setAuthorModalOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState('');
  const [xyzScrollRequest, setXyzScrollRequest] = useState(null);
  const [bpCopiedLink, setBpCopiedLink] = useState(false);
  const [statsSummary, setStatsSummary] = useState({});
  const [guidelinesOpen, setGuidelinesOpen] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState('idle'); // 'idle' | 'submitting' | 'done' | 'error'
  const [newsletterMsg, setNewsletterMsg] = useState('');
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [quoteFading, setQuoteFading] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [chapterCardDismissedId, setChapterCardDismissedId] = useState('');
  const playerShellRef = useRef(null);

  const penName = user?.user_metadata?.pen_name || user?.email?.split('@')[0] || '';
  const isAdmin = isAdminUser(user);

  const activeStory =
    route.screen === 'story-cover' || route.screen === 'story-chapter' ? 'cms' : 'blueprints';
  const started = route.screen === 'blueprints';

  const activeCmsStory = useMemo(() => {
    if (cmsStories.length === 0) return null;
    if (route.storySlug) {
      const bySlug = cmsStories.find(
        (s) => s.slug === route.storySlug || s.id === route.storySlug
      );
      if (bySlug) return bySlug;
    }
    return cmsStories.find((s) => s.id === 'xyz') || cmsStories[0];
  }, [cmsStories, route.storySlug]);

  const adminMatchStory = useMemo(() => {
    if (!isAdmin || adminCmsStories.length === 0) return null;
    if (route.storySlug) {
      const bySlug = adminCmsStories.find(
        (s) => s.slug === route.storySlug || s.id === route.storySlug
      );
      if (bySlug) return bySlug;
    }
    return adminCmsStories.find((s) => s.id === 'xyz') || adminCmsStories[0];
  }, [isAdmin, adminCmsStories, route.storySlug]);

  const viewingDraftChapter = useMemo(() => {
    if (!isAdmin || route.screen !== 'story-chapter' || !route.chapterRef || !adminMatchStory) {
      return false;
    }
    const chNum = Number(route.chapterRef);
    const found = (adminMatchStory.chapters || []).find(
      (c) => Number(c.chapterNumber || c.number) === chNum || c.id === route.chapterRef
    );
    return Boolean(found && found.status && found.status !== 'published');
  }, [isAdmin, route.screen, route.chapterRef, adminMatchStory]);

  const readerCmsStory = viewingDraftChapter ? adminMatchStory : activeCmsStory;

  const activeCmsChapterIdx = useMemo(() => {
    const list = readerCmsStory?.chapters || [];
    if (list.length === 0) return 0;
    if (route.screen === 'story-chapter' && route.chapterRef) {
      const chNum = Number(route.chapterRef);
      const idx = list.findIndex(
        (c) => Number(c.chapterNumber || c.number) === chNum || c.id === route.chapterRef
      );
      if (idx >= 0) return idx;
    }
    const saved = loadSavedProgress();
    if (saved?.storyId === readerCmsStory?.id && Number.isFinite(saved.chapterIdx)) {
      return Math.min(list.length - 1, Math.max(0, saved.chapterIdx));
    }
    return 0;
  }, [readerCmsStory, route.screen, route.chapterRef]);

  const targetCmsChapterMeta = useMemo(() => {
    if (route.screen !== 'story-chapter' || !readerCmsStory) return null;
    return readerCmsStory.chapters[activeCmsChapterIdx] || readerCmsStory.chapters[0] || null;
  }, [route.screen, readerCmsStory, activeCmsChapterIdx]);

  const activeCmsChapterFull = targetCmsChapterMeta
    ? loadedChapterMap[targetCmsChapterMeta.id] || null
    : null;
  const cmsChapterLoading = Boolean(targetCmsChapterMeta && !activeCmsChapterFull);

  const chapter = chapters[chapterIdx] || chapters[0];
  const safeLineIdx = Math.min(lineIdx, Math.max(0, chapter.lines.length - 1));
  const currentLine = chapter.lines[safeLineIdx] || chapter.lines[0];
  const fullText = currentLine?.text || '';
  const isTyping = typedChars < fullText.length;
  const isLastLine = safeLineIdx >= chapter.lines.length - 1;
  const resolvedMoodId = detectLineMood(currentLine);

  // Load published stories catalog from Supabase (with offline fallback)
  useEffect(() => {
    let cancelled = false;
    fetchPublishedStoriesWithIndex().then((list) => {
      if (cancelled) return;
      setCmsStories(list);
      setCmsReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [cmsRefreshNonce]);

  // Load admin catalog (including private drafts) only for authenticated admin
  useEffect(() => {
    if (!isAdmin) return undefined;
    let cancelled = false;
    fetchAdminCmsCatalog()
      .then((list) => {
        if (!cancelled) setAdminCmsStories(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAdmin, cmsRefreshNonce]);

  // Fetch active CMS chapter body on demand and cache in memory
  useEffect(() => {
    if (route.screen !== 'story-chapter' || !readerCmsStory || !targetCmsChapterMeta) {
      return undefined;
    }
    if (loadedChapterMap[targetCmsChapterMeta.id]) {
      return undefined;
    }
    let cancelled = false;
    const loader =
      isAdmin && targetCmsChapterMeta.status && targetCmsChapterMeta.status !== 'published'
        ? fetchAdminChapterForEdit(targetCmsChapterMeta.id)
        : fetchChapterFull(readerCmsStory.id, targetCmsChapterMeta.id);

    loader
      .then((full) => {
        if (cancelled || !full) return;
        setLoadedChapterMap((prev) => ({ ...prev, [full.id]: full }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [route.screen, readerCmsStory, targetCmsChapterMeta, loadedChapterMap, isAdmin]);

  const refreshCmsCatalog = useCallback(() => {
    setLoadedChapterMap({});
    setCmsRefreshNonce((n) => n + 1);
  }, []);

  // Sync theme attribute on <html> & localStorage
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeKey);
    try {
      localStorage.setItem(THEME_KEY, themeKey);
    } catch {
      // ignore
    }
  }, [themeKey]);

  const toggleTheme = useCallback(() => {
    setThemeKey((t) => (t === 'paper' ? 'night' : 'paper'));
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active && screen.orientation?.unlock) {
        try {
          screen.orientation.unlock();
        } catch {
          // ignore
        }
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        const el = playerShellRef.current || document.documentElement;
        if (el.requestFullscreen) await el.requestFullscreen();
        if (screen.orientation?.lock) {
          try {
            await screen.orientation.lock('landscape');
          } catch {
            // iOS Safari and some browsers do not support orientation lock.
          }
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore fullscreen errors
    }
  }, []);

  // Chapter title card on chapter entry
  useEffect(() => {
    if (route.screen !== 'blueprints') return undefined;
    const t = window.setTimeout(() => setChapterCardDismissedId(chapter.id), 2200);
    return () => window.clearTimeout(t);
  }, [route.screen, chapter.id]);

  const chapterCard =
    route.screen === 'blueprints' && chapterCardDismissedId !== chapter.id
      ? { number: chapter.number, title: chapter.title, subtitle: chapter.subtitle }
      : null;

  // Dynamic document title for tabs, browser history & sharing
  useEffect(() => {
    if (route.screen === 'admin') {
      document.title = 'Admin Panel — Inkwell Reveries';
    } else if (route.screen === 'story-cover' && activeCmsStory) {
      document.title = `${activeCmsStory.title} — Inkwell Reveries`;
    } else if (route.screen === 'story-chapter' && readerCmsStory && targetCmsChapterMeta) {
      const num = Number(targetCmsChapterMeta.chapterNumber || targetCmsChapterMeta.number);
      const unit = readerCmsStory.kind === 'poetry' ? 'Poem' : 'Ch.';
      document.title = `${unit} ${toRoman(num)} · ${targetCmsChapterMeta.title} — ${readerCmsStory.title}`;
    } else if (route.screen === 'blueprints') {
      document.title = `Ch. ${toRoman(chapter.number)} · ${chapter.title} — Blueprints for Tomorrow`;
    } else {
      document.title = 'Inkwell Reveries — Serialised Fiction by Winter';
    }
  }, [
    route.screen,
    activeCmsStory,
    readerCmsStory,
    targetCmsChapterMeta,
    chapter.number,
    chapter.title,
  ]);

  // Auth listener
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data?.session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (event === 'PASSWORD_RECOVERY') {
        setAuthInitialTab('set-password');
        setAuthNotice('Choose a new password for your Reader Pass.');
        setAuthModalOpen(true);
        if (window.location.hash.includes('access_token=')) {
          window.history.replaceState(null, '', '#/');
        }
      }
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

  // Auto-rotate quote band every 12 seconds when on library screen
  useEffect(() => {
    if (route.screen !== 'library') return undefined;
    let fadeTimer = null;
    const interval = setInterval(() => {
      setQuoteFading(true);
      fadeTimer = setTimeout(() => {
        setQuoteIdx((i) => (i + 1) % ROTATING_QUOTES.length);
        setQuoteFading(false);
      }, 380);
    }, 12000);
    return () => {
      clearInterval(interval);
      if (fadeTimer) clearTimeout(fadeTimer);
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
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [chapters]);

  const navigateHash = useCallback(
    (nextHash) => {
      const normalized = nextHash.startsWith('#') ? nextHash : `#${nextHash}`;
      if (window.location.hash !== normalized) {
        window.location.hash = normalized;
      } else {
        setRoute(parseHashRoute(normalized, chapters));
      }
    },
    [chapters]
  );

  const openLibrary = useCallback(() => {
    soundEngine.stopAll();
    setAutoPlay(false);
    setLogOpen(false);
    setBpEngageOpen(false);
    navigateHash('#/');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [navigateHash]);

  const openAdminPanel = useCallback(
    (cmsTarget = null) => {
      soundEngine.stopAll();
      setAutoPlay(false);
      setLogOpen(false);
      setBpEngageOpen(false);
      setAdminCmsTarget(cmsTarget);
      navigateHash('#/admin');
      window.scrollTo({ top: 0, behavior: 'instant' });
    },
    [navigateHash]
  );

  const openStoryCover = useCallback(
    (storyObj) => {
      soundEngine.stopAll();
      setAutoPlay(false);
      const prefix = getStoryPathPrefix(storyObj);
      navigateHash(`#/${prefix}`);
      window.scrollTo({ top: 0, behavior: 'instant' });
    },
    [navigateHash]
  );

  const openStoryChapter = useCallback(
    (storyObj, idx = 0, { preserveScroll = false } = {}) => {
      const list = storyObj?.chapters || [];
      const target = list[idx] || list[0];
      if (!storyObj || !target) return;
      const chNum = Number(target.chapterNumber || target.number);
      const prefix = getStoryPathPrefix(storyObj);
      const progress = {
        storyId: storyObj.id,
        storyTitle: storyObj.title,
        chapterIdx: idx,
        chapterNumber: target.number,
        chapterTitle: target.title,
        hash: `#/${prefix}/ch/${chNum}`,
      };
      saveProgress(progress);
      if (!preserveScroll) {
        try {
          localStorage.removeItem(`inkwell_scroll_${storyObj.id}_${target.id}`);
        } catch {
          // ignore
        }
        setXyzScrollRequest(null);
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }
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
      if (!nextLineIdx) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }
      navigateHash(progress.hash);
    },
    [chapters, navigateHash]
  );

  // Load & sync cloud highlights/bookmarks for Blueprints when signed in
  useEffect(() => {
    if (!user?.id || route.screen !== 'blueprints') return undefined;
    let cancelled = false;
    Promise.all([
      fetchChapterHighlights('blueprints', chapter.id, user.id),
      fetchReaderBookmark('blueprints', user.id),
    ]).then(([hlRows, bm]) => {
      if (cancelled) return;
      setBpHighlights(new Set(hlRows.map((r) => r.paragraph_idx)));
      setBpBookmark(bm);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id, route.screen, chapter.id]);

  // Persist reading line progress for Blueprints (local + debounced cloud)
  useEffect(() => {
    if (route.screen !== 'blueprints' || mode !== 'player') return undefined;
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

    if (!user?.id) return undefined;
    const timer = setTimeout(() => {
      saveReaderBookmark('blueprints', chapter.id, safeLineIdx, user.id).catch(() => {});
      setBpBookmark({ chapter_id: chapter.id, paragraph_idx: safeLineIdx });
    }, 1200);
    return () => clearTimeout(timer);
  }, [route.screen, mode, chapterIdx, safeLineIdx, chapter.id, chapter.number, chapter.title, user?.id]);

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
    if (chapter.id === 'ch1') {
      soundEngine.stopAll();
    } else {
      soundEngine.playBgm(resolvedMoodId);
    }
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
    if (
      !started ||
      !autoPlay ||
      mode !== 'player' ||
      logOpen ||
      bpEngageOpen ||
      isTyping ||
      isLastLine
    ) {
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

  // Keyboard shortcuts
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

  const handleOpenAuth = useCallback((noticeText = '', tab = 'login') => {
    setAuthInitialTab(tab);
    setAuthNotice(noticeText);
    setAuthModalOpen(true);
  }, []);

  const handleJumpToPassage = useCallback(
    (storyId, chapterId, paragraphIdx = 0, options = {}) => {
      if (storyId === 'blueprints') {
        const idx = chapters.findIndex((c) => c.id === chapterId);
        const targetIdx = idx >= 0 ? idx : 0;
        openBlueprintsChapter(targetIdx, Number(paragraphIdx || 0));
        if (options.openNotes) {
          setBpEngageOpen(true);
        }
        return;
      }

      const adminTarget = isAdmin
        ? adminCmsStories.find((s) => s.id === storyId)
        : null;
      const targetStory =
        adminTarget ||
        cmsStories.find((s) => s.id === storyId) ||
        cmsStories.find((s) => s.id === 'xyz') ||
        cmsStories[0];
      if (!targetStory) return;
      const list = targetStory.chapters || [];
      const idx = list.findIndex((c) => c.id === chapterId);
      const targetIdx = idx >= 0 ? idx : 0;
      const targetCh = list[targetIdx];
      if (!targetCh) {
        openStoryCover(targetStory);
        return;
      }
      setXyzScrollRequest({
        chapterId: targetCh.id,
        paragraphIdx: Number(paragraphIdx || 0),
        targetId: options.openNotes ? 'chapter-engagement' : null,
        nonce: Date.now(),
      });
      openStoryChapter(targetStory, targetIdx, { preserveScroll: true });
    },
    [chapters, isAdmin, adminCmsStories, cmsStories, openStoryCover, openStoryChapter, openBlueprintsChapter]
  );

  const handleCopyBpLink = useCallback(async () => {
    await copyChapterUrl('blueprints-for-tomorrow', chapter.number);
    setBpCopiedLink(true);
    setTimeout(() => setBpCopiedLink(false), 2000);
  }, [chapter.number]);

  const handleSignOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const handleSubscribeNewsletter = async (e) => {
    e.preventDefault();
    const clean = newsletterEmail.trim().toLowerCase();
    if (!clean) return;
    setNewsletterStatus('submitting');
    setNewsletterMsg('');
    try {
      const { error } = await supabase
        .from('newsletter_subscribers')
        .insert({ email: clean });
      if (error && error.code !== '23505') {
        throw error;
      }
      setNewsletterStatus('done');
      setNewsletterEmail('');
      setNewsletterMsg('Thank you — check your inbox on Thursday.');
    } catch {
      setNewsletterStatus('error');
      setNewsletterMsg('Could not subscribe right now. Please try again.');
    }
  };

  const handleToggleBpHighlight = async () => {
    if (!user) {
      handleOpenAuth('Sign in with your Reader Pass to highlight lines.');
      return;
    }
    const isHl = bpHighlights.has(safeLineIdx);
    setBpHighlights((prev) => {
      const next = new Set(prev);
      if (isHl) next.delete(safeLineIdx);
      else next.add(safeLineIdx);
      return next;
    });
    try {
      await toggleParagraphHighlight('blueprints', chapter.id, safeLineIdx, fullText, user.id, isHl);
    } catch {
      setBpHighlights((prev) => {
        const next = new Set(prev);
        if (isHl) next.add(safeLineIdx);
        else next.delete(safeLineIdx);
        return next;
      });
    }
  };

  const handleSaveBpBookmark = async () => {
    if (!user) {
      handleOpenAuth('Sign in with your Reader Pass to save your reading line.');
      return;
    }
    setBpBookmark({ chapter_id: chapter.id, paragraph_idx: safeLineIdx });
    try {
      await saveReaderBookmark('blueprints', chapter.id, safeLineIdx, user.id);
    } catch {
      // ignore
    }
  };

  if (route.screen === 'admin') {
    return (
      <>
        <AdminPanel
          key={adminCmsTarget ? `${adminCmsTarget.storyId}-${adminCmsTarget.chapterId}` : 'admin'}
          user={user}
          stories={cmsStories}
          adminStories={isAdmin ? adminCmsStories : []}
          initialCmsTarget={adminCmsTarget}
          onCatalogChanged={refreshCmsCatalog}
          onBackToLibrary={openLibrary}
          onOpenChapter={handleJumpToPassage}
          onOpenAuth={handleOpenAuth}
          onOpenAccount={() => setAccountModalOpen(true)}
          themeKey={themeKey}
          onToggleTheme={toggleTheme}
        />
        <AuthModal
          key={`${authModalOpen ? '1' : '0'}-${authInitialTab}`}
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          notice={authNotice}
          initialTab={authInitialTab}
        />
        <AccountModal
          key={user?.id || 'guest'}
          open={accountModalOpen}
          onClose={() => setAccountModalOpen(false)}
          user={user}
          stories={cmsStories}
          onSignOut={handleSignOut}
          onJumpToPassage={handleJumpToPassage}
          onOpenAdminPanel={() => openAdminPanel(null)}
        />
      </>
    );
  }

  if (activeStory === 'cms') {
    if (!cmsReady && !readerCmsStory) {
      return (
        <div className="ir-page flex items-center justify-center min-h-[100dvh]">
          <p style={{ color: 'var(--ink-muted)', fontStyle: 'italic' }}>Opening edition…</p>
        </div>
      );
    }

    const fallbackNoticeStory = readerCmsStory || {
      id: 'xyz',
      slug: 'cold-filter-coffee',
      title: 'Cold Filter Coffee',
      author: 'Winter',
      kind: 'novel',
      status: 'Ongoing',
      language: 'English · Hinglish Dialogue',
      tags: [],
      synopsis: '',
      chapters: [],
    };

    return (
      <>
        <PlainNovelReader
          story={fallbackNoticeStory}
          view={route.screen === 'story-chapter' ? 'chapter' : 'cover'}
          chapterIdx={activeCmsChapterIdx}
          activeChapter={activeCmsChapterFull}
          chapterLoading={cmsChapterLoading}
          onNavigateCover={() => openStoryCover(fallbackNoticeStory)}
          onNavigateChapter={(idx) => openStoryChapter(fallbackNoticeStory, idx)}
          onBackToLibrary={openLibrary}
          user={user}
          onOpenAuth={handleOpenAuth}
          onOpenAccount={() => setAccountModalOpen(true)}
          onOpenAuthor={() => setAuthorModalOpen(true)}
          onEditInStudio={(sId, cId) => openAdminPanel({ storyId: sId, chapterId: cId })}
          onBackToAdmin={
            isAdmin
              ? () => openAdminPanel({ storyId: fallbackNoticeStory.id, chapterId: targetCmsChapterMeta?.id })
              : undefined
          }
          themeKey={themeKey}
          onToggleTheme={toggleTheme}
          scrollRequest={xyzScrollRequest}
        />
        <AuthModal
          key={`${authModalOpen ? '1' : '0'}-${authInitialTab}`}
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          notice={authNotice}
          initialTab={authInitialTab}
        />
        <AccountModal
          key={user?.id || 'guest'}
          open={accountModalOpen}
          onClose={() => setAccountModalOpen(false)}
          user={user}
          stories={cmsStories}
          onSignOut={handleSignOut}
          onJumpToPassage={handleJumpToPassage}
          onOpenAdminPanel={() => openAdminPanel(null)}
        />
        <AuthorModal open={authorModalOpen} onClose={() => setAuthorModalOpen(false)} />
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

  const bpStats = statsSummary.blueprints || { views: 0, likes: 0, comments: 0 };
  const featuredStory = cmsStories.find((s) => s.id === 'xyz') ||
    cmsStories[0] || {
      id: 'xyz',
      slug: 'cold-filter-coffee',
      title: 'Cold Filter Coffee',
      author: 'Winter',
      kind: 'novel',
      status: 'Ongoing',
      tags: ['Campus Drama', 'Slice of Life', 'Emotional'],
      synopsis:
        'On farewell night at Sri Venkateswara Institute of Technology, three hundred seniors celebrate their offer letters inside the auditorium. Outside on the concrete steps, Dev sits alone with a cold cup of coffee—and the quiet weight of a sacrifice nobody knows about.',
      chapters: [],
    };
  const featuredChapters = featuredStory.chapters || [];
  const featuredStats = statsSummary[featuredStory.id] || { views: 0, likes: 0, comments: 0 };
  const latestFeaturedIdx = Math.max(0, featuredChapters.length - 1);
  const latestFeatured = featuredChapters[latestFeaturedIdx] || {
    number: '30',
    title: 'Two Suitcases',
    publishedAt: '10 Dec 2026',
    wordCount: 870,
    readMins: 5,
  };
  const latestFeaturedMeta = getWordCount(latestFeatured);
  const recentThreeFeatured = [...featuredChapters]
    .slice(-3)
    .reverse()
    .map((ch, i) => ({ ch, idx: latestFeaturedIdx - i, meta: getWordCount(ch) }));
  const totalWorksCount = Math.max(2, cmsStories.length + 1);
  const savedFeaturedProgress = loadSavedProgress();
  const continueFeaturedIdx =
    savedFeaturedProgress?.storyId === featuredStory.id &&
    Number.isFinite(savedFeaturedProgress.chapterIdx) &&
    featuredChapters.length > 0
      ? Math.min(featuredChapters.length - 1, Math.max(0, savedFeaturedProgress.chapterIdx))
      : 0;

  // LIBRARY / LANDING PAGE (Inkwell Reveries Editorial Design)
  if (!started) {
    return (
      <div className="ir-page">
        <a className="ir-skip" href="#main">
          Skip to content
        </a>

        <header className="ir-header">
          <div className="ir-wrap ir-header-inner">
            <button
              type="button"
              onClick={openLibrary}
              className="ir-brand"
              aria-label="Inkwell Reveries, home"
            >
              <BrandMark />
              <span className="ir-brand__name">
                Inkwell <em>Reveries</em>
              </span>
            </button>

            <nav className="ir-nav" aria-label="Primary">
              <a href="#library" aria-current="page">
                Library
              </a>
              <a href="#featured">Latest</a>
              <a href="#writers">Writers</a>
              <button type="button" onClick={() => setAuthorModalOpen(true)}>
                About Winter
              </button>
            </nav>

            <div className="ir-header-tools">
              <button
                type="button"
                onClick={toggleTheme}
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

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openAdminPanel(null)}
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
                  onClick={() => setAccountModalOpen(true)}
                  title={`Signed in as ${penName} (manage Reader Pass)`}
                  className="ir-icon-btn ir-icon-btn--bordered"
                >
                  <span className="max-w-[60px] sm:max-w-[90px] truncate">{penName}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleOpenAuth()}
                  className="ir-icon-btn ir-icon-btn--bordered"
                >
                  <span>Reader Pass</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main id="main">
          {/* Hero */}
          <section className="ir-hero">
            <div className="ir-wrap">
              <div className="ir-hero__grid">
                <div>
                  <p className="ir-eyebrow">Chennai · Serialised fiction</p>
                  <h1>
                    Long stories, told <em>after hours.</em>
                  </h1>
                  <p className="ir-lede">
                    {totalWorksCount === 2 ? 'Two ongoing works' : `${totalWorksCount} works`} by Winter, published here as each chapter is finished. Put together in Chennai without a feed.
                  </p>
                  <div className="ir-hero__actions">
                    <button
                      type="button"
                      onClick={() =>
                        featuredChapters.length > 0
                          ? openStoryChapter(featuredStory, continueFeaturedIdx)
                          : openStoryCover(featuredStory)
                      }
                      className="ir-btn ir-btn--solid"
                    >
                      <span>
                        {continueFeaturedIdx > 0
                          ? `Continue ${featuredStory.title}`
                          : 'Begin reading'}
                      </span>
                      <span className="ir-arrow" aria-hidden="true">→</span>
                    </button>
                    <a className="ir-btn ir-btn--ghost" href="#library">
                      Browse editions
                    </a>
                  </div>
                  <p className="ir-small-caps ir-hero__meta">
                    {totalWorksCount} Works · {pluralize(featuredChapters.length || 30, featuredStory.kind === 'poetry' ? 'Poem' : 'Chapter')} in {featuredStory.title} · Updated {latestFeatured.publishedAt}
                  </p>
                </div>

                <div className="ir-hero__visual">
                  <button
                    type="button"
                    onClick={() => openStoryCover(featuredStory)}
                    className="ir-cover-frame"
                    aria-label={`Open ${featuredStory.title} by ${featuredStory.author}, table of contents`}
                  >
                    <img
                      src={featuredStory.coverUrl || coldFilterCover}
                      alt={`${featuredStory.title} book cover by ${featuredStory.author}`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </section>

          <hr className="ir-rule-double" />

          {/* Featured Serial */}
          <section className="ir-section" id="featured">
            <div className="ir-wrap">
              <div className="ir-section-head">
                <div>
                  <p className="ir-eyebrow">Now serialising</p>
                  <h2>{featuredStory.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => openStoryCover(featuredStory)}
                  className="ir-section-link"
                >
                  All {featuredChapters.length || 30} chapters
                </button>
              </div>

              <div className="ir-feature">
                <div className="ir-feature__cover">
                  <div className="ir-plate">
                    <span className="ir-small-caps">Latest chapter</span>
                    <p className="ir-plate__num">{toRoman(latestFeatured.number)}</p>
                    <p className="ir-plate__title">{latestFeatured.title}</p>
                    <p className="ir-plate__meta">
                      {latestFeatured.publishedAt} · {latestFeaturedMeta.mins} minute read
                    </p>
                    <button
                      type="button"
                      onClick={() => openStoryChapter(featuredStory, latestFeaturedIdx)}
                      className="ir-btn ir-btn--solid"
                    >
                      <span>Read the chapter</span>
                      <span className="ir-arrow" aria-hidden="true">→</span>
                    </button>
                  </div>
                </div>

                <div className="ir-feature__body">
                  <p className="ir-eyebrow">{(featuredStory.tags || []).join(' · ')}</p>
                  <h3>Thirty chapters across Chennai and Bengaluru, still going.</h3>
                  <p className="ir-feature__byline">
                    by{' '}
                    <button
                      type="button"
                      onClick={() => setAuthorModalOpen(true)}
                      className="ir-section-link"
                      style={{ textTransform: 'none', letterSpacing: 'normal', fontFamily: 'inherit', fontSize: 'inherit', fontStyle: 'italic' }}
                    >
                      {featuredStory.author}
                    </button>{' '}
                    · {pluralize(featuredChapters.length || 30, 'chapter')} · {pluralize(featuredStats.views, 'view')} · {pluralize(featuredStats.likes, 'like')} · {pluralize(featuredStats.comments, 'note')}
                  </p>
                  <p className="ir-feature__text">{featuredStory.synopsis}</p>

                  <blockquote className="ir-feature__quote">
                    “Swapna ke paas koi nahi hai. Mere paas ek chhat hai, ek steady naukri hai, aur itni himmat hai ki main uska bhavishya bana sakoon.”
                    <cite>Chapter Twenty-Nine — Monday Night</cite>
                  </blockquote>

                  <ol className="ir-chapter-list">
                    {recentThreeFeatured.map(({ ch, idx, meta }, pos) => (
                      <li key={ch.id}>
                        <button
                          type="button"
                          onClick={() => openStoryChapter(featuredStory, idx)}
                          className={`ir-chapter-row ${pos === 0 ? 'ir-chapter-row--current' : ''}`}
                        >
                          <span className="ir-chapter-row__no">{Number(ch.number)}</span>
                          <span className="ir-chapter-row__title">
                            {ch.title}
                            <small>
                              {pos === 0 ? `Latest · ${ch.publishedAt}` : ch.publishedAt} · {meta.words.toLocaleString()} words
                            </small>
                          </span>
                          <span className="ir-chapter-row__meta">{meta.mins} min</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          </section>

          {/* Library: Broken out of the header template */}
          <section className="ir-section" id="library">
            <div className="ir-wrap">
              <div className="mb-10 max-w-xl">
                <h2
                  className="ir-heading"
                  style={{ fontSize: 'clamp(1.9rem, 1vw + 1.6rem, 2.7rem)' }}
                >
                  {totalWorksCount === 2 ? 'Two stories' : `${totalWorksCount} works in the press`}
                </h2>
                <p className="mt-2.5" style={{ color: 'var(--ink-soft)' }}>
                  Cold Filter Coffee is {featuredChapters.length || 30} chapters in; Blueprints for Tomorrow is the one with rain and sound.
                </p>
              </div>

              <div className="ir-library">
                {(cmsStories.length > 0 ? cmsStories : [featuredStory]).map((st) => {
                  const stStats = statsSummary[st.id] || { views: 0, likes: 0, comments: 0 };
                  const stCover = st.coverUrl || (st.id === 'xyz' ? coldFilterCover : '');
                  const stUnit = st.kind === 'poetry' ? 'poem' : 'chapter';
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => openStoryCover(st)}
                      className="ir-story-card"
                    >
                      {stCover ? (
                        <div className="ir-story-card__cover ir-story-card__cover--art">
                          <img
                            src={stCover}
                            alt={`${st.title} book cover by ${st.author}`}
                          />
                        </div>
                      ) : (
                        <div className="ir-story-card__cover" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '1.5rem' }}>
                          <span className="ir-small-caps" style={{ color: 'var(--gold)' }}>{st.kind}</span>
                          <p className="ir-heading" style={{ fontSize: '1.6rem', margin: '0.5rem 0 0' }}>{st.title}</p>
                        </div>
                      )}
                      <div className="ir-story-card__body">
                        <p style={{ marginBottom: '0.35rem', fontStyle: 'italic', color: 'var(--ink-muted)' }}>
                          {st.title} — by {st.author}
                        </p>
                        <p>{st.synopsis}</p>
                        <div className="ir-story-card__meta">
                          <span className="ir-small-caps">{pluralize((st.chapters || []).length || (st.id === 'xyz' ? 30 : 0), stUnit)}</span>
                          <span className="ir-small-caps">
                            {pluralize(stStats.views, 'view')} · {pluralize(stStats.likes, 'like')} · {pluralize(stStats.comments, 'note')}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => openBlueprintsChapter(chapterIdx, safeLineIdx)}
                  className="ir-story-card"
                >
                  <div className="ir-story-card__cover ir-story-card__cover--art">
                    <img
                      src={blueprintsCover}
                      alt="Blueprints for Tomorrow book cover by Winter"
                    />
                  </div>
                  <div className="ir-story-card__body">
                    <p style={{ marginBottom: '0.35rem', fontStyle: 'italic', color: 'var(--ink-muted)' }}>
                      Blueprints for Tomorrow — by Winter
                    </p>
                    <p>
                      An illustrated, scored edition with character portraits, ambient weather, and scene-by-scene dialogue. Tap or press Space to read.
                    </p>
                    <div className="ir-story-card__meta">
                      <span className="ir-small-caps">{pluralize(chapters.length, 'chapter')}</span>
                      <span className="ir-small-caps">
                        {pluralize(bpStats.views, 'view')} · {pluralize(bpStats.likes, 'like')} · {pluralize(bpStats.comments, 'note')}
                      </span>
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </section>

          {/* Quote Band */}
          <section className="ir-quote-band">
            <div className="ir-wrap">
              <div className="ir-ornament" aria-hidden="true">❦</div>
              <div className="ir-quote-slot">
                {ROTATING_QUOTES.map((q, idx) => {
                  const isActive = idx === quoteIdx && !quoteFading;
                  return (
                    <div
                      key={`quote-${q.storyId}-${idx}`}
                      className="ir-quote-item"
                      aria-hidden={idx !== quoteIdx}
                      style={{
                        opacity: isActive ? 1 : 0,
                        pointerEvents: idx === quoteIdx ? 'auto' : 'none',
                      }}
                    >
                      <blockquote>{q.text}</blockquote>
                      <div>
                        <button
                          type="button"
                          tabIndex={idx === quoteIdx ? 0 : -1}
                          onClick={() => {
                            if (q.storyId === 'xyz') {
                              openStoryChapter(featuredStory, q.chapterIdx);
                            } else {
                              openBlueprintsChapter(q.chapterIdx, 0);
                            }
                          }}
                          className="ir-quote-cite-btn"
                        >
                          {q.story} · {q.chapterLabel}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="ir-quote-ticks" role="tablist" aria-label="Select quote">
                {ROTATING_QUOTES.map((q, idx) => (
                  <button
                    key={`${q.storyId}-${idx}`}
                    type="button"
                    role="tab"
                    aria-selected={idx === quoteIdx}
                    aria-label={`Quote from ${q.story}, ${q.chapterLabel}`}
                    onClick={() => {
                      setQuoteFading(false);
                      setQuoteIdx(idx);
                    }}
                    className={`ir-quote-tick ${idx === quoteIdx ? 'ir-quote-tick--active' : ''}`}
                  />
                ))}
              </div>
            </div>
          </section>

          {/* Writers */}
          <section className="ir-section" id="writers">
            <div className="ir-wrap">
              <div className="ir-section-head">
                <div>
                  <p className="ir-eyebrow">The writers&apos; room</p>
                  <h2>Send me something you&apos;d read twice.</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setGuidelinesOpen(true)}
                  className="ir-section-link"
                >
                  Submissions closed
                </button>
              </div>

              <div className="ir-feature">
                <div className="ir-feature__body">
                  <p className="ir-feature__text" style={{ maxWidth: '44ch' }}>
                    I read every submission myself, which is why the window is four weeks a year and not more. I&apos;m looking for serial fiction that gets better around chapter nine — the kind you can&apos;t judge from the first page. If you&apos;re writing to a word count, we&apos;ll both be unhappy.
                  </p>
                  <p className="ir-feature__text" style={{ maxWidth: '44ch', marginTop: '1rem' }}>
                    Right now the door is shut while I finish these two. The guidelines are up anyway, so you can see what I&apos;ll be looking for in January.
                  </p>
                  <div className="ir-hero__actions" style={{ marginTop: '2rem' }}>
                    <button
                      type="button"
                      onClick={() => setGuidelinesOpen(true)}
                      className="ir-btn ir-btn--solid"
                    >
                      <span>Read the guidelines</span>
                      <span className="ir-arrow" aria-hidden="true">→</span>
                    </button>
                  </div>
                </div>

                <div className="ir-feature__body ir-writers-meta">
                  <dl style={{ margin: 0, display: 'grid', gap: '1.25rem' }}>
                    <div>
                      <dt className="ir-small-caps">Submissions</dt>
                      <dd
                        style={{
                          margin: '0.3rem 0 0',
                          fontFamily: 'var(--display)',
                          fontSize: '1.35rem',
                          color: 'var(--oxblood)',
                        }}
                      >
                        Currently closed
                      </dd>
                    </div>
                    <div>
                      <dt className="ir-small-caps">Reading period</dt>
                      <dd
                        style={{
                          margin: '0.3rem 0 0',
                          fontFamily: 'var(--display)',
                          fontSize: '1.35rem',
                          color: 'var(--ink)',
                        }}
                      >
                        Four weeks, January
                      </dd>
                    </div>
                    <div>
                      <dt className="ir-small-caps">Rate</dt>
                      <dd
                        style={{
                          margin: '0.3rem 0 0',
                          fontFamily: 'var(--display)',
                          fontSize: '1.35rem',
                          color: 'var(--ink)',
                        }}
                      >
                        ₹4,000 per chapter
                      </dd>
                    </div>
                    <div>
                      <dt className="ir-small-caps">Response time</dt>
                      <dd
                        style={{
                          margin: '0.3rem 0 0',
                          fontFamily: 'var(--display)',
                          fontSize: '1.35rem',
                          color: 'var(--ink)',
                        }}
                      >
                        Six weeks, if I&apos;m organised
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          </section>

          {/* Newsletter */}
          <section className="ir-newsletter" id="about">
            <div className="ir-wrap">
              <div className="ir-newsletter__box">
                <div className="relative z-10">
                  <p className="ir-eyebrow ir-eyebrow--centered">The Thursday Letter</p>
                  <h2>One chapter, most Thursdays.</h2>
                  <p className="ir-newsletter__copy">
                    The next chapter, plus a short note about why it went the way it did. Usually written on a bus. Occasionally written at 2 a.m. and regretted.
                  </p>
                  <form className="ir-subscribe" onSubmit={handleSubscribeNewsletter}>
                    <label
                      htmlFor="newsletter-email"
                      className="ir-small-caps"
                      style={{ position: 'absolute', left: '-9999px' }}
                    >
                      Email address
                    </label>
                    <input
                      id="newsletter-email"
                      type="email"
                      name="email"
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder={
                        newsletterStatus === 'done'
                          ? 'Thank you — check your inbox.'
                          : 'your@email.com'
                      }
                      required
                    />
                    <button
                      className="ir-btn ir-btn--solid"
                      type="submit"
                      disabled={newsletterStatus === 'submitting'}
                    >
                      {newsletterStatus === 'submitting' ? 'Subscribing…' : 'Subscribe'}
                    </button>
                  </form>
                  {newsletterMsg && (
                    <p
                      className="ir-small-caps"
                      style={{
                        marginTop: '1rem',
                        color: newsletterStatus === 'error' ? 'var(--oxblood)' : 'var(--gold)',
                      }}
                    >
                      {newsletterMsg}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>
        </main>

        <footer className="ir-footer">
          <div className="ir-wrap">
            <div className="ir-footer-grid">
              <div className="ir-footer-brand">
                <button type="button" onClick={openLibrary} className="ir-brand">
                  <BrandMark />
                  <span className="ir-brand__name">
                    Inkwell <em>Reveries</em>
                  </span>
                </button>
                <p>Two stories written after hours in Chennai, kept here without clutter.</p>
              </div>

              <div className="ir-footer-col">
                <h3>Library</h3>
                <ul>
                  <li>
                    <a href="#library">All stories</a>
                  </li>
                  <li>
                    <button type="button" onClick={() => openStoryCover(featuredStory)}>
                      {featuredStory.title}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => openBlueprintsChapter(chapterIdx, safeLineIdx)}
                    >
                      Blueprints for Tomorrow
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => openStoryChapter(featuredStory, latestFeaturedIdx)}
                    >
                      Latest chapter ({toRoman(latestFeatured.number)})
                    </button>
                  </li>
                </ul>
              </div>

              <div className="ir-footer-col">
                <h3>The press</h3>
                <ul>
                  <li>
                    <button type="button" onClick={() => setAuthorModalOpen(true)}>
                      About Winter
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => setGuidelinesOpen(true)}>
                      Submissions (Closed)
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => (user ? setAccountModalOpen(true) : handleOpenAuth())}
                    >
                      {user ? `Account (${penName})` : 'Reader Pass'}
                    </button>
                  </li>
                  {isAdmin && (
                    <li>
                      <button type="button" onClick={() => openAdminPanel(null)}>
                        Admin Panel
                      </button>
                    </li>
                  )}
                </ul>
              </div>

              <div className="ir-footer-col">
                <h3>Elsewhere</h3>
                <ul>
                  <li>
                    <a href="#about">The Thursday Letter</a>
                  </li>
                  <li>
                    <button type="button" onClick={toggleTheme}>
                      {themeKey === 'night' ? 'Paper theme' : 'Night theme'}
                    </button>
                  </li>
                  <li>
                    <a href="mailto:inkwellreveries@proton.me">inkwellreveries@proton.me</a>
                  </li>
                  <li>
                    <a href="#writers">Writers&apos; Room</a>
                  </li>
                </ul>
              </div>
            </div>

            <div className="ir-footer-base">
              <span>© 2026 Inkwell Reveries · Last updated {latestFeatured.publishedAt}</span>
              <span>Chennai · Set in Cormorant &amp; EB Garamond</span>
            </div>
          </div>
        </footer>

        {guidelinesOpen && (
          <div
            onClick={() => setGuidelinesOpen(false)}
            style={{ backgroundColor: 'rgba(20, 18, 15, 0.72)', backdropFilter: 'blur(4px)' }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="ir-framed-box w-full max-w-lg p-7 sm:p-9"
              role="dialog"
              aria-modal="true"
              aria-labelledby="guidelines-title"
            >
              <div className="relative z-10">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="ir-eyebrow" style={{ marginBottom: '0.5rem' }}>
                      The Writers&apos; Room
                    </p>
                    <h2 id="guidelines-title" className="ir-heading" style={{ fontSize: '1.9rem' }}>
                      Submission Guidelines
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGuidelinesOpen(false)}
                    aria-label="Close submission guidelines"
                    className="ir-icon-btn"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="mt-5 space-y-3" style={{ color: 'var(--ink-soft)' }}>
                  <p style={{ borderLeft: '2px solid var(--oxblood)', paddingLeft: '0.85rem', color: 'var(--ink)' }}>
                    <strong>Status:</strong> Currently not taking any submissions.
                  </p>
                  <p>
                    When the four-week January window opens, send the first two chapters and a one-page outline — serial fiction that gets better around chapter nine, not written to a word count.
                  </p>
                  <p>
                    Subscribe to <em>The Thursday Letter</em> below to be notified whenever our next submission window opens.
                  </p>
                </div>
                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setGuidelinesOpen(false)}
                    className="ir-btn ir-btn--solid ir-btn--sm"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <AuthModal
          key={`${authModalOpen ? '1' : '0'}-${authInitialTab}`}
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          notice={authNotice}
          initialTab={authInitialTab}
        />
        <AccountModal
          key={user?.id || 'guest'}
          open={accountModalOpen}
          onClose={() => setAccountModalOpen(false)}
          user={user}
          stories={cmsStories}
          onSignOut={handleSignOut}
          onJumpToPassage={handleJumpToPassage}
          onOpenAdminPanel={() => openAdminPanel(null)}
        />
        <AuthorModal open={authorModalOpen} onClose={() => setAuthorModalOpen(false)} />
      </div>
    );
  }

  // BLUEPRINTS FOR TOMORROW — VISUAL NOVEL PLAYER
  return (
    <div
      ref={playerShellRef}
      onClick={advance}
      className="relative h-[100dvh] w-screen overflow-hidden select-none touch-manipulation bg-[#14120f] cursor-pointer"
    >
      <SceneBackdrop bgId={currentLine?.bg} weather={currentLine?.weather} />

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

      <PhoneOverlay overlay={currentLine?.phoneOverlay} />

      {chapterCard && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-[2px] animate-pulse">
          <div className="border border-[#c9a86a]/35 bg-[#14120f]/72 px-8 py-7 sm:px-14 sm:py-10 text-center shadow-[0_20px_80px_rgba(0,0,0,0.55)]">
            <p className="font-mono text-[11px] sm:text-xs tracking-[0.35em] uppercase text-[#c9a86a]/85">
              Chapter {chapterCard.number}
            </p>
            <h2 className="mt-3 font-serif text-3xl sm:text-5xl text-[#ece3d1]">
              {chapterCard.title}
            </h2>
            {chapterCard.subtitle && (
              <p className="mt-3 font-story text-sm sm:text-base text-[#c9bfab]/85">
                {chapterCard.subtitle}
              </p>
            )}
          </div>
        </div>
      )}

      <header
        onClick={(e) => e.stopPropagation()}
        className="relative z-30 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3 bg-gradient-to-b from-black/75 to-transparent cursor-default"
      >
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={openLibrary}
            className="inline-flex items-center gap-1.5 border border-white/20 bg-black/55 px-3 py-1.5 text-xs font-medium text-[#ece3d1] backdrop-blur-md hover:border-[#c9a86a] transition cursor-pointer"
            title="Back to Inkwell Reveries"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Library</span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 border border-white/20 bg-black/55 px-2.5 sm:px-3 py-1 sm:py-1.5 backdrop-blur-md">
            <BookOpen className="w-3.5 h-3.5 text-[#c9a86a]" />
            <ChapterSelect
              chapters={chapters}
              valueIdx={chapterIdx}
              onChange={(idx) => openBlueprintsChapter(idx, 0)}
              roman={false}
              darkHud
              ariaLabel="Select Chapter"
            />
          </div>
          <span className="font-mono text-[10px] sm:text-[11px] text-[#c9bfab]/85">
            {safeLineIdx + 1}/{chapter.lines.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleToggleBpHighlight}
            title={bpHighlights.has(safeLineIdx) ? 'Remove highlight' : 'Highlight this line'}
            aria-label="Highlight current line"
            className={`inline-flex items-center gap-1 border px-2 py-1.5 font-mono text-[11px] backdrop-blur-md cursor-pointer ${
              bpHighlights.has(safeLineIdx)
                ? 'border-[#c9a86a] bg-[#c9a86a]/20 text-[#ece3d1]'
                : 'border-white/20 bg-black/50 text-[#ece3d1] hover:border-[#c9a86a]'
            }`}
          >
            <Highlighter className="w-3 h-3 text-[#c9a86a]" />
          </button>

          <button
            type="button"
            onClick={handleSaveBpBookmark}
            title="Save reading position till this line"
            aria-label="Save reading line"
            className={`inline-flex items-center gap-1 border px-2 py-1.5 font-mono text-[11px] backdrop-blur-md cursor-pointer ${
              bpBookmark?.chapter_id === chapter.id && bpBookmark?.paragraph_idx === safeLineIdx
                ? 'border-[#b06060] bg-[#b06060]/20 text-[#ece3d1]'
                : 'border-white/20 bg-black/50 text-[#ece3d1] hover:border-[#c9a86a]'
            }`}
          >
            <Bookmark className="w-3 h-3 text-[#c9a86a]" />
          </button>

          <button
            type="button"
            onClick={handleCopyBpLink}
            title={bpCopiedLink ? 'Chapter link copied' : 'Copy direct chapter link'}
            aria-label="Copy chapter link"
            className={`inline-flex items-center gap-1 border px-2 py-1.5 font-mono text-[11px] backdrop-blur-md cursor-pointer ${
              bpCopiedLink
                ? 'border-[#c9a86a] bg-[#c9a86a]/20 text-[#ece3d1]'
                : 'border-white/20 bg-black/50 text-[#ece3d1] hover:border-[#c9a86a]'
            }`}
          >
            {bpCopiedLink ? (
              <Check className="w-3 h-3 text-[#c9a86a]" />
            ) : (
              <Link2 className="w-3 h-3 text-[#c9a86a]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setBpEngageOpen(true)}
            className="inline-flex items-center gap-1 border border-white/20 bg-black/50 px-2.5 py-1.5 font-mono text-[11px] text-[#ece3d1] hover:border-[#c9a86a] backdrop-blur-md cursor-pointer"
            title="Likes & Reader Margin Notes"
          >
            <MessageSquare className="w-3 h-3 text-[#c9a86a]" />
            <span className="hidden sm:inline">Notes</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoPlay((a) => !a)}
            className={`inline-flex items-center gap-1 border px-2 sm:px-2.5 py-1.5 font-mono text-[11px] backdrop-blur-md cursor-pointer transition ${
              autoPlay
                ? 'border-[#c9a86a] bg-[#c9a86a]/20 text-[#ece3d1]'
                : 'border-white/20 bg-black/50 text-[#ece3d1] hover:border-[#c9a86a]'
            }`}
          >
            {autoPlay ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span className="hidden sm:inline">Auto</span>
          </button>

          <button
            type="button"
            onClick={() => setLogOpen(true)}
            className="inline-flex items-center gap-1 border border-white/20 bg-black/50 px-2 sm:px-2.5 py-1.5 font-mono text-[11px] text-[#ece3d1] hover:border-[#c9a86a] backdrop-blur-md cursor-pointer"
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
            className="inline-flex items-center justify-center border border-white/20 bg-black/50 p-1.5 text-[#ece3d1] hover:border-[#c9a86a] backdrop-blur-md cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-[#b06060]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#c9a86a]" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen (landscape on mobile)'}
            className="inline-flex items-center justify-center border border-white/20 bg-black/50 p-1.5 text-[#ece3d1] hover:border-[#c9a86a] backdrop-blur-md cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize className="w-4 h-4 text-[#c9a86a]" />
            ) : (
              <Maximize className="w-4 h-4 text-[#c9a86a]" />
            )}
          </button>

          {IS_AUTHOR_MODE && (
            <button
              type="button"
              onClick={() => {
                soundEngine.stopAll();
                setMode('studio');
              }}
              className="inline-flex items-center gap-1.5 border border-[#c9a86a]/60 bg-black/60 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#c9a86a] hover:bg-black/80 backdrop-blur-md cursor-pointer"
            >
              <Edit3 className="w-3 h-3" />
              <span>Studio</span>
            </button>
          )}
        </div>
      </header>

      {!hasStageChars && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-4 sm:px-8 pt-14 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="pointer-events-auto w-full max-w-3xl border border-[#4a4133] bg-[#14120f]/88 p-5 sm:p-9 backdrop-blur-md">
            {speakerMeta && (
              <div className="mb-3">
                <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold tracking-wider uppercase text-[#ece3d1]">
                  <span className="h-2 w-2" style={{ backgroundColor: speakerMeta.color }} />
                  {speakerMeta.name}
                </span>
                <div className="mt-2 h-px w-full bg-gradient-to-r from-[#c9a86a]/45 via-white/10 to-transparent" />
              </div>
            )}

            <p className="whitespace-pre-line font-story text-[17px] sm:text-[21px] text-[#ece3d1] leading-relaxed min-h-[5rem] max-h-[55dvh] overflow-y-auto">
              {visibleText}
              {isTyping && (
                <span className="inline-block w-1.5 h-4 sm:h-5 ml-1 bg-[#c9a86a]/85 animate-pulse align-middle" />
              )}
            </p>

            <div className="mt-5 flex items-center justify-between text-[11px] font-mono text-[#968a76]">
              <button
                type="button"
                onClick={goBack}
                disabled={safeLineIdx === 0}
                className="inline-flex items-center gap-1 text-[#c9bfab] hover:text-[#ece3d1] disabled:opacity-25 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              {!isLastLine ? (
                <span className="inline-flex items-center gap-1.5 border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] text-[#c9bfab]">
                  <span>{isTyping ? 'Tap to finish' : 'Tap / Space'}</span>
                  <ChevronRight className="w-3 h-3" />
                </span>
              ) : (
                <div onClick={(e) => e.stopPropagation()} className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBpEngageOpen(true)}
                    className="inline-flex items-center gap-1 border border-[#c9a86a]/50 bg-[#c9a86a]/15 px-2.5 py-1 text-xs text-[#ece3d1] hover:bg-[#c9a86a]/25 cursor-pointer"
                  >
                    <Heart className="w-3 h-3 text-[#c9a86a]" />
                    <span>Like &amp; Note</span>
                  </button>
                  {chapterIdx < chapters.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => openBlueprintsChapter(chapterIdx + 1, 0)}
                      className="bg-[#ece3d1] px-3 py-1 text-xs font-bold text-[#14120f] hover:bg-[#c9a86a] cursor-pointer"
                    >
                      Next: Chapter {chapters[chapterIdx + 1].number} →
                    </button>
                  ) : (
                    <span className="border border-white/15 px-2.5 py-1 text-[11px] text-[#c9bfab]">
                      The next chapter will be available shortly.
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setLineIdx(0);
                      setTypedChars(0);
                    }}
                    className="inline-flex items-center gap-1 border border-white/20 bg-white/10 px-2.5 py-1 text-xs text-[#ece3d1] hover:bg-white/20 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Replay
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {hasStageChars && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-[#0f0d0b] via-[#14120f]/90 to-transparent pt-20 sm:pt-28 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="pointer-events-auto mx-auto w-[calc(100%-2rem)] sm:w-[calc(100%-4rem)] max-w-4xl">
            {speakerMeta && (
              <div className="mb-2.5">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-sm sm:text-base font-bold tracking-wide text-[#ece3d1] drop-shadow">
                    {speakerMeta.name}
                  </span>
                </div>
                <div className="h-px w-full bg-gradient-to-r from-[#c9a86a]/55 via-white/20 to-transparent" />
              </div>
            )}

            <p className="font-story text-[16px] sm:text-[19px] text-[#ece3d1] leading-relaxed min-h-[3.6rem] sm:min-h-[4.2rem] max-h-[25dvh] sm:max-h-none overflow-y-auto drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
              {visibleText}
              {isTyping && (
                <span className="inline-block w-1.5 h-4 sm:h-5 ml-1 bg-[#c9a86a] animate-pulse align-middle" />
              )}
            </p>

            <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-[#968a76]">
              <button
                type="button"
                onClick={goBack}
                disabled={safeLineIdx === 0}
                className="inline-flex items-center gap-1 text-[#c9bfab] hover:text-[#ece3d1] disabled:opacity-25 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              {!isLastLine ? (
                <span className="inline-flex items-center gap-1.5 border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] text-[#c9bfab]">
                  <span>{isTyping ? 'Tap to finish' : 'Tap / Space'}</span>
                  <ChevronRight className="w-3 h-3" />
                </span>
              ) : (
                <div onClick={(e) => e.stopPropagation()} className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBpEngageOpen(true)}
                    className="inline-flex items-center gap-1 border border-[#c9a86a]/50 bg-[#c9a86a]/15 px-2.5 py-1 text-xs text-[#ece3d1] hover:bg-[#c9a86a]/25 cursor-pointer"
                  >
                    <Heart className="w-3 h-3 text-[#c9a86a]" />
                    <span>Like &amp; Note</span>
                  </button>
                  {chapterIdx < chapters.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => openBlueprintsChapter(chapterIdx + 1, 0)}
                      className="bg-[#ece3d1] px-3 py-1 text-xs font-bold text-[#14120f] hover:bg-[#c9a86a] cursor-pointer"
                    >
                      Next: Chapter {chapters[chapterIdx + 1].number} →
                    </button>
                  ) : (
                    <span className="border border-white/15 px-2.5 py-1 text-[11px] text-[#c9bfab]">
                      The next chapter will be available shortly.
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setLineIdx(0);
                      setTypedChars(0);
                    }}
                    className="inline-flex items-center gap-1 border border-white/20 bg-white/10 px-2.5 py-1 text-xs text-[#ece3d1] hover:bg-white/20 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Replay
                  </button>
                </div>
              )}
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
            className="w-full max-w-2xl max-h-[80vh] flex flex-col border border-[#4a4133] bg-[#14120f] p-6"
          >
            <div className="flex items-center justify-between border-b border-[#332d25] pb-3 mb-3">
              <h2 className="font-display text-2xl text-[#ece3d1]">
                Dialogue Log — Chapter {chapter.number}
              </h2>
              <button
                type="button"
                onClick={() => setLogOpen(false)}
                className="p-1 text-[#968a76] hover:text-[#ece3d1] cursor-pointer"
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
                    className="w-full text-left border border-[#332d25] bg-[#1b1814] p-3 hover:border-[#c9a86a] cursor-pointer"
                  >
                    <span
                      className="block font-mono text-[10px] font-semibold uppercase mb-1"
                      style={{ color: sp ? sp.color : '#968a76' }}
                    >
                      {sp ? sp.name : 'Narration'}
                    </span>
                    <p className="font-story text-base text-[#ece3d1]">{l.text}</p>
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
          data-theme="night"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ir-framed-box w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 sm:p-8 cursor-default"
            style={{ background: 'var(--paper)', color: 'var(--ink)' }}
          >
            <div className="relative z-10">
              <div
                className="flex items-center justify-between pb-3"
                style={{ borderBottom: '1px solid var(--rule)' }}
              >
                <div>
                  <span className="ir-small-caps" style={{ color: 'var(--gold)' }}>
                    Blueprints for Tomorrow
                  </span>
                  <h2 className="ir-heading" style={{ fontSize: '1.65rem', margin: '0.2rem 0 0' }}>
                    Chapter {toRoman(chapter.number)}: {chapter.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setBpEngageOpen(false)}
                  className="ir-icon-btn"
                  aria-label="Close margin notes"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ChapterEngagement
                key={`bp-${chapter.id}`}
                storyId="blueprints"
                chapterId={chapter.id}
                chapterLabel={`Chapter ${toRoman(chapter.number)}`}
                user={user}
                onRequireAuth={(msg) => handleOpenAuth(msg)}
                compact
              />
            </div>
          </div>
        </div>
      )}

      <AuthModal
        key={`${authModalOpen ? '1' : '0'}-${authInitialTab}`}
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        notice={authNotice}
        initialTab={authInitialTab}
      />
    </div>
  );
}
