import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Ban,
  BarChart3,
  Check,
  Copy,
  Download,
  Eye,
  Heart,
  Mail,
  MessageSquare,
  Moon,
  RefreshCw,
  ShieldAlert,
  Sun,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { AdminCmsEditor } from './AdminCmsEditor';
import { INITIAL_CHAPTERS } from '../data/storyChapters';
import { describeStoryChapter } from '../lib/storyLookup';
import { copyTextToClipboard } from '../lib/share';
import { pluralize, toRoman } from '../lib/roman';
import {
  blockCommenter,
  deleteChapterComment,
  fetchAuthorModerationData,
  isAdminUser,
  isCommentFlagged,
  unblockCommenter,
} from '../lib/storyMetrics';

function formatShortDate(iso) {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function AdminPanel({
  user,
  stories = [],
  adminStories = [],
  initialCmsTarget = null,
  onCatalogChanged,
  onBackToLibrary,
  onOpenChapter,
  onOpenAuth,
  onOpenAccount,
  themeKey,
  onToggleTheme,
}) {
  const isAdmin = isAdminUser(user);
  const catalogStories = adminStories.length > 0 ? adminStories : stories;
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [tab, setTab] = useState(initialCmsTarget ? 'write' : 'comments'); // 'comments' | 'write' | 'chapters' | 'readers' | 'subscribers'
  const [editorTarget, setEditorTarget] = useState(initialCmsTarget);
  const [storyFilter, setStoryFilter] = useState('all'); // 'all' | 'xyz' | 'blueprints'
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [draftsOnly, setDraftsOnly] = useState(false);
  const [chapterSort, setChapterSort] = useState('views'); // 'views' | 'likes' | 'comments' | 'order'
  const [search, setSearch] = useState('');
  const [copiedSubs, setCopiedSubs] = useState(false);
  const [actionBanner, setActionBanner] = useState('');
  const [state, setState] = useState({
    loaded: false,
    comments: [],
    blockedUsers: [],
    subscribers: [],
    profiles: [],
    chapterStats: [],
    summary: {},
  });

  useEffect(() => {
    if (!isAdmin) return undefined;
    let cancelled = false;
    fetchAuthorModerationData().then((res) => {
      if (cancelled) return;
      setState({ loaded: true, ...res });
    });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, refreshNonce]);

  const blockedMap = useMemo(() => {
    const map = new Map();
    for (const b of state.blockedUsers) {
      map.set(b.user_id, b);
    }
    return map;
  }, [state.blockedUsers]);

  const flaggedCount = useMemo(
    () => state.comments.filter((c) => isCommentFlagged(c.body)).length,
    [state.comments]
  );

  const totals = useMemo(() => {
    let views = 0;
    let likes = 0;
    let notes = 0;
    for (const s of Object.values(state.summary || {})) {
      views += Number(s.views || 0);
      likes += Number(s.likes || 0);
      notes += Number(s.comments || 0);
    }
    return { views, likes, notes };
  }, [state.summary]);

  const commentCountsByUser = useMemo(() => {
    const counts = {};
    for (const c of state.comments) {
      counts[c.user_id] = (counts[c.user_id] || 0) + 1;
    }
    return counts;
  }, [state.comments]);

  const filteredComments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.comments.filter((c) => {
      if (storyFilter !== 'all' && c.story_id !== storyFilter) return false;
      if (flaggedOnly && !isCommentFlagged(c.body)) return false;
      if (!q) return true;
      const loc = describeStoryChapter(c.story_id, c.chapter_id, catalogStories);
      return (
        (c.body || '').toLowerCase().includes(q) ||
        (c.author_name || '').toLowerCase().includes(q) ||
        loc.storyTitle.toLowerCase().includes(q) ||
        loc.chLabel.toLowerCase().includes(q)
      );
    });
  }, [state.comments, storyFilter, flaggedOnly, search, catalogStories]);

  const draftCount = useMemo(
    () =>
      catalogStories.reduce(
        (acc, s) => acc + (s.chapters || []).filter((ch) => ch.status && ch.status !== 'published').length,
        0
      ),
    [catalogStories]
  );

  const allChapterRows = useMemo(() => {
    const statsLookup = {};
    for (const r of state.chapterStats) {
      statsLookup[`${r.story_id}:${r.chapter_id}`] = {
        views: Number(r.views_count || 0),
        likes: Number(r.likes_count || 0),
        comments: Number(r.comments_count || 0),
      };
    }

    const cmsRows = catalogStories.flatMap((story, sIdx) =>
      (story.chapters || []).map((ch, idx) => {
        const m = statsLookup[`${story.id}:${ch.id}`] || { views: 0, likes: 0, comments: 0 };
        return {
          key: `${story.id}:${ch.id}`,
          storyId: story.id,
          storyTitle: story.title,
          chapterId: ch.id,
          chapterNumber: Number(ch.chapterNumber || ch.number),
          orderIndex: sIdx * 1000 + idx,
          title: ch.title,
          publishedAt: ch.publishedAt || '',
          status: ch.status || 'published',
          ...m,
        };
      })
    );

    const bpRows = INITIAL_CHAPTERS.map((ch, idx) => {
      const m = statsLookup[`blueprints:${ch.id}`] || { views: 0, likes: 0, comments: 0 };
      return {
        key: `blueprints:${ch.id}`,
        storyId: 'blueprints',
        storyTitle: 'Blueprints for Tomorrow',
        chapterId: ch.id,
        chapterNumber: Number(ch.number),
        orderIndex: 9000 + idx,
        title: ch.title,
        publishedAt: '',
        status: 'published',
        ...m,
      };
    });

    const merged = [...cmsRows, ...bpRows].filter((row) => {
      if (storyFilter !== 'all' && row.storyId !== storyFilter) return false;
      if (draftsOnly && row.status === 'published') return false;
      return true;
    });

    if (chapterSort === 'views') {
      merged.sort((a, b) => b.views - a.views || a.orderIndex - b.orderIndex);
    } else if (chapterSort === 'likes') {
      merged.sort((a, b) => b.likes - a.likes || b.views - a.views);
    } else if (chapterSort === 'comments') {
      merged.sort((a, b) => b.comments - a.comments || b.views - a.views);
    } else {
      merged.sort((a, b) => a.orderIndex - b.orderIndex);
    }
    return merged;
  }, [state.chapterStats, catalogStories, storyFilter, draftsOnly, chapterSort]);

  const maxChapterViews = useMemo(
    () => Math.max(1, ...allChapterRows.map((r) => r.views)),
    [allChapterRows]
  );

  const filteredReaders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.profiles.filter((p) => {
      if (!q) return true;
      return (p.pen_name || '').toLowerCase().includes(q);
    });
  }, [state.profiles, search]);

  const filteredSubscribers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.subscribers.filter((s) => !q || (s.email || '').toLowerCase().includes(q));
  }, [state.subscribers, search]);

  const handleDeleteComment = async (e, comment) => {
    e.stopPropagation();
    const prev = state.comments;
    setState((s) => ({
      ...s,
      comments: s.comments.filter((c) => c.id !== comment.id && c.parent_id !== comment.id),
    }));
    setActionBanner('');
    try {
      await deleteChapterComment(comment.id, user.id, true);
      setActionBanner(`Removed note by ${comment.author_name}.`);
    } catch (err) {
      setState((s) => ({ ...s, comments: prev }));
      setActionBanner(err.message || 'Could not remove comment.');
    }
  };

  const handleBlockUser = async (e, targetUserId, authorName) => {
    e.stopPropagation();
    if (!targetUserId || targetUserId === user?.id || blockedMap.has(targetUserId)) return;
    setActionBanner('');
    try {
      await blockCommenter(targetUserId, authorName);
      setState((s) => ({
        ...s,
        blockedUsers: [
          {
            user_id: targetUserId,
            author_name: authorName || 'Reader',
            reason: 'Spam or abusive content',
            created_at: new Date().toISOString(),
          },
          ...s.blockedUsers,
        ],
      }));
      setActionBanner(`Blocked ${authorName || 'reader'} from posting comments.`);
    } catch (err) {
      setActionBanner(err.message || 'Could not block reader.');
    }
  };

  const handleUnblockUser = async (e, targetUserId, authorName) => {
    e.stopPropagation();
    const prev = state.blockedUsers;
    setState((s) => ({
      ...s,
      blockedUsers: s.blockedUsers.filter((b) => b.user_id !== targetUserId),
    }));
    try {
      await unblockCommenter(targetUserId);
      setActionBanner(`Unblocked ${authorName || 'reader'}.`);
    } catch (err) {
      setState((s) => ({ ...s, blockedUsers: prev }));
      setActionBanner(err.message || 'Could not unblock reader.');
    }
  };

  const handleCopySubscribers = async () => {
    const list = state.subscribers.map((s) => s.email).join(', ');
    if (!list) return;
    await copyTextToClipboard(list);
    setCopiedSubs(true);
    setTimeout(() => setCopiedSubs(false), 2000);
  };

  const handleExportSubscribersCsv = () => {
    if (state.subscribers.length === 0) return;
    const rows = [
      'email,subscribed_at',
      ...state.subscribers.map((s) => `"${(s.email || '').replace(/"/g, '""')}","${s.created_at || ''}"`),
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'inkwell-thursday-subscribers.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const bpSummary = state.summary?.blueprints || { views: 0, likes: 0, comments: 0 };
  const combinedViews = Math.max(1, totals.views);
  const storyOverviewList = [
    ...catalogStories.map((s) => {
      const chs = s.chapters || [];
      const pubCnt = chs.filter((c) => !c.status || c.status === 'published').length;
      const drCnt = chs.length - pubCnt;
      return {
        id: s.id,
        title: s.title,
        chaptersCount: pubCnt,
        draftsCount: drCnt,
        unit: s.kind === 'poetry' ? 'poem' : 'chapter',
        stats: state.summary?.[s.id] || { views: 0, likes: 0, comments: 0 },
      };
    }),
    {
      id: 'blueprints',
      title: 'Blueprints for Tomorrow',
      chaptersCount: INITIAL_CHAPTERS.length,
      draftsCount: 0,
      unit: 'chapter',
      stats: bpSummary,
    },
  ];

  return (
    <div className="ir-page">
      <a className="ir-skip" href="#main">
        Skip to content
      </a>

      <header className="ir-header">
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
            <span className="ir-sep hidden sm:inline-block" aria-hidden="true" />
            <span className="ir-small-caps hidden sm:inline" style={{ color: 'var(--gold)' }}>
              Admin Desk
            </span>
          </div>

          <div className="ir-header-tools">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setRefreshNonce((n) => n + 1)}
                className="ir-icon-btn"
                title="Refresh stats & comments"
                aria-label="Refresh stats and comments"
              >
                <RefreshCw className="w-4 h-4" />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-pressed={themeKey === 'night'}
              aria-label={themeKey === 'night' ? 'Switch to Paper mode' : 'Switch to Night mode'}
              className="ir-icon-btn"
            >
              {themeKey === 'night' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span className="hidden sm:inline">{themeKey === 'night' ? 'Paper' : 'Night'}</span>
            </button>

            <button
              type="button"
              onClick={onBackToLibrary}
              className="ir-icon-btn ir-icon-btn--bordered"
            >
              <span>Library</span>
            </button>

            {user && (
              <button
                type="button"
                onClick={onOpenAccount}
                className="ir-icon-btn ir-icon-btn--bordered"
              >
                <span className="max-w-[56px] sm:max-w-[90px] truncate">
                  {user?.user_metadata?.pen_name || user?.email?.split('@')[0]}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="ir-section">
        <div className="ir-wrap">
          {!isAdmin ? (
            <div className="ir-framed-box max-w-xl mx-auto p-8 sm:p-10 text-center">
              <div className="relative z-10 space-y-4">
                <p className="ir-eyebrow ir-eyebrow--centered">Restricted Desk</p>
                <h1 className="ir-heading" style={{ fontSize: '2.1rem', margin: 0 }}>
                  Author Admin Access Required
                </h1>
                <p style={{ color: 'var(--ink-soft)', margin: 0 }}>
                  {user
                    ? `Signed in as ${user.email}. Sign in with the site administrator Reader Pass to access moderation and analytics.`
                    : 'Sign in with your administrator Reader Pass to view site statistics, reader comments, and subscribers.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('Sign in with inkwellreveries@proton.me for admin access.')}
                    className="ir-btn ir-btn--solid ir-btn--sm"
                  >
                    <span>Sign In</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBackToLibrary}
                    className="ir-btn ir-btn--ghost ir-btn--sm"
                  >
                    ← Back to Library
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Heading */}
              <div className="ir-section-head">
                <div>
                  <p className="ir-eyebrow">Editorial Operations · {user.email}</p>
                  <h1 className="ir-heading" style={{ fontSize: 'clamp(2rem, 2.5vw + 1.2rem, 2.9rem)', margin: 0 }}>
                    Author Admin Panel
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={onBackToLibrary}
                  className="ir-section-link"
                >
                  ← Back to library
                </button>
              </div>

              {!state.loaded ? (
                <p style={{ color: 'var(--ink-muted)', fontStyle: 'italic' }}>
                  Loading live analytics, reader comments, and subscriber logs…
                </p>
              ) : (
                <>
                  {/* Top KPI Stat Display */}
                  <section aria-label="Site-wide statistics">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                      {[
                        {
                          icon: Eye,
                          label: 'Total Views',
                          value: totals.views.toLocaleString(),
                          sub: 'Session-counted reads',
                        },
                        {
                          icon: Heart,
                          label: 'Chapter Likes',
                          value: totals.likes.toLocaleString(),
                          sub: 'Signed-in readers',
                        },
                        {
                          icon: MessageSquare,
                          label: 'Margin Notes',
                          value: state.comments.length.toLocaleString(),
                          sub: flaggedCount > 0 ? `${flaggedCount} flagged for review` : 'All clean',
                          alert: flaggedCount > 0,
                        },
                        {
                          icon: Users,
                          label: 'Readers',
                          value: state.profiles.length.toLocaleString(),
                          sub: `${state.blockedUsers.length} blocked`,
                        },
                        {
                          icon: Mail,
                          label: 'Subscribers',
                          value: state.subscribers.length.toLocaleString(),
                          sub: 'Thursday Letter',
                        },
                      ].map((card) => {
                        const Icon = card.icon;
                        return (
                          <div
                            key={card.label}
                            style={{
                              border: `1px solid ${card.alert ? 'var(--oxblood)' : 'var(--rule)'}`,
                              background: 'var(--paper-raised)',
                              padding: '1rem 1.1rem',
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="ir-small-caps">{card.label}</span>
                              <Icon
                                className="w-3.5 h-3.5"
                                style={{ color: card.alert ? 'var(--oxblood)' : 'var(--gold)' }}
                              />
                            </div>
                            <p
                              style={{
                                fontFamily: 'var(--display)',
                                fontSize: '2.1rem',
                                fontWeight: 600,
                                lineHeight: 1.1,
                                margin: '0.45rem 0 0.25rem',
                                color: 'var(--ink)',
                              }}
                            >
                              {card.value}
                            </p>
                            <span
                              className="ir-small-caps"
                              style={{ color: card.alert ? 'var(--oxblood)' : 'var(--ink-muted)' }}
                            >
                              {card.sub}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Per-story Breakdown */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                      {storyOverviewList.map((book) => {
                        const pct = Math.round((Number(book.stats.views || 0) / combinedViews) * 100);
                        return (
                          <div
                            key={book.id}
                            style={{
                              border: '1px solid var(--rule)',
                              background: 'var(--paper-raised)',
                              padding: '1.1rem 1.25rem',
                            }}
                          >
                            <div className="flex items-baseline justify-between gap-3">
                              <h2 className="ir-heading" style={{ fontSize: '1.45rem', margin: 0 }}>
                                {book.title}
                              </h2>
                              <span className="ir-small-caps">
                                {pluralize(book.chaptersCount, book.unit)}
                                {book.draftsCount > 0 ? ` · ${book.draftsCount} private draft${book.draftsCount === 1 ? '' : 's'}` : ''} · {pct}% traffic
                              </span>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-5 ir-small-caps">
                              <span>{pluralize(book.stats.views, 'view')}</span>
                              <span>{pluralize(book.stats.likes, 'like')}</span>
                              <span>{pluralize(book.stats.comments, 'note')}</span>
                            </div>
                            <div
                              className="mt-3 h-1.5 w-full"
                              style={{ background: 'var(--paper-sunk)' }}
                            >
                              <div
                                style={{
                                  width: `${pct}%`,
                                  height: '100%',
                                  background: 'var(--gold)',
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {actionBanner && (
                    <p
                      className="ir-small-caps"
                      style={{
                        margin: 0,
                        padding: '0.65rem 0.9rem',
                        border: '1px solid var(--gold)',
                        background: 'var(--paper-raised)',
                        color: 'var(--gold)',
                      }}
                    >
                      {actionBanner}
                    </p>
                  )}

                  {/* Workspace Tabs & Filter Bar */}
                  <section>
                    <div
                      className="flex flex-wrap items-center justify-between gap-4 pb-1"
                      style={{ borderBottom: '1px solid var(--rule)' }}
                    >
                      <div className="flex flex-wrap gap-5">
                        {[
                          { id: 'comments', label: `All Comments (${state.comments.length})` },
                          { id: 'write', label: 'Write & Publish' },
                          {
                            id: 'chapters',
                            label: `Chapter Stats (${allChapterRows.length}${draftCount > 0 ? ` · ${draftCount} Drafts` : ''})`,
                          },
                          { id: 'readers', label: `Readers & Blocks (${state.profiles.length})` },
                          { id: 'subscribers', label: `Subscribers (${state.subscribers.length})` },
                        ].map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setTab(item.id)}
                            style={{
                              fontFamily: 'var(--sans)',
                              fontSize: '0.7rem',
                              letterSpacing: '0.14em',
                              textTransform: 'uppercase',
                              padding: '0.75rem 0.15rem',
                              background: 'transparent',
                              border: 0,
                              borderBottom:
                                tab === item.id ? '2px solid var(--gold)' : '2px solid transparent',
                              color: tab === item.id ? 'var(--ink)' : 'var(--ink-muted)',
                              cursor: 'pointer',
                            }}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>

                      {(tab === 'comments' || tab === 'chapters') && (
                        <div className="flex flex-wrap items-center gap-2 pb-2 sm:pb-0">
                          {[
                            { id: 'all', label: 'All' },
                            ...stories.map((s) => ({ id: s.id, label: s.title })),
                            { id: 'blueprints', label: 'Blueprints' },
                          ].map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setStoryFilter(f.id)}
                              className={`ir-btn ir-btn--sm ${
                                storyFilter === f.id ? 'ir-btn--solid' : 'ir-btn--ghost'
                              }`}
                              style={{ padding: '0.35rem 0.7rem' }}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Search / Sub-controls */}
                    {tab !== 'write' && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      {tab !== 'chapters' ? (
                        <input
                          type="search"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder={
                            tab === 'comments'
                              ? 'Search comments by text, pen name, or chapter…'
                              : tab === 'readers'
                              ? 'Search registered readers by pen name…'
                              : 'Search subscriber email addresses…'
                          }
                          className="ir-input"
                          style={{ maxWidth: '28rem' }}
                        />
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="ir-small-caps mr-1">Sort by:</span>
                          {[
                            { id: 'views', label: 'Views' },
                            { id: 'likes', label: 'Likes' },
                            { id: 'comments', label: 'Notes' },
                            { id: 'order', label: 'Chapter Order' },
                          ].map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setChapterSort(s.id)}
                              className={`ir-btn ir-btn--sm ${
                                chapterSort === s.id ? 'ir-btn--solid' : 'ir-btn--ghost'
                              }`}
                              style={{ padding: '0.32rem 0.65rem' }}
                            >
                              {s.label}
                            </button>
                          ))}
                          {draftCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setDraftsOnly((v) => !v);
                                if (!draftsOnly) setChapterSort('order');
                              }}
                              className={`ir-btn ir-btn--sm ${
                                draftsOnly ? 'ir-btn--solid' : 'ir-btn--ghost'
                              }`}
                              style={{
                                padding: '0.32rem 0.65rem',
                                borderColor: draftsOnly ? 'var(--oxblood)' : undefined,
                                color: !draftsOnly ? 'var(--oxblood)' : undefined,
                              }}
                            >
                              {draftsOnly ? 'All Chapters' : `Private Drafts (${draftCount})`}
                            </button>
                          )}
                        </div>
                      )}

                      {tab === 'comments' && (
                        <button
                          type="button"
                          onClick={() => setFlaggedOnly((v) => !v)}
                          className={`ir-btn ir-btn--sm ${flaggedOnly ? 'ir-btn--solid' : 'ir-btn--ghost'}`}
                          style={{
                            borderColor: flaggedOnly || flaggedCount > 0 ? 'var(--oxblood)' : undefined,
                            color: !flaggedOnly && flaggedCount > 0 ? 'var(--oxblood)' : undefined,
                          }}
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>
                            {flaggedOnly ? 'Showing Flagged Only' : `Flagged for Review (${flaggedCount})`}
                          </span>
                        </button>
                      )}

                      {tab === 'subscribers' && state.subscribers.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={handleCopySubscribers}
                            className="ir-btn ir-btn--ghost ir-btn--sm"
                          >
                            {copiedSubs ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedSubs ? 'Copied All' : 'Copy Emails'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleExportSubscribersCsv}
                            className="ir-btn ir-btn--solid ir-btn--sm"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Export CSV</span>
                          </button>
                        </div>
                      )}
                    </div>
                    )}

                    {/* TAB 0: WRITE & PUBLISH CMS */}
                    {tab === 'write' && (
                      <AdminCmsEditor
                        key={editorTarget ? `${editorTarget.storyId}-${editorTarget.chapterId}` : 'cms-default'}
                        initialTarget={editorTarget}
                        onCatalogChanged={() => {
                          setRefreshNonce((n) => n + 1);
                          if (onCatalogChanged) onCatalogChanged();
                        }}
                        onOpenChapter={onOpenChapter}
                      />
                    )}

                    {/* TAB 1: ALL COMMENTS (Clickable to jump right to that chapter) */}
                    {tab === 'comments' && (
                      <div className="mt-5">
                        {filteredComments.length === 0 ? (
                          <p style={{ color: 'var(--ink-muted)', fontStyle: 'italic' }}>
                            No comments match the current filter.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {filteredComments.map((c) => {
                              const { storyTitle, chLabel } = describeStoryChapter(
                                c.story_id,
                                c.chapter_id,
                                stories
                              );
                              const flagged = isCommentFlagged(c.body);
                              const isBlocked = blockedMap.has(c.user_id);

                              return (
                                <div
                                  key={c.id}
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => onOpenChapter(c.story_id, c.chapter_id, { openNotes: true })}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      onOpenChapter(c.story_id, c.chapter_id, { openNotes: true });
                                    }
                                  }}
                                  className="w-full text-left transition cursor-pointer"
                                  style={{
                                    border: `1px solid ${flagged ? 'var(--oxblood)' : 'var(--rule)'}`,
                                    background: 'var(--paper-raised)',
                                    padding: '1rem 1.15rem',
                                  }}
                                  title="Click to open this chapter and view this comment in context"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2.5">
                                        <strong
                                          style={{
                                            fontFamily: 'var(--display)',
                                            fontSize: '1.22rem',
                                            color: 'var(--ink)',
                                          }}
                                        >
                                          {c.author_name}
                                        </strong>
                                        {c.parent_id && <span className="ir-small-caps">Reply</span>}
                                        {flagged && (
                                          <span
                                            className="ir-small-caps"
                                            style={{ color: 'var(--oxblood)' }}
                                          >
                                            Flagged
                                          </span>
                                        )}
                                        {isBlocked && (
                                          <span
                                            className="ir-small-caps"
                                            style={{ color: 'var(--oxblood)' }}
                                          >
                                            Blocked User
                                          </span>
                                        )}
                                        <span className="ir-small-caps" style={{ color: 'var(--gold)' }}>
                                          {storyTitle} · {chLabel}
                                        </span>
                                      </div>
                                      <div className="mt-1 flex flex-wrap items-center gap-4 ir-small-caps">
                                        <span>{formatShortDate(c.created_at)}</span>
                                        <span className="inline-flex items-center gap-1">
                                          <ThumbsUp className="w-3 h-3" /> {Number(c.likes_count || 0)}
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                          <ThumbsDown className="w-3 h-3" /> {Number(c.dislikes_count || 0)}
                                        </span>
                                      </div>
                                    </div>

                                    <div
                                      className="flex items-center gap-2 shrink-0"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onOpenChapter(c.story_id, c.chapter_id, { openNotes: true })
                                        }
                                        className="ir-btn ir-btn--ghost ir-btn--sm"
                                        style={{ padding: '0.32rem 0.65rem' }}
                                      >
                                        <span>Go to Chapter</span>
                                        <ArrowUpRight className="w-3.5 h-3.5" />
                                      </button>

                                      {c.user_id !== user.id &&
                                        (isBlocked ? (
                                          <button
                                            type="button"
                                            onClick={(e) =>
                                              handleUnblockUser(e, c.user_id, c.author_name)
                                            }
                                            title={`Unblock ${c.author_name}`}
                                            className="ir-icon-btn"
                                          >
                                            <UserCheck className="w-3.5 h-3.5" />
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={(e) =>
                                              handleBlockUser(e, c.user_id, c.author_name)
                                            }
                                            title={`Block ${c.author_name} from commenting`}
                                            aria-label={`Block ${c.author_name}`}
                                            className="ir-icon-btn"
                                          >
                                            <Ban className="w-3.5 h-3.5" />
                                          </button>
                                        ))}

                                      <button
                                        type="button"
                                        onClick={(e) => handleDeleteComment(e, c)}
                                        title="Delete comment"
                                        aria-label="Delete comment"
                                        className="ir-icon-btn"
                                        style={{ color: 'var(--oxblood)' }}
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  <p
                                    style={{
                                      margin: '0.65rem 0 0',
                                      color: 'var(--ink-soft)',
                                      fontSize: '1.02rem',
                                      lineHeight: 1.6,
                                      whiteSpace: 'pre-wrap',
                                    }}
                                  >
                                    {c.body}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 2: CHAPTER STATS */}
                    {tab === 'chapters' && (
                      <div className="mt-5 space-y-2.5">
                        {allChapterRows.map((row) => {
                          const barPct = Math.round((row.views / maxChapterViews) * 100);
                          const isDraftRow = row.status && row.status !== 'published';
                          return (
                            <div
                              key={row.key}
                              role="button"
                              tabIndex={0}
                              onClick={() => onOpenChapter(row.storyId, row.chapterId)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  onOpenChapter(row.storyId, row.chapterId);
                                }
                              }}
                              className="w-full text-left cursor-pointer"
                              style={{
                                border: '1px solid var(--rule)',
                                borderLeft: isDraftRow ? '3px solid var(--oxblood)' : '1px solid var(--rule)',
                                background: 'var(--paper-raised)',
                                padding: '0.85rem 1.05rem',
                              }}
                            >
                              <div className="flex flex-wrap items-baseline justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="ir-small-caps" style={{ color: 'var(--gold)' }}>
                                      {row.storyTitle} · Ch. {toRoman(row.chapterNumber)}
                                    </span>
                                    {isDraftRow && (
                                      <span className="ir-small-caps" style={{ color: 'var(--oxblood)' }}>
                                        Draft · Private{row.publishedAt ? ` (${row.publishedAt})` : ''}
                                      </span>
                                    )}
                                  </div>
                                  <p
                                    style={{
                                      margin: '0.15rem 0 0',
                                      fontFamily: 'var(--display)',
                                      fontSize: '1.22rem',
                                      color: 'var(--ink)',
                                    }}
                                  >
                                    {row.title}
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-4 ir-small-caps shrink-0">
                                  {isDraftRow ? (
                                    <>
                                      <span className="inline-flex items-center gap-1" style={{ color: 'var(--oxblood)' }}>
                                        <Eye className="w-3.5 h-3.5" />
                                        Read Draft
                                      </span>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setEditorTarget({
                                            storyId: row.storyId,
                                            chapterId: row.chapterId,
                                          });
                                          setTab('write');
                                        }}
                                        className="ir-section-link"
                                      >
                                        Edit
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <span className="inline-flex items-center gap-1.5">
                                        <BarChart3 className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
                                        {pluralize(row.views, 'view')}
                                      </span>
                                      <span>{pluralize(row.likes, 'like')}</span>
                                      <span>{pluralize(row.comments, 'note')}</span>
                                    </>
                                  )}
                                  <ArrowUpRight className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
                                </div>
                              </div>
                              {!isDraftRow && (
                                <div
                                  className="mt-2.5 h-1 w-full"
                                  style={{ background: 'var(--paper-sunk)' }}
                                >
                                  <div
                                    style={{
                                      width: `${barPct}%`,
                                      height: '100%',
                                      background: 'var(--gold)',
                                    }}
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* TAB 3: READERS & BLOCKED USERS */}
                    {tab === 'readers' && (
                      <div className="mt-5 space-y-6">
                        {state.blockedUsers.length > 0 && (
                          <div>
                            <h3 className="ir-small-caps mb-3" style={{ color: 'var(--oxblood)' }}>
                              Blocked Commenters ({state.blockedUsers.length})
                            </h3>
                            <div className="space-y-2">
                              {state.blockedUsers.map((b) => (
                                <div
                                  key={b.user_id}
                                  style={{
                                    border: '1px solid var(--oxblood)',
                                    background: 'var(--paper-raised)',
                                    padding: '0.75rem 1rem',
                                  }}
                                  className="flex items-center justify-between gap-3"
                                >
                                  <div>
                                    <strong style={{ color: 'var(--ink)' }}>{b.author_name}</strong>
                                    <span className="ir-small-caps block">
                                      Blocked {formatShortDate(b.created_at)} · {b.reason}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={(e) =>
                                      handleUnblockUser(e, b.user_id, b.author_name)
                                    }
                                    className="ir-btn ir-btn--ghost ir-btn--sm"
                                  >
                                    <UserCheck className="w-3.5 h-3.5" />
                                    <span>Unblock</span>
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div>
                          <h3 className="ir-small-caps mb-3">
                            Registered Readers ({filteredReaders.length})
                          </h3>
                          <div className="space-y-2">
                            {filteredReaders.map((p) => {
                              const isBlocked = blockedMap.has(p.id);
                              const notesCount = commentCountsByUser[p.id] || 0;
                              return (
                                <div
                                  key={p.id}
                                  style={{
                                    border: '1px solid var(--rule)',
                                    background: 'var(--paper-raised)',
                                    padding: '0.75rem 1rem',
                                  }}
                                  className="flex flex-wrap items-center justify-between gap-3"
                                >
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <strong
                                        style={{
                                          fontFamily: 'var(--display)',
                                          fontSize: '1.15rem',
                                          color: 'var(--ink)',
                                        }}
                                      >
                                        {p.pen_name}
                                      </strong>
                                      {p.id === user.id && (
                                        <span className="ir-small-caps" style={{ color: 'var(--gold)' }}>
                                          You (Author)
                                        </span>
                                      )}
                                      {isBlocked && (
                                        <span className="ir-small-caps" style={{ color: 'var(--oxblood)' }}>
                                          Blocked
                                        </span>
                                      )}
                                    </div>
                                    <span className="ir-small-caps block">
                                      Joined {formatShortDate(p.created_at)} · {pluralize(notesCount, 'note')}
                                    </span>
                                  </div>

                                  {p.id !== user.id && (
                                    isBlocked ? (
                                      <button
                                        type="button"
                                        onClick={(e) => handleUnblockUser(e, p.id, p.pen_name)}
                                        className="ir-btn ir-btn--ghost ir-btn--sm"
                                      >
                                        <UserCheck className="w-3.5 h-3.5" />
                                        <span>Unblock</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={(e) => handleBlockUser(e, p.id, p.pen_name)}
                                        className="ir-btn ir-btn--ghost ir-btn--sm"
                                        style={{ color: 'var(--oxblood)' }}
                                      >
                                        <Ban className="w-3.5 h-3.5" />
                                        <span>Block</span>
                                      </button>
                                    )
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TAB 4: SUBSCRIBERS */}
                    {tab === 'subscribers' && (
                      <div className="mt-5">
                        {filteredSubscribers.length === 0 ? (
                          <p style={{ color: 'var(--ink-muted)', fontStyle: 'italic' }}>
                            No newsletter subscribers found.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {filteredSubscribers.map((sub) => (
                              <div
                                key={sub.id}
                                style={{
                                  border: '1px solid var(--rule)',
                                  background: 'var(--paper-raised)',
                                  padding: '0.75rem 1rem',
                                }}
                                className="flex flex-wrap items-center justify-between gap-3"
                              >
                                <span className="break-all" style={{ color: 'var(--ink)', fontSize: '1rem' }}>
                                  {sub.email}
                                </span>
                                <span className="ir-small-caps">
                                  Subscribed {formatShortDate(sub.created_at)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
