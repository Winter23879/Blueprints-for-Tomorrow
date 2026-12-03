import React, { useRef } from 'react';
import {
  CheckCircle2,
  FolderOpen,
  Music,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { MOOD_LIST, MOOD_PROFILES } from '../audio/moodDetector';
import { soundEngine } from '../audio/soundEngine';

export default function MusicMixerModal({
  isOpen,
  onClose,
  audioStatus,
  activeMoodId,
  onPreviewMood,
}) {
  const fileInputRefs = useRef({});
  const activeMood = MOOD_PROFILES[activeMoodId] || MOOD_PROFILES.playful_morning;

  if (!isOpen) return null;

  const handleFilePick = (moodId, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    soundEngine.ensureContext();
    soundEngine.setCustomTrack(moodId, url, file.name);
    e.target.value = '';
  };

  const handleScanLocalFolder = async () => {
    soundEngine.ensureContext();
    for (const mood of MOOD_LIST) {
      try {
        const res = await fetch(mood.defaultPath, { method: 'HEAD' });
        if (res.ok) {
          soundEngine.setCustomTrack(mood.id, mood.defaultPath, `${mood.id}.mp3`);
        }
      } catch {
        // Ignore missing optional tracks
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950/95 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <Music className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-wide text-white">
                Adaptive Soundtrack & Custom Music Mixer
              </h2>
              <p className="text-xs text-slate-400">
                Auto-matches scene, characters & emotion — attach any local MP3/WAV/OGG song per mood
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Close music mixer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Status & Master Boost Volume */}
        <div className="grid gap-4 border-b border-white/10 bg-slate-900/70 px-6 py-4 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-black/30 p-3.5">
            <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-amber-300 uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              Active Auto-Detected Mood
            </div>
            <div className="mt-1 flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: activeMood.accent }}
              />
              <span className="text-sm font-semibold text-white">{activeMood.label}</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">{activeMood.feeling}</p>
            <p className="mt-1.5 text-[11px] text-emerald-300/90">
              Source: {audioStatus.activeSourceLabel}
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-black/30 p-3.5">
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-200">
                <span className="flex items-center gap-1.5">
                  <Volume2 className="h-4 w-4 text-amber-300" />
                  Master Music Loudness
                </span>
                <span className="font-mono text-amber-300">
                  {Math.round((audioStatus.volume || 0) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={150}
                step={2}
                value={Math.round((audioStatus.volume || 0) * 100)}
                onChange={(e) => {
                  soundEngine.ensureContext();
                  soundEngine.setVolume(Number(e.target.value) / 100);
                }}
                className="mt-2.5 w-full accent-amber-400"
              />
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400">
                Optional: drop MP3s in <code className="text-slate-200">public/assets/audio/</code>
              </span>
              <button
                type="button"
                onClick={handleScanLocalFolder}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-white/15"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Load Folder
              </button>
            </div>
          </div>
        </div>

        {/* Per-Mood Slots */}
        <div className="flex-1 space-y-3 overflow-y-auto px-6 py-4">
          {MOOD_LIST.map((mood) => {
            const custom = audioStatus.customTracks?.[mood.id];
            const isPlayingThis = audioStatus.currentBgm === mood.id;

            return (
              <div
                key={mood.id}
                className={`rounded-xl border p-4 transition ${
                  isPlayingThis
                    ? 'border-amber-400/50 bg-amber-500/10'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/20'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: mood.accent }}
                      />
                      <h3 className="text-sm font-semibold text-white">{mood.label}</h3>
                      {isPlayingThis && (
                        <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-amber-200 uppercase">
                          Playing
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-300">{mood.sceneTag}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      <span className="font-medium text-slate-300">Suggested songs: </span>
                      {mood.suggestions.join('  •  ')}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <input
                      ref={(el) => {
                        fileInputRefs.current[mood.id] = el;
                      }}
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => handleFilePick(mood.id, e)}
                    />

                    <button
                      type="button"
                      onClick={() => onPreviewMood(mood.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/15"
                    >
                      <Play className="h-3.5 w-3.5 text-amber-300" />
                      Preview
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRefs.current[mood.id]?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/90 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {custom ? 'Change Audio' : 'Attach MP3'}
                    </button>

                    {custom && (
                      <button
                        type="button"
                        onClick={() => soundEngine.clearCustomTrack(mood.id)}
                        title="Revert to built-in adaptive score"
                        className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-300 transition hover:bg-rose-500/20 hover:text-rose-200"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {custom && (
                  <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span className="truncate">Custom track loaded: {custom.name}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
