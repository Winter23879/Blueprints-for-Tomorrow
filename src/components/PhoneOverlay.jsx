import React, { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

export function PhoneOverlay({ overlay }) {
  const phoneRef = useRef(null);

  useGSAP(
    () => {
      if (!phoneRef.current) return;
      gsap.fromTo(
        phoneRef.current,
        { y: 28, opacity: 0, scale: 0.94 },
        { y: 0, opacity: 1, scale: 1, duration: 0.45, ease: 'back.out(1.4)' }
      );
    },
    { dependencies: [overlay?.messages?.length] }
  );

  if (!overlay) return null;

  return (
    <div
      ref={phoneRef}
      className="pointer-events-none absolute right-3 sm:right-[10%] top-[58px] sm:top-[12%] z-20 w-[225px] sm:w-80 rounded-2xl sm:rounded-[28px] border-2 border-slate-700 bg-[#0d131d]/95 p-2.5 sm:p-3 shadow-[0_25px_70px_rgba(0,0,0,0.75)] backdrop-blur-xl"
    >
      {/* Phone Notch & Group Title */}
      <div className="mx-auto mb-2 h-1.5 w-14 rounded-full bg-slate-700" />
      <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-2.5 px-1">
        <span className="text-xs font-semibold text-white">{overlay.groupName}</span>
        <span className="font-mono text-[10px] text-emerald-400">{overlay.time || '12:42 PM'}</span>
      </div>

      {/* Photo Thumbnail */}
      {(overlay.photoCaption || overlay.photoLabel) && (
        <div className="mb-2 rounded-xl border border-white/10 bg-slate-900 p-1.5 sm:p-2">
          <svg viewBox="0 0 240 90" className="w-full h-11 sm:h-16 rounded bg-slate-800">
            <defs>
              <linearGradient id="phone-photo-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#64748b" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
            </defs>
            <rect width="240" height="90" fill="url(#phone-photo-sky)" />
            <rect x="0" y="60" width="240" height="30" fill="#1e293b" />
            <rect x="0" y="56" width="240" height="5" fill="#94a3b8" opacity="0.8" />
            <path d="M44 54 L60 34 L138 32 L176 46 L196 50 L196 60 L38 60 Z" fill="#cbd5e1" opacity="0.92" />
            <rect x="72" y="38" width="30" height="14" rx="2" fill="#93c5fd" opacity="0.35" />
            <circle cx="74" cy="60" r="10" fill="#0f172a" />
            <circle cx="164" cy="60" r="10" fill="#0f172a" />
            <circle cx="74" cy="60" r="4" fill="#64748b" />
            <circle cx="164" cy="60" r="4" fill="#64748b" />
            <rect x="8" y="8" width="108" height="14" rx="3" fill="#0f172a" opacity="0.45" />
            <text x="12" y="18" className="font-mono text-[8px]" fill="#e2e8f0">
              {overlay.photoLabel || 'IMG_4047.JPG'}
            </text>
          </svg>
          {overlay.photoCaption && (
            <p className="mt-1 text-[10px] text-slate-400 leading-tight">{overlay.photoCaption}</p>
          )}
        </div>
      )}

      {/* Chat Messages */}
      <div className="space-y-1 sm:space-y-1.5">
        {overlay.messages.map((m, idx) => (
          <div
            key={idx}
            className={`rounded-xl px-2 py-1 sm:px-2.5 sm:py-1.5 text-[10px] sm:text-[11px] leading-snug ${
              m.isSelf
                ? 'ml-6 bg-sky-600/85 text-white'
                : 'mr-4 bg-white/10 text-slate-100'
            }`}
          >
            {!m.isSelf && (
              <span className="block font-semibold text-[10px] text-amber-300">{m.sender}</span>
            )}
            <span>{m.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
