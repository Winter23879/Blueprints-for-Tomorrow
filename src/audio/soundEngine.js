// Adaptive Soundtrack & SFX Engine
// Combines a louder, Dynamics-Compressed 7-Mood Web Audio Synthesizer
// with per-mood Custom Audio Track (.mp3 / .wav / .ogg) crossfading.
// Supports optional YouTube mood tracks (user-configured; falls back to synth).

const YOUTUBE_MOODS = {
  // Paste YouTube video IDs per mood. Leave '' to use built-in synth/custom file.
  dawn_quiet: 'mPZkdNFkNps',        // rain ambience
  playful_morning: 'ljIQo1OHkTI',   // light acoustic morning
  warm_family: 'aeY9tY9vKgs',       // warm piano
  studio_tension: '1nBatlpsVj0',    // tense ambient
  studio_relief: 'lTRiuFIWV54',     // lofi chill
  bittersweet_empathy: 'aWIE0PX1uXk', // emotional piano
  sunlit_joy: '7NOSDKb0HlU',        // upbeat chill
  icu_heartbreak: '2OEL4P1Rz04',    // sad ambient piano
};

const TRACKS = {
  dawn_quiet: {
    tempoMs: 680,
    chords: [
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [146.83, 185.0, 220.0, 293.66],  // D6
    ],
    bass: [98.0, 82.41, 65.41, 73.42],
    melody: [587.33, 493.88, 440.0, 392.0, 440.0, 493.88, 392.0, 369.99],
    wave: 'sine',
    chordWave: 'sine',
    pulse: null,
    rain: true,
    rainLevel: 0.025,
    ecg: false,
  },
  playful_morning: {
    tempoMs: 390,
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 349.23], // Fmaj7
      [196.0, 246.94, 293.66, 392.0],  // G6
    ],
    bass: [130.81, 110.0, 87.31, 98.0],
    melody: [523.25, 659.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25],
    wave: 'triangle',
    chordWave: 'sine',
    pulse: 'shaker',
    rain: false,
    ecg: false,
  },
  warm_family: {
    tempoMs: 560,
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [233.08, 293.66, 349.23, 440.0], // Bbmaj7
      [196.0, 261.63, 329.63, 392.0],  // Csus/C
    ],
    bass: [87.31, 73.42, 116.54, 130.81],
    melody: [440.0, 523.25, 587.33, 523.25, 440.0, 392.0, 440.0, 349.23],
    wave: 'sine',
    chordWave: 'triangle',
    pulse: null,
    rain: false,
    ecg: false,
  },
  studio_tension: {
    tempoMs: 360,
    chords: [
      [164.81, 196.0, 246.94, 293.66], // Em7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [110.0, 130.81, 164.81, 246.94], // Am9
      [123.47, 164.81, 185.0, 246.94], // B7sus4
    ],
    bass: [82.41, 65.41, 55.0, 61.74],
    melody: [329.63, 392.0, 369.99, 329.63, 293.66, 329.63, 246.94, 293.66],
    wave: 'triangle',
    chordWave: 'sine',
    pulse: 'tick',
    rain: true,
    rainLevel: 0.05,
    ecg: false,
  },
  studio_relief: {
    tempoMs: 490,
    chords: [
      [146.83, 185.0, 220.0, 277.18],  // Dmaj7
      [123.47, 146.83, 185.0, 220.0],  // Bm7
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [220.0, 277.18, 329.63, 392.0],  // A7
    ],
    bass: [73.42, 61.74, 98.0, 110.0],
    melody: [554.37, 587.33, 659.25, 587.33, 493.88, 554.37, 440.0, 493.88],
    wave: 'sine',
    chordWave: 'triangle',
    pulse: 'soft_kick',
    rain: true,
    rainLevel: 0.036,
    ecg: false,
  },
  bittersweet_empathy: {
    tempoMs: 650,
    chords: [
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [196.0, 246.94, 293.66, 329.63], // G6
    ],
    bass: [110.0, 87.31, 65.41, 98.0],
    melody: [659.25, 587.33, 523.25, 440.0, 392.0, 440.0, 523.25, 493.88],
    wave: 'sine',
    chordWave: 'sine',
    pulse: null,
    rain: false,
    ecg: false,
  },
  sunlit_joy: {
    tempoMs: 370,
    chords: [
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [146.83, 185.0, 220.0, 277.18],  // Dmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
    ],
    bass: [98.0, 73.42, 82.41, 65.41],
    melody: [587.33, 739.99, 783.99, 659.25, 587.33, 659.25, 783.99, 880.0],
    wave: 'triangle',
    chordWave: 'triangle',
    pulse: 'soft_kick',
    rain: false,
    ecg: false,
  },
  icu_heartbreak: {
    tempoMs: 820,
    chords: [
      [130.81, 155.56, 196.0, 233.08], // Cm7
      [103.83, 130.81, 155.56, 196.0], // Abmaj7
      [87.31, 103.83, 130.81, 155.56], // Fm7
      [98.0, 130.81, 146.83, 196.0],   // Gsus4
    ],
    bass: [65.41, 51.91, 43.65, 49.0],
    melody: [392.0, 349.23, 311.13, 293.66, 261.63, 293.66, 311.13, 261.63],
    wave: 'sine',
    chordWave: 'sine',
    pulse: null,
    rain: false,
    ecg: true,
  },
};

const LEGACY_MAP = {
  morning_kitchen: 'playful_morning',
  rainy_studio: 'studio_relief',
  sunlit_cafe: 'sunlit_joy',
  icu_solemn: 'icu_heartbreak',
};

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.rainGain = null;
    this.rainSource = null;
    this.currentBgm = null;
    this.loopTimer = null;
    this.ecgTimer = null;
    this.step = 0;

    // Louder default master volume (0.0 -> 1.5 boost)
    this.volume = 0.88;
    this.muted = false;

    // Custom audio files mapped per moodId: { [moodId]: { url, name, isCustom } }
    this.customTracks = {};
    this.activeAudioEl = null;
    this.fadeInterval = null;
    this.listeners = new Set();

    // YouTube player (optional mood source)
    this.youtubePlayer = null;
    this.youtubeReady = false;
    this.youtubeReadyPromise = null;
    this.youtubeWantedVideoId = null;
    this.youtubeActive = false;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    const snapshot = this.getStatus();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  getStatus() {
    const activeCustom = this.currentBgm ? this.customTracks[this.currentBgm] || null : null;
    return {
      currentBgm: this.currentBgm,
      volume: this.volume,
      muted: this.muted,
      customTracks: { ...this.customTracks },
      activeSourceLabel: activeCustom ? activeCustom.name : 'Adaptive Built-in Score',
      isCustomPlaying: Boolean(activeCustom),
    };
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.22, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1.5, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.06
      );
    }
    if (this.activeAudioEl) {
      this.activeAudioEl.volume = this.muted ? 0 : Math.min(1, this.volume * 0.85);
    }
    if (this.youtubePlayer && this.youtubeReady) {
      try {
        this.youtubePlayer.setVolume(this.muted ? 0 : Math.round(Math.min(100, this.volume * 70)));
      } catch {
        // ignore
      }
    }
    this.notify();
  }

  setMuted(m) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        m ? 0 : this.volume,
        this.ctx.currentTime,
        0.06
      );
    }
    if (this.activeAudioEl) {
      this.activeAudioEl.volume = m ? 0 : Math.min(1, this.volume * 0.85);
    }
    if (this.youtubePlayer && this.youtubeReady) {
      try {
        if (m) this.youtubePlayer.mute?.();
        else {
          this.youtubePlayer.unMute?.();
          this.youtubePlayer.setVolume(Math.round(Math.min(100, this.volume * 70)));
        }
      } catch {
        // ignore
      }
    }
    this.notify();
  }

  setCustomTrack(moodId, url, name) {
    const resolved = LEGACY_MAP[moodId] || moodId;
    if (!TRACKS[resolved]) return;
    const prev = this.customTracks[resolved];
    if (prev?.objectUrl && prev.url !== url) {
      URL.revokeObjectURL(prev.url);
    }
    this.customTracks[resolved] = {
      url,
      name: name || `${resolved}.mp3`,
      objectUrl: url.startsWith('blob:'),
    };
    if (this.currentBgm === resolved) {
      const replay = resolved;
      this.currentBgm = null;
      this.playBgm(replay);
    } else {
      this.notify();
    }
  }

  clearCustomTrack(moodId) {
    const resolved = LEGACY_MAP[moodId] || moodId;
    const prev = this.customTracks[resolved];
    if (prev?.objectUrl) {
      URL.revokeObjectURL(prev.url);
    }
    delete this.customTracks[resolved];
    if (this.currentBgm === resolved) {
      const replay = resolved;
      this.currentBgm = null;
      this.playBgm(replay);
    } else {
      this.notify();
    }
  }

  startRainBed(level = 0.04) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.rainSource) {
      if (this.rainGain) {
        this.rainGain.gain.setTargetAtTime(level, ctx.currentTime, 0.35);
      }
      return;
    }

    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.028 * white) / 1.028;
      lastOut = data[i];
      data[i] *= 2.4;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1050;
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.value = level;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start();

    this.rainSource = noise;
    this.rainGain = gain;
  }

  stopRainBed() {
    if (this.rainSource) {
      try {
        this.rainSource.stop();
        this.rainSource.disconnect();
      } catch {
        // ignore stopped source
      }
      this.rainSource = null;
      this.rainGain = null;
    }
  }

  playTone(freq, durationSec, type = 'sine', peakGain = 0.09, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.04);
  }

  playPulse(kind) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !kind) return;
    const now = ctx.currentTime;

    if (kind === 'soft_kick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (kind === 'tick') {
      this.playTone(1750, 0.045, 'triangle', 0.035);
    } else if (kind === 'shaker') {
      this.playTone(980, 0.04, 'triangle', 0.028);
    }
  }

  ensureYoutubePlayer() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve(null);
    if (this.youtubePlayer && this.youtubeReady) return Promise.resolve(this.youtubePlayer);
    if (this.youtubeReadyPromise) return this.youtubeReadyPromise;

    this.youtubeReadyPromise = new Promise((resolve) => {
      const mountId = 'vn-yt-mood-player';
      let mount = document.getElementById(mountId);
      if (!mount) {
        mount = document.createElement('div');
        mount.id = mountId;
        mount.style.position = 'fixed';
        mount.style.width = '1px';
        mount.style.height = '1px';
        mount.style.opacity = '0';
        mount.style.pointerEvents = 'none';
        mount.style.left = '-9999px';
        mount.style.bottom = '0';
        document.body.appendChild(mount);
      }

      const createPlayer = () => {
        if (!window.YT || !window.YT.Player) return;
        this.youtubePlayer = new window.YT.Player(mountId, {
          width: '1',
          height: '1',
          videoId: this.youtubeWantedVideoId || '',
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0,
            playsinline: 1,
            loop: 1,
            playlist: this.youtubeWantedVideoId || '',
          },
          events: {
            onReady: () => {
              this.youtubeReady = true;
              try {
                this.youtubePlayer.setVolume(this.muted ? 0 : Math.round(Math.min(100, this.volume * 70)));
              } catch {
                // ignore
              }
              resolve(this.youtubePlayer);
            },
            onError: () => {
              // If YouTube fails, fall back to synth for current mood.
              this.youtubeActive = false;
              if (this.currentBgm) {
                this.startSynthForTrack(this.currentBgm);
                this.notify();
              }
              resolve(this.youtubePlayer);
            },
          },
        });
      };

      if (window.YT && window.YT.Player) {
        createPlayer();
        return;
      }

      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prev === 'function') prev();
        createPlayer();
      };

      const existing = document.querySelector('script[data-yt-iframe-api="true"]');
      if (!existing) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        tag.dataset.ytIframeApi = 'true';
        document.head.appendChild(tag);
      }
    });

    return this.youtubeReadyPromise;
  }

  playYoutubeMood(videoId, rainLevel = 0) {
    this.fadeOutCustomAudio();
    this.stopSynthLoops();
    if (rainLevel > 0) {
      this.startRainBed(rainLevel * 0.35);
    } else {
      this.stopRainBed();
    }
    this.youtubeWantedVideoId = videoId;
    this.youtubeActive = true;

    this.ensureYoutubePlayer().then((player) => {
      if (!player || !this.youtubeActive) return;
      try {
        player.setVolume(this.muted ? 0 : Math.round(Math.min(100, this.volume * 70)));
        if (typeof player.loadVideoById === 'function') {
          player.loadVideoById({ videoId, startSeconds: 0 });
        } else if (typeof player.cueVideoById === 'function') {
          player.cueVideoById(videoId);
          player.playVideo?.();
        }
        // Loop hint for single-video playback.
        if (typeof player.setLoop === 'function') player.setLoop(true);
      } catch {
        this.youtubeActive = false;
        if (this.currentBgm) this.startSynthForTrack(this.currentBgm);
      }
    });
  }

  stopYoutubeMood() {
    this.youtubeActive = false;
    this.youtubeWantedVideoId = null;
    if (this.youtubePlayer) {
      try {
        if (typeof this.youtubePlayer.pauseVideo === 'function') {
          this.youtubePlayer.pauseVideo();
        } else if (typeof this.youtubePlayer.stopVideo === 'function') {
          this.youtubePlayer.stopVideo();
        }
      } catch {
        // ignore
      }
    }
  }

  fadeOutCustomAudio() {
    if (this.fadeInterval) {
      clearInterval(this.fadeInterval);
      this.fadeInterval = null;
    }
    if (this.activeAudioEl) {
      const oldAudio = this.activeAudioEl;
      this.activeAudioEl = null;
      const startVol = oldAudio.volume;
      let step = 0;
      const fade = setInterval(() => {
        step += 1;
        oldAudio.volume = Math.max(0, startVol * (1 - step / 8));
        if (step >= 8) {
          clearInterval(fade);
          oldAudio.pause();
          oldAudio.src = '';
        }
      }, 45);
    }
  }

  playCustomAudio(trackObj, rainLevel = 0) {
    this.fadeOutCustomAudio();
    this.stopSynthLoops();
    this.stopYoutubeMood();
    if (rainLevel > 0) {
      this.startRainBed(rainLevel * 0.45);
    } else {
      this.stopRainBed();
    }

    const audio = new Audio(trackObj.url);
    audio.loop = true;
    audio.volume = 0;
    this.activeAudioEl = audio;

    const targetVol = this.muted ? 0 : Math.min(1, this.volume * 0.85);
    audio
      .play()
      .then(() => {
        let step = 0;
        this.fadeInterval = setInterval(() => {
          step += 1;
          if (!this.activeAudioEl || this.activeAudioEl !== audio) {
            clearInterval(this.fadeInterval);
            return;
          }
          const liveTarget = this.muted ? 0 : Math.min(1, this.volume * 0.85);
          audio.volume = Math.min(1, liveTarget * (step / 10));
          if (step >= 10) {
            clearInterval(this.fadeInterval);
            this.fadeInterval = null;
          }
        }, 60);
      })
      .catch(() => {
        // Autoplay or invalid file fallback to built-in synth
        this.activeAudioEl = null;
        if (this.currentBgm) {
          this.startSynthForTrack(this.currentBgm);
        }
      });

    // Respect current target volume immediately if needed
    if (targetVol === 0) audio.volume = 0;
  }

  stopSynthLoops() {
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.ecgTimer) {
      clearInterval(this.ecgTimer);
      this.ecgTimer = null;
    }
  }

  startSynthForTrack(resolvedId) {
    this.stopSynthLoops();
    this.stopYoutubeMood();
    const track = TRACKS[resolvedId] || TRACKS.playful_morning;
    this.step = 0;

    if (track.rain) {
      this.startRainBed(track.rainLevel || 0.04);
    } else {
      this.stopRainBed();
    }

    const tick = () => {
      if (this.muted) return;
      const chordIdx = Math.floor(this.step / 4) % track.chords.length;
      const chord = track.chords[chordIdx];

      if (this.step % 4 === 0) {
        const bassFreq = track.bass[chordIdx];
        if (bassFreq) {
          this.playTone(bassFreq, (track.tempoMs * 3.8) / 1000, 'sine', 0.13);
        }
        chord.forEach((f, idx) => {
          this.playTone(f, (track.tempoMs * 3.5) / 1000, track.chordWave, 0.07, idx * 0.025);
        });
      }

      if (track.pulse && this.step % 2 === 0) {
        this.playPulse(track.pulse);
      }

      const melFreq = track.melody[this.step % track.melody.length];
      if (melFreq && (this.step % 2 === 0 || resolvedId === 'playful_morning' || resolvedId === 'sunlit_joy')) {
        this.playTone(melFreq, (track.tempoMs * 1.45) / 1000, track.wave, 0.095, 0.05);
      }

      this.step += 1;
    };

    tick();
    this.loopTimer = setInterval(tick, track.tempoMs);

    if (track.ecg) {
      this.ecgTimer = setInterval(() => {
        if (this.muted) return;
        this.playTone(1046.5, 0.14, 'sine', 0.085);
      }, 2100);
    }
  }

  playBgm(trackId) {
    const resolvedId = LEGACY_MAP[trackId] || (TRACKS[trackId] ? trackId : 'playful_morning');
    if (this.currentBgm === resolvedId && (this.loopTimer || this.activeAudioEl || this.youtubeActive)) {
      return;
    }
    this.currentBgm = resolvedId;

    const custom = this.customTracks[resolvedId];
    const ytId = YOUTUBE_MOODS[resolvedId];
    const track = TRACKS[resolvedId];

    if (custom) {
      this.stopYoutubeMood();
      this.playCustomAudio(custom, track?.rain ? track.rainLevel : 0);
    } else if (ytId) {
      this.playYoutubeMood(ytId, track?.rain ? track.rainLevel : 0);
    } else {
      this.stopYoutubeMood();
      this.fadeOutCustomAudio();
      this.startSynthForTrack(resolvedId);
    }
    this.notify();
  }

  stopAll() {
    this.stopSynthLoops();
    this.fadeOutCustomAudio();
    this.stopYoutubeMood();
    this.stopRainBed();
    this.currentBgm = null;
    this.notify();
  }

  playSfx(kind) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (kind === 'click' || kind === 'advance') {
      this.playTone(720, 0.055, 'sine', 0.06);
    } else if (kind === 'whoosh') {
      this.playTone(250, 0.18, 'triangle', 0.11);
      this.playTone(430, 0.2, 'sine', 0.085, 0.05);
    } else if (kind === 'pop') {
      this.playTone(540, 0.08, 'sine', 0.11);
      this.playTone(810, 0.11, 'sine', 0.095, 0.05);
    } else if (kind === 'chime') {
      this.playTone(659.25, 0.24, 'sine', 0.11);
      this.playTone(987.77, 0.34, 'sine', 0.09, 0.08);
    } else if (kind === 'tension') {
      this.playTone(155.56, 0.45, 'triangle', 0.12);
      this.playTone(164.81, 0.48, 'sine', 0.10, 0.05);
    } else if (kind === 'rain_thunder' || kind === 'thunder') {
      this.playTone(74, 0.9, 'sawtooth', 0.08);
      this.playTone(58, 1.1, 'sine', 0.12, 0.06);
    } else if (kind === 'buzz') {
      this.playTone(190, 0.07, 'square', 0.05);
      this.playTone(215, 0.07, 'square', 0.05, 0.09);
      this.playTone(190, 0.07, 'square', 0.045, 0.24);
    } else if (kind === 'mug') {
      this.playTone(880, 0.07, 'triangle', 0.08);
      this.playTone(1174.66, 0.12, 'sine', 0.07, 0.04);
    } else if (kind === 'saucepan') {
      this.playTone(420, 0.14, 'triangle', 0.09);
      this.playTone(645, 0.22, 'sine', 0.06, 0.03);
    } else if (kind === 'ecg') {
      this.playTone(1046.5, 0.14, 'sine', 0.09);
    }
  }
}

export const soundEngine = new SoundEngine();
