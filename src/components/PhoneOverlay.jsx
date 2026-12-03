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
        <span className="font-mono text-[10px] text-emerald-400">12:42 PM</span>
      </div>

      {/* Shaky Sedan Photo Thumbnail */}
      <div className="mb-2 rounded-xl border border-white/10 bg-slate-900 p-1.5 sm:p-2">
        <svg viewBox="0 0 240 85" className="w-full h-11 sm:h-16 rounded bg-slate-800">
          <rect width="240" height="85" fill="#334155" />
          <rect x="0" y="58" width="240" height="27" fill="#1e293b" />
          {/* Curb */}
          <rect x="0" y="54" width="240" height="5" fill="#94a3b8" />
          {/* Silver Sedan */}
          <path d="M40 52 L55 32 L135 30 L175 44 L195 48 L195 58 L35 58 Z" fill="#cbd5e1" />
          <circle cx="70" cy="58" r="10" fill="#0f172a" />
          <circle cx="162" cy="58" r="10" fill="#0f172a" />
          <text x="12" y="16" className="font-mono text-[8px]" fill="#e2e8f0">
            IMG_4047.JPG (shaky angle)
          </text>
        </svg>
        <p className="mt-1 text-[10px] text-slate-400 leading-tight">{overlay.photoCaption}</p>
      </div>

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
