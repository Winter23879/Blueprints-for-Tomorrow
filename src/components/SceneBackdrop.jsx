import React, { useMemo, useState } from 'react';

const AI_SCENE_BACKGROUNDS = {
  bedroom: '/assets/backgrounds/bedroom-dawn.jpg',
  kitchen: '/assets/backgrounds/kitchen.jpg',
  studio: '/assets/backgrounds/studio.jpg',
  cafeteria: '/assets/backgrounds/cafeteria.jpg',
  icu: '/assets/backgrounds/icu.jpg',
  hospital_corridor: '/assets/backgrounds/hospital-corridor.jpg',
  highway_rain: '/assets/backgrounds/highway-rain.jpg',
};

const SCENE_LIGHTING = {
  bedroom: {
    beam: 'radial-gradient(ellipse at 82% 24%, rgba(147, 197, 253, 0.24), transparent 64%)',
    dustColor: '#bfdbfe',
  },
  kitchen: {
    beam: 'radial-gradient(ellipse at 64% 28%, rgba(251, 191, 36, 0.24), transparent 62%)',
    dustColor: '#fde68a',
  },
  studio: {
    beam: 'radial-gradient(ellipse at 50% 18%, rgba(148, 163, 184, 0.18), transparent 64%)',
    dustColor: '#cbd5e1',
  },
  cafeteria: {
    beam: 'radial-gradient(ellipse at 52% 22%, rgba(253, 224, 71, 0.28), transparent 66%)',
    dustColor: '#fef08a',
  },
  icu: {
    beam: 'radial-gradient(ellipse at 72% 26%, rgba(56, 189, 248, 0.14), transparent 62%)',
    dustColor: '#bae6fd',
  },
  hospital_corridor: {
    beam: 'radial-gradient(ellipse at 50% 20%, rgba(186, 230, 253, 0.18), transparent 62%)',
    dustColor: '#e0f2fe',
  },
  highway_rain: {
    beam: 'radial-gradient(ellipse at 50% 30%, rgba(148, 163, 184, 0.14), transparent 62%)',
    dustColor: '#cbd5e1',
  },
};

export function SceneBackdrop({ bgId = 'bedroom', weather = 'cloudy', customImageUrl = '' }) {
  const [failedSrc, setFailedSrc] = useState('');
  const rainDrops = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => ({
        id: i,
        left: `${(i * 29) % 100}%`,
        duration: `${0.6 + (i % 5) * 0.13}s`,
        delay: `${-(i % 7) * 0.22}s`,
        opacity: 0.2 + (i % 4) * 0.08,
      })),
    []
  );

  const dustMotes = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        id: i,
        left: `${(i * 41 + 9) % 96}%`,
        top: `${(i * 37 + 14) % 76}%`,
        size: 2 + (i % 3),
        duration: `${5.5 + (i % 6) * 1.1}s`,
        delay: `${-(i % 8) * 0.7}s`,
      })),
    []
  );

  const bgImageSrc = customImageUrl || AI_SCENE_BACKGROUNDS[bgId] || '';
  const lighting = SCENE_LIGHTING[bgId] || SCENE_LIGHTING.bedroom;
  const imgFailed = failedSrc === bgImageSrc && Boolean(bgImageSrc);

  if (bgId === 'farewell_night') {
    return (
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 20%, #1a2234 0%, #0d121c 58%, #07090f 100%)',
        }}
      />
    );
  }

  return (
    <div className="absolute inset-0 overflow-hidden transition-all duration-700">
      <div className="h-full w-full scale-[1.03] blur-[0.6px] brightness-[0.82] contrast-[1.06] saturate-[0.92]">
      {bgImageSrc && !imgFailed ? (
        <img
          src={bgImageSrc}
          alt={bgId}
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(bgImageSrc)}
          draggable={false}
        />
      ) : (
        <>
      {bgId === 'bedroom' && (
        <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
          <defs>
            <linearGradient id="bed-wall" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1b2436" />
              <stop offset="55%" stopColor="#131927" />
              <stop offset="100%" stopColor="#0d111b" />
            </linearGradient>
            <linearGradient id="dawn-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="55%" stopColor="#7c93b2" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
            <radialGradient id="dawn-glow" cx="78%" cy="32%" r="55%">
              <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#93c5fd" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1280" height="720" fill="url(#bed-wall)" />
          <rect width="1280" height="720" fill="url(#dawn-glow)" />

          {/* Balcony Door + Louvers with Silver-Blue Monsoon Dawn Light */}
          <rect x="850" y="75" width="320" height="430" rx="6" fill="url(#dawn-sky)" stroke="#1e293b" strokeWidth="10" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((slat) => (
            <line
              key={slat}
              x1="856"
              y1={96 + slat * 34}
              x2="1164"
              y2={96 + slat * 34}
              stroke="#1e293b"
              strokeWidth="4"
              opacity="0.72"
            />
          ))}
          {/* Silver-blue light shafts across the room */}
          <polygon points="850,75 850,505 320,720 120,720" fill="#bae6fd" opacity="0.09" />

          {/* Ceiling Fan turning lazily overhead */}
          <line x1="640" y1="0" x2="640" y2="58" stroke="#334155" strokeWidth="6" />
          <g className="ceiling-fan-blades">
            <rect x="500" y="52" width="280" height="12" rx="6" fill="#475569" />
            <rect x="634" y="-82" width="12" height="280" rx="6" fill="#334155" />
          </g>
          <circle cx="640" cy="58" r="14" fill="#1e293b" stroke="#64748b" strokeWidth="2" />

          {/* Pinned-up Elevation Drawings & Posters on Wall */}
          <rect x="95" y="110" width="175" height="215" rx="3" fill="#e2e8f0" opacity="0.86" transform="rotate(-2 180 215)" />
          <rect x="115" y="135" width="135" height="82" fill="none" stroke="#1d4ed8" strokeWidth="1.5" opacity="0.7" transform="rotate(-2 180 215)" />
          <line x1="115" y1="245" x2="245" y2="245" stroke="#475569" strokeWidth="1.3" transform="rotate(-2 180 215)" />
          <circle cx="182" cy="116" r="4" fill="#ef4444" />

          <rect x="305" y="135" width="145" height="185" rx="3" fill="#1e3a8a" opacity="0.72" stroke="#93c5fd" strokeWidth="1.5" transform="rotate(1.5 375 225)" />
          <rect x="325" y="160" width="105" height="90" fill="none" stroke="#bfdbfe" strokeWidth="1.2" opacity="0.75" transform="rotate(1.5 375 225)" />
          <circle cx="378" cy="142" r="4" fill="#f59e0b" />

          <rect x="485" y="120" width="120" height="145" rx="3" fill="#f8fafc" opacity="0.82" transform="rotate(-1 545 190)" />
          <path d="M505 225 L545 155 L585 225 Z" fill="none" stroke="#334155" strokeWidth="1.6" />
          <circle cx="545" cy="126" r="4" fill="#38bdf8" />

          {/* Floor + Bed Quilt */}
          <rect x="0" y="495" width="1280" height="225" fill="#111622" />
          <rect x="65" y="410" width="520" height="185" rx="18" fill="#334155" />
          <rect x="85" y="435" width="480" height="160" rx="14" fill="#475569" />
          <rect x="75" y="410" width="140" height="58" rx="14" fill="#cbd5e1" opacity="0.88" />

          {/* Drafting Board on Floor + Crumpled Tracing Paper + 3 Pencils + Cold Coffee Mug */}
          <rect x="630" y="510" width="285" height="145" rx="6" fill="#7c5a3c" stroke="#452f1e" strokeWidth="4" transform="rotate(-3 770 580)" />
          <rect x="655" y="528" width="225" height="108" rx="2" fill="#f8fafc" opacity="0.9" transform="rotate(-3 770 580)" />
          <line x1="680" y1="555" x2="855" y2="555" stroke="#475569" strokeWidth="1.3" />
          {/* 3 mechanical pencils */}
          <line x1="935" y1="595" x2="985" y2="565" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="948" y1="610" x2="998" y2="585" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="922" y1="618" x2="976" y2="602" stroke="#cbd5e1" strokeWidth="3.5" strokeLinecap="round" />
          {/* Crumpled tracing paper */}
          <polygon points="595,620 618,602 632,625 612,638" fill="#e2e8f0" opacity="0.75" />
          <polygon points="940,540 964,528 974,548 952,556" fill="#e2e8f0" opacity="0.7" />
          {/* Forgotten cold coffee mug */}
          <rect x="1025" y="555" width="40" height="48" rx="6" fill="#e2e8f0" />
          <ellipse cx="1045" cy="557" rx="16" ry="4" fill="#451a03" />
        </svg>
      )}

      {bgId === 'kitchen' && (
        <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
          <defs>
            <linearGradient id="kit-wall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3a2e26" />
              <stop offset="55%" stopColor="#2c221c" />
              <stop offset="100%" stopColor="#1b1512" />
            </linearGradient>
            <linearGradient id="kit-win" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#64748b" />
              <stop offset="60%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
            <radialGradient id="kit-glow" cx="65%" cy="32%" r="55%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1280" height="720" fill="url(#kit-wall)" />
          <rect width="1280" height="720" fill="url(#kit-glow)" />

          {/* Kitchen Window with gathering gray clouds */}
          <rect x="760" y="68" width="380" height="250" rx="6" fill="url(#kit-win)" stroke="#4a3b31" strokeWidth="10" />
          <ellipse cx="870" cy="145" rx="95" ry="34" fill="#475569" opacity="0.55" />
          <ellipse cx="1010" cy="175" rx="115" ry="38" fill="#334155" opacity="0.5" />
          <line x1="950" y1="68" x2="950" y2="318" stroke="#4a3b31" strokeWidth="7" />
          <line x1="760" y1="192" x2="1140" y2="192" stroke="#4a3b31" strokeWidth="6" />

          {/* Upper Wooden Cabinets */}
          <rect x="70" y="55" width="290" height="175" rx="4" fill="#463529" stroke="#2c2018" strokeWidth="3" />
          <rect x="370" y="55" width="260" height="175" rx="4" fill="#463529" stroke="#2c2018" strokeWidth="3" />
          <line x1="215" y1="55" x2="215" y2="230" stroke="#2c2018" strokeWidth="3" />

          {/* Warm Pendant Lamp */}
          <line x1="560" y1="0" x2="560" y2="110" stroke="#1f1712" strokeWidth="4" />
          <path d="M515 110 L605 110 L625 148 L495 148 Z" fill="#d97706" opacity="0.88" />
          <ellipse cx="560" cy="152" rx="46" ry="12" fill="#fde68a" opacity="0.65" />

          {/* Kitchen Counter & Sink */}
          <rect x="0" y="425" width="1280" height="295" fill="#241c17" />
          <rect x="0" y="410" width="1280" height="24" fill="#57473c" />

          {/* Toaster & Plate + Faint Animated Toast Smoke */}
          <rect x="190" y="348" width="90" height="62" rx="8" fill="#cbd5e1" stroke="#64748b" strokeWidth="3" />
          <rect x="206" y="340" width="22" height="10" rx="2" fill="#1e293b" />
          <rect x="242" y="340" width="22" height="10" rx="2" fill="#1e293b" />
          <path d="M225 335 Q215 305 232 280 T225 235" fill="none" stroke="#cbd5e1" strokeWidth="4" className="steam-wisp" strokeLinecap="round" />

          {/* Cutting board & apple slices */}
          <rect x="330" y="392" width="145" height="18" rx="4" fill="#b48454" />
          <circle cx="385" cy="382" r="14" fill="#dc2626" />

          {/* Two chipped ceramic tea mugs + animated steam */}
          <rect x="615" y="362" width="38" height="48" rx="5" fill="#e2e8f0" />
          <rect x="675" y="362" width="38" height="48" rx="5" fill="#fef3c7" />
          <path d="M634 354 Q626 330 638 310" fill="none" stroke="#ffffff" strokeWidth="3" className="steam-wisp" strokeLinecap="round" />
          <path d="M694 354 Q702 330 690 310" fill="none" stroke="#ffffff" strokeWidth="3" className="steam-wisp" strokeLinecap="round" />

          {/* Blue Umbrella by doorway */}
          <rect x="1150" y="330" width="52" height="110" rx="6" fill="#3b2d23" />
          <line x1="1175" y1="265" x2="1175" y2="395" stroke="#2563eb" strokeWidth="8" strokeLinecap="round" />
        </svg>
      )}

      {bgId === 'studio' && (
        <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
          <defs>
            <linearGradient id="stu-wall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e2532" />
              <stop offset="100%" stopColor="#111620" />
            </linearGradient>
            <linearGradient id="stu-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#64748b" />
            </linearGradient>
          </defs>
          <rect width="1280" height="720" fill="url(#stu-wall)" />

          {[100, 440, 780].map((wx) => (
            <g key={wx}>
              <rect x={wx} y="45" width="290" height="360" fill="url(#stu-sky)" stroke="#0f172a" strokeWidth="10" />
              <line x1={wx + 145} y1="45" x2={wx + 145} y2="405" stroke="#0f172a" strokeWidth="6" />
              <line x1={wx} y1="220" x2={wx + 290} y2="220" stroke="#0f172a" strokeWidth="6" />
            </g>
          ))}

          <rect x="45" y="130" width="170" height="210" fill="#1d4ed8" opacity="0.25" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="65" y1="165" x2="195" y2="165" stroke="#93c5fd" strokeWidth="1.2" opacity="0.6" />
          <rect x="70" y="185" width="120" height="90" fill="none" stroke="#93c5fd" strokeWidth="1.2" opacity="0.6" />

          <polygon points="80,460 1200,460 1260,640 20,640" fill="#3a2f27" stroke="#241c17" strokeWidth="4" />
          <rect x="290" y="485" width="320" height="110" rx="3" fill="#f8fafc" opacity="0.92" transform="rotate(-2 450 540)" />
          <line x1="320" y1="515" x2="570" y2="515" stroke="#475569" strokeWidth="1.4" />
          <rect x="340" y="530" width="160" height="45" fill="none" stroke="#334155" strokeWidth="1.2" />

          <polygon points="695,470 735,470 728,530 702,530" fill="#cbd5e1" opacity="0.85" />
          <rect x="698" y="492" width="34" height="35" fill="#78350f" opacity="0.7" />
          <polygon points="755,478 795,478 788,538 762,538" fill="#cbd5e1" opacity="0.85" />
          <rect x="758" y="500" width="34" height="35" fill="#78350f" opacity="0.7" />
        </svg>
      )}

      {bgId === 'cafeteria' && (
        <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
          <defs>
            <linearGradient id="caf-wall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={weather === 'sunbreak' ? '#2c251d' : '#1f242d'} />
              <stop offset="100%" stopColor="#14171f" />
            </linearGradient>
            <linearGradient id="caf-win" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={weather === 'sunbreak' ? '#bae6fd' : '#475569'} />
              <stop offset="100%" stopColor={weather === 'sunbreak' ? '#fde68a' : '#94a3b8'} />
            </linearGradient>
          </defs>
          <rect width="1280" height="720" fill="url(#caf-wall)" />

          <rect x="90" y="55" width="1100" height="295" rx="6" fill="url(#caf-win)" stroke="#272c36" strokeWidth="10" />
          <line x1="455" y1="55" x2="455" y2="350" stroke="#272c36" strokeWidth="8" />
          <line x1="825" y1="55" x2="825" y2="350" stroke="#272c36" strokeWidth="8" />

          {weather === 'sunbreak' && (
            <polygon points="460,55 820,55 1040,720 320,720" fill="#fde68a" opacity="0.16" />
          )}

          <rect x="0" y="455" width="1280" height="265" fill="#181411" />
          <rect x="130" y="440" width="1020" height="45" rx="6" fill="#6b4b32" />
          <rect x="440" y="405" width="140" height="35" rx="4" fill="#94a3b8" />
          <rect x="650" y="410" width="110" height="30" rx="6" fill="#cbd5e1" />
        </svg>
      )}

      {bgId === 'hospital_corridor' && (
        <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
          <defs>
            <linearGradient id="corridor-wall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d7e3ea" />
              <stop offset="100%" stopColor="#9fb1bc" />
            </linearGradient>
            <linearGradient id="corridor-floor" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#b7c5cd" />
              <stop offset="100%" stopColor="#7f8f99" />
            </linearGradient>
          </defs>
          <rect width="1280" height="720" fill="url(#corridor-wall)" />
          <rect x="0" y="470" width="1280" height="250" fill="url(#corridor-floor)" />
          <rect x="0" y="462" width="1280" height="10" fill="#e8eff3" opacity="0.8" />
          {/* perspective corridor lines */}
          <line x1="640" y1="140" x2="0" y2="470" stroke="#c7d5dd" strokeWidth="2" />
          <line x1="640" y1="140" x2="1280" y2="470" stroke="#c7d5dd" strokeWidth="2" />
          <line x1="640" y1="140" x2="640" y2="470" stroke="#dbe7ee" strokeWidth="1.5" />
          {/* fluorescent lights */}
          {[180, 430, 680, 930, 1080].map((x, i) => (
            <g key={x}>
              <rect x={x - 70} y={72 + i * 6} width="140" height="18" rx="4" fill="#f8fafc" opacity="0.92" />
              <rect x={x - 62} y={76 + i * 6} width="124" height="10" rx="3" fill="#dff4ff" opacity="0.9" />
            </g>
          ))}
          {/* ICU sign */}
          <rect x="860" y="220" width="150" height="54" rx="6" fill="#edf7fb" stroke="#7dd3fc" strokeWidth="2" />
          <text x="935" y="254" textAnchor="middle" fontSize="24" fontFamily="monospace" fill="#0f766e">ICU</text>
          {/* waiting chairs */}
          {[120, 250, 380, 760, 890, 1020].map((x) => (
            <g key={x}>
              <rect x={x} y="430" width="92" height="18" rx="6" fill="#5f7f93" />
              <rect x={x + 4} y="448" width="10" height="58" rx="3" fill="#64748b" />
              <rect x={x + 78} y="448" width="10" height="58" rx="3" fill="#64748b" />
              <rect x={x + 8} y="392" width="76" height="42" rx="8" fill="#7b93a3" />
            </g>
          ))}
          {/* taped chair */}
          <rect x="372" y="430" width="42" height="10" rx="2" fill="#d6c7a1" opacity="0.9" />
          <rect x="386" y="423" width="10" height="24" rx="2" fill="#d6c7a1" opacity="0.85" />
          {/* reception desk */}
          <rect x="520" y="350" width="240" height="120" rx="8" fill="#8ea3b0" />
          <rect x="535" y="365" width="210" height="42" rx="4" fill="#c8d8e1" />
          <rect x="700" y="320" width="36" height="42" rx="3" fill="#334155" />
          <rect x="704" y="324" width="28" height="24" rx="2" fill="#93c5fd" opacity="0.8" />
          {/* wall marks / notices */}
          <rect x="180" y="250" width="70" height="90" rx="3" fill="#f8fafc" opacity="0.75" />
          <rect x="190" y="260" width="50" height="8" rx="2" fill="#94a3b8" opacity="0.6" />
          <rect x="190" y="276" width="40" height="8" rx="2" fill="#94a3b8" opacity="0.45" />
        </svg>
      )}

      {bgId === 'icu' && (
        <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
          <defs>
            <linearGradient id="icu-wall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f1a28" />
              <stop offset="100%" stopColor="#080e17" />
            </linearGradient>
          </defs>
          <rect width="1280" height="720" fill="url(#icu-wall)" />

          <rect x="40" y="40" width="260" height="460" fill="#172536" opacity="0.65" />
          <rect x="980" y="40" width="260" height="460" fill="#172536" opacity="0.65" />
          <rect x="320" y="250" width="640" height="60" rx="4" fill="#1e293b" stroke="#334155" strokeWidth="2" />

          <rect x="810" y="135" width="190" height="125" rx="8" fill="#090d14" stroke="#475569" strokeWidth="4" />
          <path
            d="M825 198 L855 198 L866 180 L876 218 L888 158 L900 226 L910 198 L945 198 L956 184 L966 198 L985 198"
            fill="none"
            stroke="#22c55e"
            strokeWidth="2.6"
            className="ecg-line"
          />
          <text x="828" y="158" className="font-mono text-[12px] font-bold" fill="#22c55e">
            HR 72
          </text>
          <text x="935" y="158" className="font-mono text-[11px]" fill="#38bdf8">
            SpO2 97%
          </text>

          <line x1="365" y1="120" x2="365" y2="520" stroke="#94a3b8" strokeWidth="5" />
          <rect x="336" y="135" width="26" height="48" rx="6" fill="#bae6fd" opacity="0.7" />

          <rect x="380" y="420" width="520" height="190" rx="12" fill="#e2e8f0" />
          <rect x="380" y="470" width="520" height="140" rx="8" fill="#94a3b8" opacity="0.45" />
          <rect x="360" y="380" width="24" height="240" rx="4" fill="#475569" />
          <rect x="896" y="395" width="22" height="225" rx="4" fill="#475569" />
        </svg>
      )}
        </>
      )}
      </div>

      {/* Volumetric Sun / Dawn / Window Light Glow */}
      <div
        className="pointer-events-none absolute inset-0 mix-blend-screen transition-opacity duration-700"
        style={{ background: lighting.beam }}
      />

      {/* Sunbreak Diagonal Rays (Cafeteria afternoon sunbreak) */}
      {weather === 'sunbreak' && (
        <div
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{
            background:
              'linear-gradient(125deg, transparent 22%, rgba(254, 240, 138, 0.22) 44%, rgba(253, 224, 71, 0.08) 60%, transparent 78%)',
          }}
        />
      )}

      {/* Drifting Light Dust Particles (Wuthering Waves style ambient motes) */}
      {bgId !== 'icu' && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {dustMotes.map((m) => (
            <span
              key={m.id}
              className="dust-mote absolute rounded-full blur-[0.5px]"
              style={{
                left: m.left,
                top: m.top,
                width: `${m.size}px`,
                height: `${m.size}px`,
                backgroundColor: lighting.dustColor,
                boxShadow: `0 0 ${m.size * 3}px ${lighting.dustColor}`,
                animationDuration: m.duration,
                animationDelay: m.delay,
              }}
            />
          ))}
        </div>
      )}

      {/* Animated Rain Overlay when weather === 'rain' */}
      {weather === 'rain' && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {rainDrops.map((d) => (
            <span
              key={d.id}
              className="rain-streak absolute top-0 w-[1.5px] h-16 bg-gradient-to-b from-transparent via-sky-200/75 to-transparent"
              style={{
                left: d.left,
                animationDuration: d.duration,
                animationDelay: d.delay,
                opacity: d.opacity,
              }}
            />
          ))}
        </div>
      )}

      {/* Atmospheric depth fog & vignette */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05070d] via-[#080c14]/25 to-[#060910]/55" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(0,0,0,0.45)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/45 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/55 to-transparent" />
    </div>
  );
}
