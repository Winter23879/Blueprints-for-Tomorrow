import React, { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { CHARACTER_ROSTER } from '../data/storyChapters';

const AI_ANIME_PORTRAITS = {
  maya: '/assets/chars/maya.jpg',
  mom: '/assets/chars/mom.jpg',
  priya: '/assets/chars/priya.jpg',
};

function AnimeVectorBust({ charId, expression, isInjured, isCrying, isHappy, isTired }) {
  const palettes = {
    maya: { skin: '#dfb191', skinShade: '#c68f6d', hair: '#1d1f2b', hairHi: '#3d4259', outfit: '#5f6c7b' },
    raj: { skin: '#d8a27e', skinShade: '#bc815c', hair: '#475569', hairHi: '#94a3b8', outfit: '#bfdbfe' },
    leo: { skin: '#e0ad8c', skinShade: '#c48a67', hair: '#1e202b', hairHi: '#424761', outfit: '#3f6212' },
    mom: { skin: '#dca887', skinShade: '#be8563', hair: '#231f2a', hairHi: '#4c445c', outfit: '#be7b8d' },
    priya: { skin: '#d59d78', skinShade: '#b77b55', hair: '#1b1822', hairHi: '#453e59', outfit: '#a78bfa' },
    aarav: { skin: '#dab08e', skinShade: '#bd8a67', hair: '#1a1c26', hairHi: '#394057', outfit: '#1e293b' },
    verma: { skin: '#d29d7a', skinShade: '#b37a57', hair: '#4b5563', hairHi: '#9ca3af', outfit: '#1f2937' },
  };
  const pal = palettes[charId] || palettes.maya;
  const eyeColor = charId === 'verma' ? '#334155' : '#4a2c1d';

  return (
    <svg viewBox="0 0 300 400" className="h-full w-full">
      <defs>
        <linearGradient id={`bg-${charId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#141c2b" />
          <stop offset="100%" stopColor="#0c111b" />
        </linearGradient>
      </defs>
      <rect width="300" height="400" fill={`url(#bg-${charId})`} />

      {(charId === 'maya' || charId === 'mom' || charId === 'priya') && (
        <path d="M90 122 Q74 205 94 265 L206 265 Q226 205 210 122 Z" fill={pal.hair} />
      )}
      {charId === 'maya' && <circle cx="150" cy="58" r="26" fill={pal.hair} />}

      <path
        d="M38 400 C46 278, 90 250, 150 250 C210 250, 254 278, 262 400 Z"
        fill={isInjured ? '#93c5fd' : pal.outfit}
      />

      {charId === 'raj' && (
        <>
          <polygon points="118,250 150,285 130,292" fill="#e2e8f0" />
          <polygon points="182,250 150,285 170,295" fill="#e2e8f0" />
          <line x1="150" y1="285" x2="150" y2="400" stroke="#93c5fd" strokeWidth="2.5" />
        </>
      )}
      {charId === 'leo' && (
        <>
          <path d="M136 250 L150 278 L164 250 Z" fill="#f8fafc" />
          <path d="M192 254 L222 400 L244 400 L212 258 Z" fill="#18181b" />
        </>
      )}
      {charId === 'aarav' && (
        <path d="M90 236 Q150 282 210 236 L222 272 Q150 304 78 272 Z" fill="#0f172a" />
      )}
      {charId === 'verma' && (
        <>
          <polygon points="104,250 150,322 126,338" fill="#111827" />
          <polygon points="196,250 150,322 174,338" fill="#111827" />
          <polygon points="130,250 150,310 170,250" fill="#cbd5e1" />
        </>
      )}

      <rect x="132" y="206" width="36" height="54" rx="14" fill={pal.skin} />
      <path d="M132 214 Q150 238 168 214 L168 206 L132 206 Z" fill={pal.skinShade} />

      <path
        d="M96 132 C96 84, 204 84, 204 132 C204 176, 182 210, 150 218 C118 210, 96 176, 96 132 Z"
        fill={pal.skin}
        stroke="#271b16"
        strokeWidth="1.5"
      />
      <path d="M149 156 L146 168 L152 170" fill="none" stroke={pal.skinShade} strokeWidth="2.2" strokeLinecap="round" />

      {(expression === 'tired' || charId === 'aarav' || isInjured) && (
        <>
          <path d="M111 160 Q124 166 136 160" fill="none" stroke="#855243" strokeWidth="1.8" opacity="0.55" />
          <path d="M164 160 Q176 166 189 160" fill="none" stroke="#855243" strokeWidth="1.8" opacity="0.55" />
        </>
      )}

      {isInjured ? (
        <>
          <path d="M110 150 Q124 156 136 150" fill="none" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
          <path d="M164 150 Q176 156 190 150" fill="none" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : expression === 'laughing' || expression === 'beaming' ? (
        <>
          <path d="M110 150 Q123 139 136 150" fill="none" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M164 150 Q177 139 190 150" fill="none" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="123" cy="148" rx="12" ry={isTired ? 7 : 9.5} fill="#ffffff" />
          <circle cx="124" cy="148" r={isTired ? 6.2 : 7.6} fill={eyeColor} />
          <circle cx="124" cy="149" r="3.6" fill="#0f172a" />
          <circle cx="120" cy="145" r="2.6" fill="#ffffff" />
          <path d="M108 143 Q123 135 137 144" fill="none" stroke="#111827" strokeWidth="3.4" strokeLinecap="round" />

          <ellipse cx="177" cy="148" rx="12" ry={isTired ? 7 : 9.5} fill="#ffffff" />
          <circle cx="176" cy="148" r={isTired ? 6.2 : 7.6} fill={eyeColor} />
          <circle cx="176" cy="149" r="3.6" fill="#0f172a" />
          <circle cx="172" cy="145" r="2.6" fill="#ffffff" />
          <path d="M163 144 Q177 135 192 143" fill="none" stroke="#111827" strokeWidth="3.4" strokeLinecap="round" />
        </>
      )}

      <path
        d={expression === 'stern' ? 'M108 128 L137 135' : 'M108 131 Q122 126 136 131'}
        fill="none"
        stroke={pal.hair}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d={expression === 'stern' ? 'M163 135 L192 128' : 'M164 131 Q178 126 192 131'}
        fill="none"
        stroke={pal.hair}
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {(charId === 'raj' || charId === 'verma') && (
        <g transform={charId === 'raj' ? 'translate(0, 9)' : undefined}>
          <rect x="105" y="139" width="36" height="19" rx="4" fill="rgba(255,255,255,0.14)" stroke={charId === 'raj' ? '#d97706' : '#64748b'} strokeWidth="2.4" />
          <rect x="159" y="139" width="36" height="19" rx="4" fill="rgba(255,255,255,0.14)" stroke={charId === 'raj' ? '#d97706' : '#64748b'} strokeWidth="2.4" />
          <line x1="141" y1="147" x2="159" y2="147" stroke={charId === 'raj' ? '#d97706' : '#64748b'} strokeWidth="2.4" />
        </g>
      )}

      {isHappy ? (
        <path
          d={expression === 'laughing' || expression === 'beaming' ? 'M135 184 Q150 202 165 184 Z' : 'M137 186 Q150 196 163 186'}
          fill={expression === 'laughing' || expression === 'beaming' ? '#be123c' : 'none'}
          stroke="#7f1d1d"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      ) : isCrying || isInjured ? (
        <path d="M137 190 Q150 183 163 190" fill="none" stroke="#7f1d1d" strokeWidth="2.3" strokeLinecap="round" />
      ) : (
        <path d="M138 188 Q150 190 162 187" fill="none" stroke="#7f1d1d" strokeWidth="2.3" strokeLinecap="round" />
      )}

      <path
        d={
          charId === 'leo' || charId === 'aarav'
            ? 'M90 142 C88 68, 212 68, 210 142 L198 118 L184 140 L170 112 L152 144 L138 112 L120 138 L104 114 Z'
            : 'M92 134 C94 72, 206 72, 208 134 C194 106, 174 102, 158 116 C142 98, 118 104, 92 134 Z'
        }
        fill={pal.hair}
      />
    </svg>
  );
}

/**
 * Simple, crisp animated character sprite:
 * Focuses smoothly on the speaker and dims listeners like a classic visual novel.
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
  const charMeta = CHARACTER_ROSTER[charId] || CHARACTER_ROSTER.maya;
  const portraitSrc = customImageUrl || AI_ANIME_PORTRAITS[charId] || '';

  useGSAP(
    () => {
      if (!wrapRef.current) return;
      const el = wrapRef.current;

      gsap.to(el, {
        scale: isSpeaking ? 1.05 : 0.94,
        y: isSpeaking ? -8 : 6,
        filter: isSpeaking ? 'brightness(1.04) saturate(1.04)' : 'brightness(0.68) saturate(0.85)',
        duration: 0.35,
        ease: 'power2.out',
      });

      if (expression === 'crying' || expression === 'stressed') {
        gsap.fromTo(el, { x: -3 }, { x: 3, duration: 0.08, repeat: 4, yoyo: true, clearProps: 'x' });
      } else if (expression === 'laughing' || expression === 'beaming' || expression === 'waving') {
        gsap.fromTo(el, { y: -8 }, { y: -16, duration: 0.16, repeat: 1, yoyo: true });
      }
    },
    { dependencies: [isSpeaking, expression, charId] }
  );

  const posClass =
    position === 'left'
      ? 'left-[2.5%] sm:left-[9%]'
      : position === 'right'
        ? 'right-[2.5%] sm:right-[9%]'
        : 'left-1/2 -translate-x-1/2';

  const mobileWidthClass =
    stageCount >= 3
      ? 'w-[29vw] max-w-[126px] sm:max-w-none sm:w-64'
      : stageCount === 2
        ? 'w-[42vw] max-w-[168px] sm:max-w-none sm:w-64'
        : 'w-44 sm:w-64';

  const isInjured = expression === 'injured_icu';
  const isCrying = expression === 'crying' || expression === 'worried';
  const isHappy = ['smiling', 'laughing', 'beaming', 'proud', 'teasing', 'waving', 'warm', 'relieved'].includes(expression);
  const isTired = ['tired', 'stressed', 'frozen', 'stern', 'dry', 'nostalgic'].includes(expression);

  return (
    <div
      ref={wrapRef}
      className={`absolute bottom-[198px] sm:bottom-[150px] z-10 pointer-events-none select-none ${mobileWidthClass} ${posClass}`}
    >
      <div
        className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl sm:rounded-[26px] border bg-[#101622] shadow-[0_22px_50px_rgba(0,0,0,0.68)]"
        style={{
          borderColor: isSpeaking ? `${charMeta.color}88` : 'rgba(255,255,255,0.12)',
        }}
      >
        {portraitSrc ? (
          <img
            src={portraitSrc}
            alt={charMeta.name}
            className="h-full w-full object-cover object-top"
          />
        ) : (
          <AnimeVectorBust
            charId={charId}
            expression={expression}
            isInjured={isInjured}
            isCrying={isCrying}
            isHappy={isHappy}
            isTired={isTired}
          />
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 sm:h-16 bg-gradient-to-t from-[#090d16]/90 to-transparent" />
        <div className="absolute bottom-1.5 sm:bottom-2.5 left-2 sm:left-3 right-2 sm:right-3 flex items-center justify-between gap-1">
          <span className="truncate font-mono text-[8.5px] sm:text-[10px] font-bold tracking-wider uppercase" style={{ color: charMeta.color }}>
            {charMeta.name}
          </span>
        </div>
      </div>
    </div>
  );
}
