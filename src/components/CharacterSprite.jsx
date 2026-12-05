import React, { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { CHARACTER_ROSTER } from '../data/storyChapters';

const AI_ANIME_CUTOUTS = {
  maya: '/assets/chars/maya.png',
  raj: '/assets/chars/raj.png',
  leo: '/assets/chars/leo.png',
  mom: '/assets/chars/mom.png',
  priya: '/assets/chars/priya.png',
  verma: '/assets/chars/verma.png',
};

/**
 * Transparent cel-shaded anime SVG bust (no box/background fill) so vector characters
 * blend onto the scene identically to transparent PNG cutouts.
 */
function AnimeCutoutSvg({ charId, expression, isInjured, isCrying, isHappy, isTired }) {
  const palettes = {
    maya: { skin: '#dfb191', skinShade: '#bd8562', hair: '#1d1f2b', hairHi: '#3d4259', outfit: '#5f6c7b', outfitShade: '#3e4854' },
    raj: { skin: '#d8a27e', skinShade: '#b87d58', hair: '#475569', hairHi: '#94a3b8', outfit: '#bfdbfe', outfitShade: '#93c5fd' },
    leo: { skin: '#e0ad8c', skinShade: '#be835f', hair: '#1e202b', hairHi: '#424761', outfit: '#3f6212', outfitShade: '#283f0b' },
    mom: { skin: '#dca887', skinShade: '#b87e5c', hair: '#231f2a', hairHi: '#4c445c', outfit: '#be7b8d', outfitShade: '#965768' },
    priya: { skin: '#d59d78', skinShade: '#b27550', hair: '#1b1822', hairHi: '#453e59', outfit: '#a78bfa', outfitShade: '#7c3aed' },
    aarav: { skin: '#d9aa89', skinShade: '#b57d5a', hair: '#181a24', hairHi: '#3d455e', outfit: '#283548', outfitShade: '#151d29' },
    verma: { skin: '#d19a76', skinShade: '#ac714c', hair: '#3f4756', hairHi: '#9ca3af', outfit: '#1f242e', outfitShade: '#101319' },
  };
  const pal = palettes[charId] || palettes.aarav;
  const eyeColor = charId === 'verma' ? '#2c3545' : '#4a2b1c';
  const uid = `sv-${charId}`;

  return (
    <svg viewBox="10 38 300 415" className="h-full w-auto max-w-none drop-shadow-[0_18px_36px_rgba(0,0,0,0.7)]">
      <defs>
        <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={pal.skin} />
          <stop offset="100%" stopColor={pal.skinShade} />
        </linearGradient>
        <linearGradient id={`${uid}-outfit`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={isInjured ? '#bae6fd' : pal.outfit} />
          <stop offset="100%" stopColor={isInjured ? '#7dd3fc' : pal.outfitShade} />
        </linearGradient>
        <linearGradient id={`${uid}-hair`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={pal.hairHi} stopOpacity="0.45" />
          <stop offset="35%" stopColor={pal.hair} />
          <stop offset="100%" stopColor="#0f1118" />
        </linearGradient>
        <linearGradient id={`${uid}-lens`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.06" />
        </linearGradient>
      </defs>

      {/* Back Hair Volume */}
      {charId === 'aarav' && (
        <path d="M104 128 Q90 176 104 226 L216 226 Q230 176 216 128 Z" fill="#12141c" />
      )}
      {charId === 'verma' && (
        <path d="M108 118 Q102 162 110 202 L210 202 Q218 162 212 118 Z" fill="#2b313d" />
      )}

      {/* Aarav Slouched Hooded Back Collar */}
      {charId === 'aarav' && (
        <path
          d="M84 236 C68 242, 62 278, 80 302 L240 302 C258 278, 252 242, 236 236 C214 256, 188 264, 160 264 C132 264, 106 256, 84 236 Z"
          fill="#1b2433"
          stroke="#0c1018"
          strokeWidth="2.2"
        />
      )}

      {/* Shoulders & Torso */}
      <path
        d={
          charId === 'verma'
            ? 'M26 453 C34 302, 82 262, 160 262 C238 262, 286 302, 294 453 Z'
            : 'M22 453 C30 296, 78 264, 160 264 C242 264, 290 296, 298 453 Z'
        }
        fill={`url(#${uid}-outfit)`}
        stroke="#0c0f16"
        strokeWidth="2.4"
      />

      {/* Rim light along left shoulder edge */}
      <path
        d="M36 440 C44 316, 82 276, 128 268"
        fill="none"
        stroke="rgba(226, 232, 240, 0.22)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Wardrobe Folds & Details */}
      {charId === 'aarav' ? (
        <>
          {/* Hoodie front folded hood & drawstrings */}
          <path
            d="M104 252 Q160 304 216 252 C228 276, 224 298, 206 312 Q160 326 114 312 C96 298, 92 276, 104 252 Z"
            fill="#222d3d"
            stroke="#0e141f"
            strokeWidth="2.2"
          />
          <path d="M126 270 Q160 296 194 270" fill="none" stroke="#101622" strokeWidth="3" />
          {/* Left & Right sleeve/torso fabric creases */}
          <path d="M68 326 Q86 382 78 450" fill="none" stroke="#0d121c" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M252 326 Q234 382 242 450" fill="none" stroke="#0d121c" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M110 355 Q138 366 152 362" fill="none" stroke="rgba(0,0,0,0.28)" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M210 355 Q182 366 168 362" fill="none" stroke="rgba(0,0,0,0.28)" strokeWidth="2.4" strokeLinecap="round" />
          {/* White hoodie drawstrings */}
          <path d="M142 292 Q137 338 140 368" fill="none" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
          <path d="M178 292 Q183 338 180 368" fill="none" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
          <circle cx="140" cy="370" r="2.6" fill="#94a3b8" />
          <circle cx="180" cy="370" r="2.6" fill="#94a3b8" />
        </>
      ) : (
        <>
          {/* Prof. Verma crisp charcoal blazer over high-neck turtleneck & shirt collar */}
          <polygon points="122,258 198,258 160,368" fill="#cbd5e1" stroke="#1e293b" strokeWidth="1.8" />
          {/* Dark tie / collar */}
          <polygon points="151,264 169,264 166,350 160,364 154,350" fill="#1e293b" />
          {/* Structured Tweed Blazer Lapels */}
          <path
            d="M118 258 L98 312 L116 320 L106 344 L160 402 L126 258 Z"
            fill="#141820"
            stroke="#090b10"
            strokeWidth="2"
          />
          <path
            d="M202 258 L222 312 L204 320 L214 344 L160 402 L194 258 Z"
            fill="#141820"
            stroke="#090b10"
            strokeWidth="2"
          />
          <line x1="160" y1="398" x2="160" y2="453" stroke="#090b10" strokeWidth="2.4" />
          <circle cx="166" cy="422" r="3.4" fill="#334155" stroke="#090b10" strokeWidth="1.2" />
          <path d="M74 320 Q92 385 84 453" fill="none" stroke="rgba(0,0,0,0.38)" strokeWidth="3.2" />
          <path d="M246 320 Q228 385 236 453" fill="none" stroke="rgba(0,0,0,0.38)" strokeWidth="3.2" />
        </>
      )}

      {/* Neck & Collarbone Anatomy Shading */}
      <path d="M139 208 L139 266 Q160 282 181 266 L181 208 Z" fill={`url(#${uid}-skin)`} stroke="#231712" strokeWidth="1.8" />
      <path d="M140 214 Q160 242 180 214 L180 208 L140 208 Z" fill="rgba(75, 40, 24, 0.34)" />
      <path d="M146 254 Q160 264 174 254" fill="none" stroke={pal.skinShade} strokeWidth="1.8" strokeLinecap="round" />

      {/* Ears with Inner Shadow */}
      <ellipse cx="106" cy="166" rx="8.5" ry="16" fill={pal.skin} stroke="#231712" strokeWidth="1.8" />
      <path d="M104 158 Q108 166 105 174" fill="none" stroke={pal.skinShade} strokeWidth="1.6" />
      <ellipse cx="214" cy="166" rx="8.5" ry="16" fill={pal.skin} stroke="#231712" strokeWidth="1.8" />
      <path d="M216 158 Q212 166 215 174" fill="none" stroke={pal.skinShade} strokeWidth="1.6" />

      {/* Crisp Anime Jawline & Cheek Contour */}
      <path
        d={
          charId === 'verma'
            ? 'M107 134 C107 82, 213 82, 213 134 C213 176, 198 206, 160 222 C122 206, 107 176, 107 134 Z'
            : 'M108 138 C108 86, 212 86, 212 138 C212 182, 192 214, 160 224 C128 214, 108 182, 108 138 Z'
        }
        fill={`url(#${uid}-skin)`}
        stroke="#231712"
        strokeWidth="2"
      />
      {/* Left Cheek Rim Light & Right Jaw Shading */}
      <path d="M113 176 Q132 208 160 220" fill="none" stroke="rgba(255,235,220,0.3)" strokeWidth="2" strokeLinecap="round" />
      <path d="M158 162 L155 175 L161 177" fill="none" stroke={pal.skinShade} strokeWidth="2.1" strokeLinecap="round" />

      {/* Subtle Character Age / Tired Details */}
      {charId === 'aarav' && (
        <>
          <path d="M121 169 Q133 175 144 169" fill="none" stroke="#855243" strokeWidth="1.8" opacity="0.65" />
          <path d="M176 169 Q187 175 199 169" fill="none" stroke="#855243" strokeWidth="1.8" opacity="0.65" />
        </>
      )}
      {charId === 'verma' && (
        <>
          {/* Nasolabial stern lines & brow crease */}
          <path d="M156 135 L156 144" fill="none" stroke={pal.skinShade} strokeWidth="1.6" opacity="0.7" />
          <path d="M164 135 L164 144" fill="none" stroke={pal.skinShade} strokeWidth="1.6" opacity="0.7" />
          <path d="M136 181 Q132 192 135 200" fill="none" stroke={pal.skinShade} strokeWidth="1.5" opacity="0.55" />
          <path d="M184 181 Q188 192 185 200" fill="none" stroke={pal.skinShade} strokeWidth="1.5" opacity="0.55" />
        </>
      )}

      {/* Multi-layered Anime Eyes */}
      {isInjured ? (
        <>
          <path d="M120 158 Q133 164 145 158" fill="none" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
          <path d="M175 158 Q187 164 200 158" fill="none" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : expression === 'laughing' || expression === 'beaming' ? (
        <>
          <path d="M120 158 Q133 147 145 158" fill="none" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M175 158 Q187 147 200 158" fill="none" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          {/* Left Eye */}
          <ellipse cx="133" cy="157" rx="11.5" ry={isTired ? 7.2 : 8.8} fill="#f8fafc" />
          <circle cx="134" cy="157" r={isTired ? 6.2 : 7.2} fill={eyeColor} />
          <circle cx="134" cy="158" r="3.4" fill="#090d14" />
          <circle cx="130" cy="154" r="2.4" fill="#ffffff" />
          <circle cx="137" cy="160" r="1.2" fill="#ffffff" opacity="0.75" />
          <path d="M119 152 Q133 144 146 153" fill="none" stroke="#111827" strokeWidth="3.2" strokeLinecap="round" />

          {/* Right Eye */}
          <ellipse cx="187" cy="157" rx="11.5" ry={isTired ? 7.2 : 8.8} fill="#f8fafc" />
          <circle cx="186" cy="157" r={isTired ? 6.2 : 7.2} fill={eyeColor} />
          <circle cx="186" cy="158" r="3.4" fill="#090d14" />
          <circle cx="182" cy="154" r="2.4" fill="#ffffff" />
          <circle cx="189" cy="160" r="1.2" fill="#ffffff" opacity="0.75" />
          <path d="M174 153 Q187 144 201 152" fill="none" stroke="#111827" strokeWidth="3.2" strokeLinecap="round" />
        </>
      )}

      {/* Eyebrows */}
      <path
        d={
          charId === 'verma' || expression === 'stern'
            ? 'M118 139 L146 146'
            : 'M119 141 Q133 135 145 141'
        }
        fill="none"
        stroke={pal.hair}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d={
          charId === 'verma' || expression === 'stern'
            ? 'M174 146 L202 139'
            : 'M175 141 Q187 135 201 141'
        }
        fill="none"
        stroke={pal.hair}
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Prof. Verma Sharp Rectangular Spectacles */}
      {charId === 'verma' && (
        <g>
          <rect x="115" y="147" width="36" height="19" rx="3" fill={`url(#${uid}-lens)`} stroke="#94a3b8" strokeWidth="2.3" />
          <rect x="169" y="147" width="36" height="19" rx="3" fill={`url(#${uid}-lens)`} stroke="#94a3b8" strokeWidth="2.3" />
          <line x1="151" y1="154" x2="169" y2="154" stroke="#94a3b8" strokeWidth="2.3" />
          <line x1="108" y1="154" x2="115" y2="154" stroke="#94a3b8" strokeWidth="2" />
          <line x1="205" y1="154" x2="212" y2="154" stroke="#94a3b8" strokeWidth="2" />
        </g>
      )}

      {/* Mouth */}
      {isHappy ? (
        <path
          d={expression === 'laughing' || expression === 'beaming' ? 'M146 193 Q160 209 174 193 Z' : 'M147 195 Q160 203 173 195'}
          fill={expression === 'laughing' || expression === 'beaming' ? '#be123c' : 'none'}
          stroke="#6b251c"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      ) : charId === 'verma' || expression === 'stern' ? (
        <path d="M145 197 Q160 193 175 197" fill="none" stroke="#6b251c" strokeWidth="2.4" strokeLinecap="round" />
      ) : isCrying || isInjured ? (
        <path d="M146 198 Q160 191 174 198" fill="none" stroke="#6b251c" strokeWidth="2.2" strokeLinecap="round" />
      ) : (
        <path d="M147 195 Q158 198 172 193" fill="none" stroke="#6b251c" strokeWidth="2.2" strokeLinecap="round" />
      )}

      {/* Detailed Layered Anime Hair */}
      {charId === 'aarav' ? (
        <g>
          <path
            d="M100 156 C94 84, 132 58, 162 60 C196 58, 226 86, 220 156 C214 134, 206 122, 198 118 C200 132, 196 144, 188 152 C188 134, 180 118, 168 112 C172 128, 166 144, 156 154 C158 136, 150 118, 140 114 C140 130, 134 146, 124 152 C122 134, 118 122, 112 118 C110 132, 106 146, 100 156 Z"
            fill={`url(#${uid}-hair)`}
            stroke="#0b0d14"
            strokeWidth="2"
          />
          <path d="M122 88 Q160 74 198 90" fill="none" stroke="rgba(148,163,184,0.32)" strokeWidth="4.5" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          {/* Prof. Verma slicked silver-streaked hair */}
          <path
            d="M104 146 C98 86, 128 62, 162 62 C198 62, 222 86, 216 146 C210 120, 198 106, 178 102 C160 100, 140 104, 124 114 C114 122, 108 132, 104 146 Z"
            fill={`url(#${uid}-hair)`}
            stroke="#11131a"
            strokeWidth="2"
          />
          {/* Distinct silver temple streaks */}
          <path d="M108 134 Q114 110 128 96" fill="none" stroke="#cbd5e1" strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />
          <path d="M212 134 Q206 110 192 96" fill="none" stroke="#cbd5e1" strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />
          <path d="M138 78 Q162 72 186 78" fill="none" stroke="#e2e8f0" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
        </g>
      )}
    </svg>
  );
}

/**
 * Full-height transparent character cutout anchored directly to bottom-0 behind the dialogue scrim,
 * matching PGR / Wuthering Waves visual novel staging without rectangular boxes.
 */
export function CharacterSprite({
  charId,
  expression = 'warm',
  isSpeaking = false,
  position = 'center',
  stageCount = 1,
  customImageUrl = '',
}) {
  const wrapRef = useRef(null);
  const breathRef = useRef(null);
  const charMeta = CHARACTER_ROSTER[charId] || CHARACTER_ROSTER.maya;
  const cutoutSrc = customImageUrl || AI_ANIME_CUTOUTS[charId] || '';

  // Active speaker focus (bright foreground) vs silent listener dim
  useGSAP(
    () => {
      if (!wrapRef.current) return;
      const el = wrapRef.current;

      gsap.to(el, {
        scale: isSpeaking ? 1.03 : 0.97,
        y: isSpeaking ? -4 : 6,
        filter: isSpeaking ? 'brightness(1.03) saturate(1.04)' : 'brightness(0.52) saturate(0.8)',
        duration: 0.42,
        ease: 'power2.out',
      });

      if (expression === 'crying' || expression === 'stressed') {
        gsap.fromTo(el, { x: -4 }, { x: 4, duration: 0.08, repeat: 4, yoyo: true, clearProps: 'x' });
      }
    },
    { dependencies: [isSpeaking, expression, charId] }
  );

  // Smooth Live2D-style entrance & slow breathing
  useGSAP(
    () => {
      if (!breathRef.current) return;
      const startX = position === 'left' ? -22 : position === 'right' ? 22 : 0;
      gsap.fromTo(
        breathRef.current,
        { opacity: 0, x: startX },
        { opacity: 1, x: 0, duration: 0.45, ease: 'power2.out' }
      );
      gsap.to(breathRef.current, {
        y: -5,
        scaleY: 1.007,
        duration: 3.1,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        transformOrigin: 'bottom center',
      });
    },
    { dependencies: [charId, position] }
  );

  const posClass =
    position === 'left'
      ? 'left-[-4%] sm:left-[3%] lg:left-[7%]'
      : position === 'right'
      ? 'right-[-4%] sm:right-[3%] lg:right-[7%]'
      : 'left-1/2 -translate-x-1/2';

  // Character-matched heights: taller proportions fill laptop & desktop viewports cleanly like PGR/WuWa
  const isMaleTall = ['raj', 'leo', 'aarav', 'verma'].includes(charId);
  const heightClass =
    stageCount >= 3
      ? isMaleTall
        ? 'h-[64dvh] sm:h-[88dvh] lg:h-[92dvh]'
        : 'h-[60dvh] sm:h-[84dvh] lg:h-[88dvh]'
      : isMaleTall
      ? 'h-[70dvh] sm:h-[90dvh] lg:h-[94dvh]'
      : 'h-[68dvh] sm:h-[86dvh] lg:h-[90dvh]';

  const isInjured = expression === 'injured_icu';
  const isCrying = expression === 'crying' || expression === 'worried';
  const isHappy = ['smiling', 'laughing', 'beaming', 'proud', 'teasing', 'waving', 'warm', 'relieved'].includes(expression);
  const isTired = ['tired', 'stressed', 'frozen', 'stern', 'dry', 'nostalgic'].includes(expression);

  return (
    <div
      className={`absolute bottom-0 pointer-events-none select-none ${heightClass} ${posClass} ${
        isSpeaking ? 'z-20' : 'z-10'
      }`}
    >
      <div ref={wrapRef} className="h-full">
        <div ref={breathRef} className="relative h-full flex items-end justify-center">
          {cutoutSrc ? (
            <img
              src={cutoutSrc}
              alt={charMeta.name}
              className="h-full w-auto max-w-none object-contain object-bottom drop-shadow-[0_18px_38px_rgba(0,0,0,0.72)]"
            />
          ) : (
            <AnimeCutoutSvg
              charId={charId}
              expression={expression}
              isInjured={isInjured}
              isCrying={isCrying}
              isHappy={isHappy}
              isTired={isTired}
            />
          )}
        </div>
      </div>
    </div>
  );
}
