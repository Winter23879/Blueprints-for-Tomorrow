import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookPlus,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FilePlus,
  PenLine,
  Save,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import { ChapterProseBody } from './ChapterProseBody';
import {
  deleteCmsChapter,
  deleteCmsStory,
  exportFullStoryBackup,
  fetchAdminChapterForEdit,
  fetchAdminCmsCatalog,
  upsertCmsChapter,
  upsertCmsStory,
  uploadStoryCover,
} from '../lib/storyCms';
import {
  computeParagraphStats,
  formatEditorialDate,
  paragraphsToPlainText,
  plainTextToParagraphs,
  slugifyStoryTitle,
} from '../lib/storyParser';
import { pluralize, toRoman } from '../lib/roman';

export function AdminCmsEditor({
  initialTarget = null,
  onCatalogChanged,
  onOpenChapter,
}) {
  const [catalog, setCatalog] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedStoryId, setSelectedStoryId] = useState('');
  const [selectedChapterId, setSelectedChapterId] = useState('');

  const [storySettingsOpen, setStorySettingsOpen] = useState(false);
  const [creatingStory, setCreatingStory] = useState(false);
  const [storyForm, setStoryForm] = useState({
    id: '',
    slug: '',
    title: '',
    author: 'Winter',
    kind: 'novel',
    status: 'Ongoing',
    language: 'English',
    tagsText: '',
    synopsis: '',
    coverUrl: '',
    isPublished: true,
    sortOrder: 10,
  });

  const [editorMode, setEditorMode] = useState('write'); // 'write' | 'preview'
  const [railFilter, setRailFilter] = useState('all'); // 'all' | 'draft'
  const [chapterLoading, setChapterLoading] = useState(false);
  const [chapterForm, setChapterForm] = useState({
    id: '',
    chapterNumber: 1,
    title: '',
    publishedAt: formatEditorialDate(),
    authorNote: '',
    bodyText: '',
    useDropCap: true,
    status: 'draft',
  });

  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [confirmDeleteCh, setConfirmDeleteCh] = useState(false);
  const [confirmDeleteStory, setConfirmDeleteStory] = useState(false);
  const [banner, setBanner] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const textareaRef = useRef(null);
  const coverInputRef = useRef(null);
  const editorSectionRef = useRef(null);

  const loadChapterIntoForm = async (story, chMeta) => {
    if (!story) return;
    setConfirmDeleteCh(false);
    setBanner('');
    setErrorMsg('');

    if (!chMeta) {
      const maxNum = (story.chapters || []).reduce(
        (m, c) => Math.max(m, Number(c.chapterNumber || c.number || 0)),
        0
      );
      const nextNum = maxNum + 1;
      setSelectedChapterId('');
      setChapterForm({
        id: `${story.id}-ch${nextNum}`,
        chapterNumber: nextNum,
        title: '',
        publishedAt: formatEditorialDate(),
        authorNote: '',
        bodyText: '',
        useDropCap: true,
        status: 'draft',
      });
      return;
    }

    setSelectedChapterId(chMeta.id);
    setChapterLoading(true);
    try {
      const full = await fetchAdminChapterForEdit(chMeta.id);
      const hasOpening = (full.paragraphs || []).some((p) => p?.type === 'opening');
      setChapterForm({
        id: full.id,
        chapterNumber: Number(full.chapterNumber || chMeta.chapterNumber || 1),
        title: full.title || '',
        publishedAt: full.publishedAt || formatEditorialDate(),
        authorNote: full.authorNote || '',
        bodyText: paragraphsToPlainText(full.paragraphs || []),
        useDropCap: hasOpening || story.kind !== 'poetry',
        status: full.status || 'draft',
      });
    } catch (err) {
      setErrorMsg(err.message || 'Could not load chapter text.');
    } finally {
      setChapterLoading(false);
    }
  };

  const syncStoryForm = (story) => {
    if (!story) return;
    setCreatingStory(false);
    setConfirmDeleteStory(false);
    setStoryForm({
      id: story.id,
      slug: story.slug,
      title: story.title,
      author: story.author || 'Winter',
      kind: story.kind || 'novel',
      status: story.status || 'Ongoing',
      language: story.language || 'English',
      tagsText: (story.tags || []).join(', '),
      synopsis: story.synopsis || '',
      coverUrl: story.coverUrl || '',
      isPublished: Boolean(story.isPublished),
      sortOrder: Number(story.sortOrder ?? 10),
    });
  };

  useEffect(() => {
    let cancelled = false;
    fetchAdminCmsCatalog()
      .then((stories) => {
        if (cancelled) return;
        setCatalog(stories);
        setLoaded(true);
        if (stories.length > 0) {
          const targetStory =
            (initialTarget?.storyId && stories.find((s) => s.id === initialTarget.storyId)) ||
            stories[0];
          setSelectedStoryId(targetStory.id);
          syncStoryForm(targetStory);
          const targetCh =
            (initialTarget?.chapterId &&
              targetStory.chapters.find((c) => c.id === initialTarget.chapterId)) ||
            targetStory.chapters[targetStory.chapters.length - 1] ||
            null;
          loadChapterIntoForm(targetStory, targetCh);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoaded(true);
          setErrorMsg(err.message || 'Could not load CMS catalog.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initialTarget?.storyId, initialTarget?.chapterId]);

  const activeStory = useMemo(
    () => catalog.find((s) => s.id === selectedStoryId) || null,
    [catalog, selectedStoryId]
  );

  const storyChapters = useMemo(() => (activeStory ? activeStory.chapters || [] : []), [activeStory]);
  const railDraftCount = useMemo(
    () => storyChapters.filter((c) => c.status && c.status !== 'published').length,
    [storyChapters]
  );
  const visibleRailChapters = useMemo(
    () =>
      railFilter === 'draft'
        ? storyChapters.filter((c) => c.status && c.status !== 'published')
        : storyChapters,
    [storyChapters, railFilter]
  );
  const currentChapterIdx = useMemo(
    () => storyChapters.findIndex((c) => c.id === selectedChapterId),
    [storyChapters, selectedChapterId]
  );
  const prevStoryChapter = currentChapterIdx > 0 ? storyChapters[currentChapterIdx - 1] : null;
  const nextStoryChapter =
    currentChapterIdx >= 0 && currentChapterIdx < storyChapters.length - 1
      ? storyChapters[currentChapterIdx + 1]
      : null;

  const jumpToEditorChapter = (targetCh) => {
    if (!activeStory || !targetCh) return;
    loadChapterIntoForm(activeStory, targetCh);
    requestAnimationFrame(() => {
      editorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const parsedParagraphs = useMemo(
    () => plainTextToParagraphs(chapterForm.bodyText, { useDropCap: chapterForm.useDropCap }),
    [chapterForm.bodyText, chapterForm.useDropCap]
  );

  const liveStats = useMemo(() => computeParagraphStats(parsedParagraphs), [parsedParagraphs]);

  const handleSelectStory = (storyId) => {
    const target = catalog.find((s) => s.id === storyId);
    if (!target) return;
    setSelectedStoryId(target.id);
    syncStoryForm(target);
    const latest = target.chapters[target.chapters.length - 1] || null;
    loadChapterIntoForm(target, latest);
  };

  const handleStartNewStory = () => {
    setCreatingStory(true);
    setStorySettingsOpen(true);
    setConfirmDeleteStory(false);
    setBanner('');
    setErrorMsg('');
    setStoryForm({
      id: '',
      slug: '',
      title: '',
      author: 'Winter',
      kind: 'poetry',
      status: 'Ongoing',
      language: 'English',
      tagsText: '',
      synopsis: '',
      coverUrl: '',
      isPublished: false,
      sortOrder: (catalog.length + 1) * 10,
    });
  };

  const handleSaveStory = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setBanner('');
    const title = storyForm.title.trim();
    const slug = slugifyStoryTitle(storyForm.slug || title);
    if (!title || !slug) {
      setErrorMsg('Please enter a story title and slug.');
      return;
    }
    const id = storyForm.id || slug;
    setSaving(true);
    try {
      const saved = await upsertCmsStory({
        id,
        slug,
        title,
        author: storyForm.author,
        kind: storyForm.kind,
        status: storyForm.status,
        language: storyForm.language,
        tags: storyForm.tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        synopsis: storyForm.synopsis,
        coverUrl: storyForm.coverUrl,
        isPublished: storyForm.isPublished,
        sortOrder: storyForm.sortOrder,
      });

      const refreshed = await fetchAdminCmsCatalog();
      setCatalog(refreshed);
      const updatedStory = refreshed.find((s) => s.id === saved.id) || { ...saved, chapters: [] };
      setSelectedStoryId(updatedStory.id);
      syncStoryForm(updatedStory);
      if (creatingStory) {
        loadChapterIntoForm(updatedStory, null);
      }
      setStorySettingsOpen(false);
      setBanner(`Saved "${updatedStory.title}".`);
      if (onCatalogChanged) onCatalogChanged();
    } catch (err) {
      setErrorMsg(err.message || 'Could not save story settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadCoverFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setErrorMsg('');
    try {
      const slug = slugifyStoryTitle(storyForm.slug || storyForm.title || 'story');
      const publicUrl = await uploadStoryCover(file, slug || 'cover');
      setStoryForm((f) => ({ ...f, coverUrl: publicUrl }));
      setBanner('Cover image uploaded. Click Save Story to apply.');
    } catch (err) {
      setErrorMsg(err.message || 'Could not upload cover image.');
    } finally {
      setUploadingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = '';
    }
  };

  const handleDeleteStory = async () => {
    if (!activeStory || activeStory.id === 'xyz') return;
    if (!confirmDeleteStory) {
      setConfirmDeleteStory(true);
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await deleteCmsStory(activeStory.id);
      const refreshed = await fetchAdminCmsCatalog();
      setCatalog(refreshed);
      setConfirmDeleteStory(false);
      setStorySettingsOpen(false);
      if (refreshed.length > 0) {
        setSelectedStoryId(refreshed[0].id);
        syncStoryForm(refreshed[0]);
        loadChapterIntoForm(refreshed[0], refreshed[0].chapters[0] || null);
      }
      setBanner(`Deleted "${activeStory.title}".`);
      if (onCatalogChanged) onCatalogChanged();
    } catch (err) {
      setErrorMsg(err.message || 'Could not delete story.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveChapter = async (targetStatus) => {
    if (!activeStory) return;
    setErrorMsg('');
    setBanner('');

    const title = chapterForm.title.trim();
    const num = Number(chapterForm.chapterNumber);
    if (!title) {
      setErrorMsg('Please enter a chapter or piece title.');
      return;
    }
    if (!Number.isFinite(num) || num <= 0) {
      setErrorMsg('Chapter number must be 1 or greater.');
      return;
    }
    if (parsedParagraphs.length === 0) {
      setErrorMsg('Please write or paste some content before saving.');
      return;
    }

    const chapterId = selectedChapterId || `${activeStory.id}-ch${num}`;
    setSaving(true);
    try {
      const savedMeta = await upsertCmsChapter({
        id: chapterId,
        storyId: activeStory.id,
        chapterNumber: num,
        title,
        publishedAt: chapterForm.publishedAt.trim() || formatEditorialDate(),
        authorNote: chapterForm.authorNote,
        paragraphs: parsedParagraphs,
        status: targetStatus,
      });

      const refreshed = await fetchAdminCmsCatalog();
      setCatalog(refreshed);
      setSelectedChapterId(savedMeta.id);
      setChapterForm((f) => ({ ...f, id: savedMeta.id, status: savedMeta.status }));
      setBanner(
        targetStatus === 'published'
          ? `Published ${activeStory.kind === 'poetry' ? 'Poem' : 'Chapter'} ${toRoman(num)}: "${title}".`
          : `Saved draft "${title}".`
      );
      if (onCatalogChanged) onCatalogChanged();
    } catch (err) {
      setErrorMsg(err.message || 'Could not save chapter.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteChapter = async () => {
    if (!selectedChapterId || !activeStory) return;
    if (!confirmDeleteCh) {
      setConfirmDeleteCh(true);
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await deleteCmsChapter(selectedChapterId);
      const refreshed = await fetchAdminCmsCatalog();
      setCatalog(refreshed);
      const updatedStory = refreshed.find((s) => s.id === activeStory.id);
      const nextCh = updatedStory?.chapters?.[updatedStory.chapters.length - 1] || null;
      await loadChapterIntoForm(updatedStory, nextCh);
      setBanner('Chapter deleted.');
      if (onCatalogChanged) onCatalogChanged();
    } catch (err) {
      setErrorMsg(err.message || 'Could not delete chapter.');
    } finally {
      setSaving(false);
      setConfirmDeleteCh(false);
    }
  };

  const handleInsertSnippet = (snippet) => {
    const el = textareaRef.current;
    const text = chapterForm.bodyText;
    if (!el) {
      setChapterForm((f) => ({
        ...f,
        bodyText: f.bodyText ? `${f.bodyText}\n\n${snippet}` : snippet,
      }));
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const prefix = start > 0 && text[start - 1] !== '\n' ? '\n\n' : '';
    const suffix = end < text.length && text[end] !== '\n' ? '\n\n' : '';
    const nextText = `${text.slice(0, start)}${prefix}${snippet}${suffix}${text.slice(end)}`;
    setChapterForm((f) => ({ ...f, bodyText: nextText }));
    requestAnimationFrame(() => {
      el.focus();
    });
  };

  const handleDownloadBackup = async () => {
    if (!activeStory) return;
    try {
      const backup = await exportFullStoryBackup(activeStory.id);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeStory.slug}-backup.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err.message || 'Could not export backup.');
    }
  };

  if (!loaded) {
    return (
      <p className="mt-5 italic" style={{ color: 'var(--ink-muted)' }}>
        Opening the writing desk…
      </p>
    );
  }

  const isPoetry = activeStory?.kind === 'poetry';
  const unitLabel = isPoetry ? 'Poem' : 'Chapter';

  return (
    <div className="mt-5 space-y-5">
      {/* Top Story Selector & Actions */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 pb-4"
        style={{ borderBottom: '1px solid var(--rule)' }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="cms-story-select" className="ir-small-caps">
            Book / Collection
          </label>
          <select
            id="cms-story-select"
            value={creatingStory ? '' : selectedStoryId}
            onChange={(e) => handleSelectStory(e.target.value)}
            className="ir-input"
            style={{ width: 'auto', minWidth: '14rem', padding: '0.45rem 0.75rem' }}
          >
            {catalog.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} ({s.isPublished ? s.status : 'Hidden Draft'})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              if (creatingStory && activeStory) {
                syncStoryForm(activeStory);
              }
              setStorySettingsOpen((v) => !v);
            }}
            className="ir-btn ir-btn--ghost ir-btn--sm"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{storySettingsOpen ? 'Hide Details' : 'Story Settings'}</span>
          </button>

          <button
            type="button"
            onClick={handleStartNewStory}
            className="ir-btn ir-btn--ghost ir-btn--sm"
            style={{ borderColor: 'var(--gold)', color: 'var(--gold)' }}
          >
            <BookPlus className="w-3.5 h-3.5" />
            <span>New Story / Poetry</span>
          </button>
        </div>

        {activeStory && !creatingStory && (
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="ir-btn ir-btn--ghost ir-btn--sm"
            title="Download a local JSON backup of all chapters in this story"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Backup JSON</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <p
          style={{
            margin: 0,
            padding: '0.65rem 0.9rem',
            border: '1px solid var(--oxblood)',
            color: 'var(--oxblood)',
          }}
        >
          {errorMsg}
        </p>
      )}
      {banner && (
        <p
          className="ir-small-caps"
          style={{
            margin: 0,
            padding: '0.6rem 0.9rem',
            border: '1px solid var(--gold)',
            background: 'var(--paper-raised)',
            color: 'var(--gold)',
          }}
        >
          {banner}
        </p>
      )}

      {/* Collapsible Story Metadata / New Story Form */}
      {storySettingsOpen && (
        <form
          onSubmit={handleSaveStory}
          style={{
            border: '1px solid var(--rule-strong)',
            background: 'var(--paper-raised)',
            padding: '1.25rem',
          }}
          className="space-y-4"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="ir-heading" style={{ fontSize: '1.45rem', margin: 0 }}>
              {creatingStory ? 'Create New Story or Poetry Collection' : `Settings · ${activeStory?.title}`}
            </h3>
            {!creatingStory && activeStory && activeStory.id !== 'xyz' && (
              <button
                type="button"
                onClick={handleDeleteStory}
                className="ir-section-link"
                style={{ color: 'var(--oxblood)' }}
              >
                {confirmDeleteStory ? 'Click again to confirm delete' : 'Delete Story'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="cms-story-title" className="ir-small-caps block mb-1">
                Title
              </label>
              <input
                id="cms-story-title"
                type="text"
                required
                value={storyForm.title}
                onChange={(e) => {
                  const nextTitle = e.target.value;
                  setStoryForm((f) => ({
                    ...f,
                    title: nextTitle,
                    slug: creatingStory ? slugifyStoryTitle(nextTitle) : f.slug,
                  }));
                }}
                placeholder="e.g. Monsoon Verses"
                className="ir-input"
              />
            </div>

            <div>
              <label htmlFor="cms-story-slug" className="ir-small-caps block mb-1">
                URL Slug
              </label>
              <input
                id="cms-story-slug"
                type="text"
                required
                disabled={!creatingStory && storyForm.id === 'xyz'}
                value={storyForm.slug}
                onChange={(e) =>
                  setStoryForm((f) => ({ ...f, slug: slugifyStoryTitle(e.target.value) }))
                }
                placeholder="monsoon-verses"
                className="ir-input"
              />
            </div>

            <div>
              <label htmlFor="cms-story-kind" className="ir-small-caps block mb-1">
                Format
              </label>
              <select
                id="cms-story-kind"
                value={storyForm.kind}
                onChange={(e) => setStoryForm((f) => ({ ...f, kind: e.target.value }))}
                className="ir-input"
              >
                <option value="novel">Serial Novel</option>
                <option value="short-fiction">Short Stories</option>
                <option value="poetry">Poetry Collection</option>
              </select>
            </div>

            <div>
              <label htmlFor="cms-story-status" className="ir-small-caps block mb-1">
                Status
              </label>
              <select
                id="cms-story-status"
                value={storyForm.status}
                onChange={(e) => setStoryForm((f) => ({ ...f, status: e.target.value }))}
                className="ir-input"
              >
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cms-story-lang" className="ir-small-caps block mb-1">
                Language Note
              </label>
              <input
                id="cms-story-lang"
                type="text"
                value={storyForm.language}
                onChange={(e) => setStoryForm((f) => ({ ...f, language: e.target.value }))}
                placeholder="English · Hinglish Dialogue"
                className="ir-input"
              />
            </div>
            <div>
              <label htmlFor="cms-story-tags" className="ir-small-caps block mb-1">
                Tags (comma separated)
              </label>
              <input
                id="cms-story-tags"
                type="text"
                value={storyForm.tagsText}
                onChange={(e) => setStoryForm((f) => ({ ...f, tagsText: e.target.value }))}
                placeholder="Poetry, Chennai, Monsoon"
                className="ir-input"
              />
            </div>
          </div>

          <div>
            <label htmlFor="cms-story-synopsis" className="ir-small-caps block mb-1">
              Synopsis / Blurb
            </label>
            <textarea
              id="cms-story-synopsis"
              rows={2}
              value={storyForm.synopsis}
              onChange={(e) => setStoryForm((f) => ({ ...f, synopsis: e.target.value }))}
              placeholder="A brief book-jacket note shown on the library and cover page."
              className="ir-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label htmlFor="cms-story-cover" className="ir-small-caps block mb-1">
                Cover Image URL (or upload)
              </label>
              <input
                id="cms-story-cover"
                type="text"
                value={storyForm.coverUrl}
                onChange={(e) => setStoryForm((f) => ({ ...f, coverUrl: e.target.value }))}
                placeholder="Leave blank for typographic cover"
                className="ir-input"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={coverInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadCoverFile}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingCover}
                onClick={() => coverInputRef.current?.click()}
                className="ir-btn ir-btn--ghost ir-btn--sm"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingCover ? 'Uploading…' : 'Upload Cover'}</span>
              </button>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={storyForm.isPublished}
                  onChange={(e) =>
                    setStoryForm((f) => ({ ...f, isPublished: e.target.checked }))
                  }
                />
                <span className="ir-small-caps">Visible on public library</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setStorySettingsOpen(false);
                if (activeStory) syncStoryForm(activeStory);
              }}
              className="ir-btn ir-btn--ghost ir-btn--sm"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="ir-btn ir-btn--solid ir-btn--sm">
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving…' : 'Save Story'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Main Two-Column Chapter / Poem Desk */}
      {activeStory && !creatingStory && (
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5 items-start">
          {/* Chapter List Rail */}
          <aside
            style={{
              border: '1px solid var(--rule)',
              background: 'var(--paper-raised)',
              padding: '0.9rem',
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="ir-small-caps">
                {pluralize(activeStory.chapters.length, unitLabel)}
              </span>
              <button
                type="button"
                onClick={() => loadChapterIntoForm(activeStory, null)}
                className="ir-btn ir-btn--solid ir-btn--sm"
                style={{ padding: '0.32rem 0.65rem' }}
              >
                <FilePlus className="w-3.5 h-3.5" />
                <span>New {unitLabel}</span>
              </button>
            </div>

            {railDraftCount > 0 && (
              <div className="flex items-center gap-1.5 mb-2.5">
                <button
                  type="button"
                  onClick={() => setRailFilter('all')}
                  className={`ir-btn ir-btn--sm flex-1 ${
                    railFilter === 'all' ? 'ir-btn--solid' : 'ir-btn--ghost'
                  }`}
                  style={{ padding: '0.28rem 0.45rem' }}
                >
                  All ({storyChapters.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRailFilter('draft')}
                  className={`ir-btn ir-btn--sm flex-1 ${
                    railFilter === 'draft' ? 'ir-btn--solid' : 'ir-btn--ghost'
                  }`}
                  style={{
                    padding: '0.28rem 0.45rem',
                    borderColor: railFilter === 'draft' ? 'var(--oxblood)' : undefined,
                    color: railFilter !== 'draft' ? 'var(--oxblood)' : undefined,
                  }}
                >
                  Drafts ({railDraftCount})
                </button>
              </div>
            )}

            <div className="space-y-1.5 max-h-[460px] overflow-y-auto ir-thin-scroll pr-1">
              {visibleRailChapters.length === 0 ? (
                <p style={{ color: 'var(--ink-muted)', fontStyle: 'italic', margin: 0 }}>
                  No {unitLabel.toLowerCase()}s here.
                </p>
              ) : (
                visibleRailChapters.map((ch) => {
                  const isActive = selectedChapterId === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => loadChapterIntoForm(activeStory, ch)}
                      className="w-full text-left cursor-pointer transition"
                      style={{
                        border: `1px solid ${isActive ? 'var(--gold)' : 'transparent'}`,
                        background: isActive ? 'var(--paper)' : 'transparent',
                        padding: '0.5rem 0.65rem',
                      }}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className="truncate"
                          style={{
                            fontFamily: 'var(--display)',
                            fontSize: '1.05rem',
                            fontWeight: isActive ? 600 : 500,
                            color: 'var(--ink)',
                          }}
                        >
                          {Number(ch.chapterNumber || ch.number)}. {ch.title}
                        </span>
                        {ch.status !== 'published' && (
                          <span className="ir-small-caps shrink-0" style={{ color: 'var(--oxblood)' }}>
                            Draft
                          </span>
                        )}
                      </div>
                      <span className="ir-small-caps block">
                        {Number(ch.wordCount || 0).toLocaleString()} words
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Writing & Live Preview Surface */}
          <section
            ref={editorSectionRef}
            style={{
              border: '1px solid var(--rule)',
              background: 'var(--paper-raised)',
              padding: '1.25rem',
            }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditorMode('write')}
                  className={`ir-btn ir-btn--sm ${
                    editorMode === 'write' ? 'ir-btn--solid' : 'ir-btn--ghost'
                  }`}
                >
                  <PenLine className="w-3.5 h-3.5" />
                  <span>Write</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode('preview')}
                  className={`ir-btn ir-btn--sm ${
                    editorMode === 'preview' ? 'ir-btn--solid' : 'ir-btn--ghost'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Reader Preview</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {currentChapterIdx >= 0 && (
                  <div className="flex items-center gap-1.5 mr-1">
                    <button
                      type="button"
                      disabled={!prevStoryChapter || chapterLoading}
                      onClick={() => jumpToEditorChapter(prevStoryChapter)}
                      className="ir-icon-btn ir-icon-btn--bordered"
                      style={{ opacity: prevStoryChapter ? 1 : 0.4 }}
                      title={
                        prevStoryChapter
                          ? `Previous: ${prevStoryChapter.title}`
                          : 'No previous chapter'
                      }
                      aria-label="Previous chapter"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      disabled={!nextStoryChapter || chapterLoading}
                      onClick={() => jumpToEditorChapter(nextStoryChapter)}
                      className="ir-icon-btn ir-icon-btn--bordered"
                      style={{ opacity: nextStoryChapter ? 1 : 0.4 }}
                      title={
                        nextStoryChapter ? `Next: ${nextStoryChapter.title}` : 'No next chapter'
                      }
                      aria-label="Next chapter"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <span className="ir-small-caps">
                  Status:{' '}
                  <strong
                    style={{
                      color: chapterForm.status === 'published' ? 'var(--gold)' : 'var(--oxblood)',
                    }}
                  >
                    {selectedChapterId ? chapterForm.status : 'Unsaved New'}
                  </strong>
                </span>
                {selectedChapterId && onOpenChapter && (
                  <button
                    type="button"
                    onClick={() => onOpenChapter(activeStory.id, selectedChapterId)}
                    className="ir-section-link inline-flex items-center gap-1"
                  >
                    <span>{chapterForm.status === 'published' ? 'Open Live' : 'Read Draft'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {chapterLoading ? (
              <p className="py-12 text-center italic" style={{ color: 'var(--ink-muted)' }}>
                Loading {unitLabel.toLowerCase()}…
              </p>
            ) : editorMode === 'write' ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-[90px_1fr_170px] gap-3">
                  <div>
                    <label htmlFor="cms-ch-num" className="ir-small-caps block mb-1">
                      No.
                    </label>
                    <input
                      id="cms-ch-num"
                      type="number"
                      min={1}
                      value={chapterForm.chapterNumber}
                      onChange={(e) =>
                        setChapterForm((f) => ({ ...f, chapterNumber: e.target.value }))
                      }
                      className="ir-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="cms-ch-title" className="ir-small-caps block mb-1">
                      {unitLabel} Title
                    </label>
                    <input
                      id="cms-ch-title"
                      type="text"
                      value={chapterForm.title}
                      onChange={(e) =>
                        setChapterForm((f) => ({ ...f, title: e.target.value }))
                      }
                      placeholder={isPoetry ? 'e.g. Rain on Tiled Roofs' : 'e.g. Old Verandah'}
                      className="ir-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="cms-ch-date" className="ir-small-caps block mb-1">
                      Published Date
                    </label>
                    <input
                      id="cms-ch-date"
                      type="text"
                      value={chapterForm.publishedAt}
                      onChange={(e) =>
                        setChapterForm((f) => ({ ...f, publishedAt: e.target.value }))
                      }
                      placeholder="10 December 2026"
                      className="ir-input"
                    />
                  </div>
                </div>

                {/* Quick Formatting Snippets */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleInsertSnippet('***')}
                      className="ir-btn ir-btn--ghost ir-btn--sm"
                      style={{ padding: '0.28rem 0.6rem' }}
                    >
                      + Scene Break (***)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInsertSnippet('> Inner monologue line')}
                      className="ir-btn ir-btn--ghost ir-btn--sm"
                      style={{ padding: '0.28rem 0.6rem' }}
                    >
                      + Monologue (&gt;)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInsertSnippet('~\nFirst line of verse\nSecond line\n~')}
                      className="ir-btn ir-btn--ghost ir-btn--sm"
                      style={{ padding: '0.28rem 0.6rem' }}
                    >
                      + Verse / Lyric (~)
                    </button>
                  </div>

                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chapterForm.useDropCap}
                      onChange={(e) =>
                        setChapterForm((f) => ({ ...f, useDropCap: e.target.checked }))
                      }
                    />
                    <span className="ir-small-caps">Drop cap opening</span>
                  </label>
                </div>

                <div>
                  <label htmlFor="cms-ch-body" className="sr-only">
                    Chapter Content
                  </label>
                  <textarea
                    ref={textareaRef}
                    id="cms-ch-body"
                    rows={16}
                    value={chapterForm.bodyText}
                    onChange={(e) =>
                      setChapterForm((f) => ({ ...f, bodyText: e.target.value }))
                    }
                    placeholder="Write or paste your chapter here. Separate paragraphs with a blank line..."
                    className="ir-input w-full"
                    style={{
                      fontFamily: 'var(--serif)',
                      fontSize: '1.1rem',
                      lineHeight: 1.72,
                      padding: '1rem 1.1rem',
                      background: 'var(--paper)',
                      minHeight: '340px',
                    }}
                  />
                  <p className="ir-small-caps mt-1.5" style={{ margin: '0.4rem 0 0' }}>
                    Blank line = paragraph · *** = scene break · &gt; = monologue · ~ ... ~ = verse · ((...)) = quiet thought · “Hinglish quotes” italicise automatically
                  </p>
                </div>

                <div>
                  <label htmlFor="cms-ch-note" className="ir-small-caps block mb-1">
                    Author&apos;s Note (optional, shown below chapter)
                  </label>
                  <input
                    id="cms-ch-note"
                    type="text"
                    value={chapterForm.authorNote}
                    onChange={(e) =>
                      setChapterForm((f) => ({ ...f, authorNote: e.target.value }))
                    }
                    placeholder="Optional note to readers"
                    className="ir-input"
                  />
                </div>
              </>
            ) : (
              /* Reader Live Preview */
              <div
                style={{
                  border: '1px solid var(--rule)',
                  background: 'var(--paper)',
                  padding: '2rem clamp(1rem, 4vw, 3rem)',
                }}
              >
                <div className="ir-chapter" style={{ maxWidth: 'var(--measure)', marginInline: 'auto' }}>
                  <header className="ir-chapter-head">
                    <p className="ir-eyebrow">
                      {unitLabel} {String(chapterForm.chapterNumber || 1).padStart(2, '0')}
                    </p>
                    <h1>{chapterForm.title || 'Untitled'}</h1>
                    <div className="ir-chapter-head__meta">
                      <span>{activeStory.title}</span>
                      <span>·</span>
                      <span>by {activeStory.author}</span>
                      {chapterForm.publishedAt && (
                        <>
                          <span>·</span>
                          <span>{chapterForm.publishedAt}</span>
                        </>
                      )}
                      <span>·</span>
                      <span>{liveStats.readMins} minute read</span>
                    </div>
                    <div className="ir-ornament" aria-hidden="true">
                      ❦
                    </div>
                  </header>

                  {parsedParagraphs.length === 0 ? (
                    <p className="italic text-center" style={{ color: 'var(--ink-muted)' }}>
                      Nothing written yet.
                    </p>
                  ) : (
                    <ChapterProseBody
                      paragraphs={parsedParagraphs}
                      readSize={1.22}
                      preserveVerseBreaks={isPoetry}
                    />
                  )}

                  {chapterForm.authorNote && (
                    <aside className="ir-author-note">
                      <span className="ir-small-caps" style={{ color: 'var(--gold)' }}>
                        Author’s Note
                      </span>
                      <p style={{ margin: '0.45rem 0 0', color: 'var(--ink-soft)' }}>
                        {chapterForm.authorNote}
                      </p>
                    </aside>
                  )}

                  {currentChapterIdx >= 0 && (
                    <nav className="ir-chapter-nav" aria-label="Preview chapter navigation">
                      <button
                        type="button"
                        disabled={!prevStoryChapter || chapterLoading}
                        onClick={() => jumpToEditorChapter(prevStoryChapter)}
                      >
                        <span className="ir-dir">← Previous</span>
                        <span className="ir-t">
                          {prevStoryChapter
                            ? `${toRoman(Number(prevStoryChapter.chapterNumber || prevStoryChapter.number))} — ${prevStoryChapter.title}`
                            : `Beginning of the ${isPoetry ? 'collection' : 'work'}`}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="ir-next"
                        disabled={!nextStoryChapter || chapterLoading}
                        onClick={() => jumpToEditorChapter(nextStoryChapter)}
                      >
                        <span className="ir-dir">
                          Next{nextStoryChapter?.status && nextStoryChapter.status !== 'published' ? ' (Draft)' : ''} →
                        </span>
                        <span className="ir-t">
                          {nextStoryChapter
                            ? `${toRoman(Number(nextStoryChapter.chapterNumber || nextStoryChapter.number))} — ${nextStoryChapter.title}`
                            : `End of current ${unitLabel.toLowerCase()}s`}
                        </span>
                      </button>
                    </nav>
                  )}
                </div>
              </div>
            )}

            {/* Footer Save / Publish / Delete */}
            <div
              className="flex flex-wrap items-center justify-between gap-3 pt-3"
              style={{ borderTop: '1px solid var(--rule)' }}
            >
              <span className="ir-small-caps">
                {liveStats.wordCount.toLocaleString()} words · {liveStats.readMins} min read
              </span>

              <div className="flex flex-wrap items-center gap-2.5">
                {selectedChapterId && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDeleteChapter}
                    className="ir-btn ir-btn--ghost ir-btn--sm"
                    style={{ color: 'var(--oxblood)', borderColor: confirmDeleteCh ? 'var(--oxblood)' : undefined }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{confirmDeleteCh ? 'Confirm Delete' : 'Delete'}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveChapter('draft')}
                  className="ir-btn ir-btn--ghost ir-btn--sm"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving…' : 'Save Draft'}</span>
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveChapter('published')}
                  className="ir-btn ir-btn--solid ir-btn--sm"
                >
                  <span>
                    {saving
                      ? 'Publishing…'
                      : chapterForm.status === 'published'
                      ? 'Update Published'
                      : `Publish ${unitLabel}`}
                  </span>
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
