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
};

/**
 * Transparent cel-shaded anime SVG bust (no box/background fill) so vector characters
 * blend onto the scene identically to transparent PNG cutouts.
 */
function AnimeCutoutSvg({ charId, expression, isInjured, isCrying, isHappy, isTired }) {
  const palettes = {
    maya: { skin: '#dfb191', skinShade: '#c68f6d', hair: '#1d1f2b', outfit: '#5f6c7b' },
    raj: { skin: '#d8a27e', skinShade: '#bc815c', hair: '#475569', outfit: '#bfdbfe' },
    leo: { skin: '#e0ad8c', skinShade: '#c48a67', hair: '#1e202b', outfit: '#3f6212' },
    mom: { skin: '#dca887', skinShade: '#be8563', hair: '#231f2a', outfit: '#be7b8d' },
    priya: { skin: '#d59d78', skinShade: '#b77b55', hair: '#1b1822', outfit: '#a78bfa' },
    aarav: { skin: '#dab08e', skinShade: '#bd8a67', hair: '#1a1c26', outfit: '#1e293b' },
    verma: { skin: '#d29d7a', skinShade: '#b37a57', hair: '#4b5563', outfit: '#1f2937' },
  };
  const pal = palettes[charId] || palettes.maya;
  const eyeColor = charId === 'verma' ? '#334155' : '#4a2c1d';

  return (
    <svg viewBox="20 55 280 385" className="h-full w-auto max-w-none drop-shadow-[0_14px_32px_rgba(0,0,0,0.65)]">
      {/* Back Hair Layer */}
      {(charId === 'maya' || charId === 'mom' || charId === 'priya') && (
        <path d="M98 134 Q82 222 102 288 L218 288 Q238 222 222 134 Z" fill={pal.hair} />
      )}
      {charId === 'maya' && <circle cx="160" cy="64" r="28" fill={pal.hair} />}

      {/* Waist-up Shoulders & Torso */}
      <path
        d="M28 440 C38 298, 92 266, 160 266 C228 266, 282 298, 292 440 Z"
        fill={isInjured ? '#93c5fd' : pal.outfit}
        stroke="#0f172a"
        strokeWidth="2"
      />
      <path d="M88 286 Q108 352 96 440" fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth="5" />
      <path d="M232 286 Q212 352 224 440" fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth="5" />

      {charId === 'raj' && (
        <>
          <polygon points="124,266 160,304 138,312" fill="#e2e8f0" />
          <polygon points="196,266 160,304 182,314" fill="#e2e8f0" />
          <line x1="160" y1="304" x2="160" y2="440" stroke="#93c5fd" strokeWidth="2.5" />
        </>
      )}
      {charId === 'leo' && (
        <>
          <path d="M144 266 L160 296 L176 266 Z" fill="#f8fafc" />
          <path d="M206 270 L240 440 L264 440 L228 274 Z" fill="#18181b" />
        </>
      )}
      {charId === 'aarav' && (
        <>
          <path d="M96 250 Q160 300 224 250 L238 292 Q160 326 82 292 Z" fill="#0f172a" />
          <line x1="142" y1="298" x2="138" y2="360" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
          <line x1="178" y1="298" x2="182" y2="360" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {charId === 'verma' && (
        <>
          <polygon points="110,266 160,342 134,360" fill="#111827" />
          <polygon points="210,266 160,342 186,360" fill="#111827" />
          <polygon points="138,266 160,330 182,266" fill="#cbd5e1" />
        </>
      )}

      {/* Neck & Collarbone */}
      <rect x="140" y="218" width="40" height="58" rx="14" fill={pal.skin} />
      <path d="M140 228 Q160 252 180 228 L180 218 L140 218 Z" fill={pal.skinShade} />

      {/* Ears */}
      <ellipse cx="102" cy="170" rx="9" ry="17" fill={pal.skinShade} />
      <ellipse cx="218" cy="170" rx="9" ry="17" fill={pal.skinShade} />

      {/* Head */}
      <path
        d="M102 142 C102 90, 218 90, 218 142 C218 188, 194 224, 160 232 C126 224, 102 188, 102 142 Z"
        fill={pal.skin}
        stroke="#271b16"
        strokeWidth="1.8"
      />
      <path d="M159 168 L156 180 L162 182" fill="none" stroke={pal.skinShade} strokeWidth="2.2" strokeLinecap="round" />

      {(expression === 'tired' || charId === 'aarav' || isInjured) && (
        <>
          <path d="M118 172 Q132 178 145 172" fill="none" stroke="#855243" strokeWidth="1.8" opacity="0.55" />
          <path d="M175 172 Q188 178 202 172" fill="none" stroke="#855243" strokeWidth="1.8" opacity="0.55" />
        </>
      )}

      {/* Anime Eyes */}
      {isInjured ? (
        <>
          <path d="M118 162 Q132 168 145 162" fill="none" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
          <path d="M175 162 Q188 168 202 162" fill="none" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : expression === 'laughing' || expression === 'beaming' ? (
        <>
          <path d="M118 162 Q132 150 145 162" fill="none" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M175 162 Q188 150 202 162" fill="none" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="132" cy="160" rx="12" ry={isTired ? 7.2 : 9.6} fill="#ffffff" />
          <circle cx="133" cy="160" r={isTired ? 6.4 : 7.8} fill={eyeColor} />
          <circle cx="133" cy="161" r="3.8" fill="#0f172a" />
          <circle cx="129" cy="157" r="2.6" fill="#ffffff" />
          <path d="M116 155 Q132 146 146 156" fill="none" stroke="#111827" strokeWidth="3.4" strokeLinecap="round" />

          <ellipse cx="188" cy="160" rx="12" ry={isTired ? 7.2 : 9.6} fill="#ffffff" />
          <circle cx="187" cy="160" r={isTired ? 6.4 : 7.8} fill={eyeColor} />
          <circle cx="187" cy="161" r="3.8" fill="#0f172a" />
          <circle cx="183" cy="157" r="2.6" fill="#ffffff" />
          <path d="M174 156 Q188 146 204 155" fill="none" stroke="#111827" strokeWidth="3.4" strokeLinecap="round" />
        </>
      )}

      <path
        d={expression === 'stern' ? 'M116 138 L146 146' : 'M116 142 Q132 136 145 142'}
        fill="none"
        stroke={pal.hair}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d={expression === 'stern' ? 'M174 146 L204 138' : 'M175 142 Q188 136 204 142'}
        fill="none"
        stroke={pal.hair}
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {(charId === 'raj' || charId === 'verma') && (
        <g transform={charId === 'raj' ? 'translate(0, 10)' : undefined}>
          <rect x="113" y="150" width="38" height="20" rx="4" fill="rgba(255,255,255,0.14)" stroke={charId === 'raj' ? '#d97706' : '#64748b'} strokeWidth="2.4" />
          <rect x="169" y="150" width="38" height="20" rx="4" fill="rgba(255,255,255,0.14)" stroke={charId === 'raj' ? '#d97706' : '#64748b'} strokeWidth="2.4" />
          <line x1="151" y1="158" x2="169" y2="158" stroke={charId === 'raj' ? '#d97706' : '#64748b'} strokeWidth="2.4" />
        </g>
      )}

      {isHappy ? (
        <path
          d={expression === 'laughing' || expression === 'beaming' ? 'M144 198 Q160 216 176 198 Z' : 'M146 200 Q160 210 174 200'}
          fill={expression === 'laughing' || expression === 'beaming' ? '#be123c' : 'none'}
          stroke="#7f1d1d"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      ) : isCrying || isInjured ? (
        <path d="M146 204 Q160 197 174 204" fill="none" stroke="#7f1d1d" strokeWidth="2.3" strokeLinecap="round" />
      ) : (
        <path d="M147 202 Q160 204 173 201" fill="none" stroke="#7f1d1d" strokeWidth="2.3" strokeLinecap="round" />
      )}

      <path
        d={
          charId === 'leo' || charId === 'aarav'
            ? 'M96 154 C94 74, 226 74, 224 154 L212 128 L196 152 L182 122 L162 156 L148 122 L128 150 L110 124 Z'
            : 'M98 144 C100 78, 220 78, 222 144 C206 114, 186 110, 168 124 C152 106, 126 112, 98 144 Z'
        }
        fill={pal.hair}
      />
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
