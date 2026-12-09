import React from 'react';
import { X } from 'lucide-react';

export function AuthorModal({ open, onClose }) {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      style={{ backgroundColor: 'rgba(20, 18, 15, 0.72)', backdropFilter: 'blur(4px)' }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="ir-framed-box w-full max-w-lg p-7 sm:p-9"
        role="dialog"
        aria-modal="true"
        aria-labelledby="author-dialog-title"
      >
        <div className="relative z-10">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="ir-eyebrow" style={{ marginBottom: '0.5rem' }}>
                About the Writer
              </p>
              <h2 id="author-dialog-title" className="ir-heading" style={{ fontSize: '2rem' }}>
                Winter
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close author bio"
              className="ir-icon-btn"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className="mt-5 space-y-4"
            style={{ color: 'var(--ink-soft)', fontSize: '1.04rem', lineHeight: 1.7 }}
          >
            <p>
              I write under Winter mostly so my actual day-job colleagues don&apos;t accidentally stumble into thirty chapters of family arguments over morning tiffin. I work with software during the week and write late at night once the traffic on OMR finally dies down.
            </p>
            <p>
              I built Inkwell Reveries because I got tired of posting chapters onto platforms where they vanish under algorithmic feeds or turn into endless word-count races. I wanted one quiet corner on the internet that actually looks like a book.
            </p>
            <p>
              <em>Cold Filter Coffee</em> started from noticing how much goes unsaid in South Indian middle-class houses—money, pride, old debts, and people who show love by paying a bill without mentioning it. <em>Blueprints for Tomorrow</em> is my attempt at telling a story with rain, sound, and pauses instead of just paragraphs.
            </p>
          </div>

          <div
            className="mt-6 pt-4 flex items-center justify-between gap-3"
            style={{ borderTop: '1px solid var(--rule)' }}
          >
            <span className="ir-small-caps">Chennai · Writing after hours</span>
            <button
              type="button"
              onClick={onClose}
              className="ir-btn ir-btn--solid ir-btn--sm"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
