import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { toRoman } from '../lib/roman';

export function ChapterSelect({
  chapters,
  valueIdx,
  onChange,
  roman = true,
  darkHud = false,
  fullWidth = false,
  compactMobile = false,
  ariaLabel = 'Jump to Chapter',
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = chapters[valueIdx] || chapters[0];
  const labelFor = (ch) =>
    roman ? `${toRoman(ch.number)} · ${ch.title}` : `Ch ${ch.number}: ${ch.title}`;

  const triggerClass = darkHud
    ? 'inline-flex items-center gap-1.5 bg-transparent text-xs font-semibold text-[#ece3d1] focus:outline-none cursor-pointer max-w-[115px] sm:max-w-[210px]'
    : fullWidth
    ? 'ir-select w-full flex items-center justify-between gap-2'
    : `ir-select inline-flex items-center justify-between gap-2 ${
        compactMobile ? 'max-w-[88px] sm:max-w-[220px]' : 'max-w-[115px] sm:max-w-[220px]'
      }`;

  return (
    <div ref={rootRef} className={fullWidth ? 'relative w-full' : 'relative'}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
        className={triggerClass}
      >
        <span className="truncate">{labelFor(current)}</span>
        <ChevronDown
          className="w-3 h-3 shrink-0 transition-transform"
          style={{
            color: darkHud ? '#c9a86a' : 'var(--ink-muted)',
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className={`ir-chapter-menu ir-thin-scroll ${fullWidth ? 'w-full min-w-0 max-w-full' : ''}`}
          data-theme={darkHud ? 'night' : undefined}
        >
          {chapters.map((ch, idx) => {
            const active = idx === valueIdx;
            return (
              <li key={ch.id} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(idx);
                    setOpen(false);
                  }}
                  className={`ir-chapter-menu__item ${
                    active ? 'ir-chapter-menu__item--active' : ''
                  }`}
                >
                  <span className="ir-chapter-menu__num">
                    {roman ? toRoman(ch.number) : ch.number}
                  </span>
                  <span className="truncate">{ch.title}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
