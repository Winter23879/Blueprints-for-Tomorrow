import React from 'react';
import { Bookmark, Highlighter } from 'lucide-react';

const HINDI_DIALOGUE_PATTERN =
  /^([\u201C"](?:Dev|Rakesh|Swetha|Swapna|Haan|Nahi|Bas|Toh|Kya|Acha|Achha|Accha|Theek|Done|Hall mein|Teen|Do|Ek)[,!?.]?[\u201D"])$|\b(tu|tera|teri|tere|tujhe|tum|tumhara|tumhare|tumne|hum|humne|humein|main|maine|mera|meri|mere|mujhe|aap|aapka|aapke|aapko|yahan|wahan|abhi|kya|kyun|kaise|kaunsa|kaun|kahan|kitna|kab|nahi|haan|theek|hai|hain|ho|tha|thi|the|hoon|kar|karo|karna|karungi|karunga|karte|karti|raha|rahi|rahe|bolo|bol|bola|chup|chal|uth|ruk|shukriya|aiyo|arey|bhai|dada|dadi|dadaji|mama|beta|ghar|paani|khana|chai|kutta|bartan|zindagi|aaj|kal|subah|raat|shaam|baat|dil|dimaag|papa|mummy|nawabzada|majdoor|gawar|ban ke|khushboo|udaa|chalke|waise|chill|sahi|galti|apply|promise|goodnight|muh|nikal|kasam|gaya|gayi|aaye|aaya|aayi|aage|dhyaan|rakhunga|oye|kha|pehle|bahar|andar|upar|neeche|ko|aane|lagi|toh|bas|pakdi|woh|naam|chahiye|kuch|pata|matlab|liye|bata|dekh|chhe|saal|bachchi|bachche|ladki|ladka|aadmi|aurat|dono|ek|do|teen|chaar|paanch|chheh|saat|aath|nau|das|pandrah|chhabbis|baje|rupaye|rupaya|paise|paisa|likha|likhi|padh|padho|sote|sota|gira|gir|jayenge|rakh|rakha|sakta|sakti|baad|yaar|didi|akka|amma|saar|ji|bilkul|zaroorat|maafi|gandi|thoda|zyada|kam|bahut|bhookha|jhooth|sach|khatam|shuru|pichhle|agli|agle|baar|apne|apni|unki|unke|unka|iska|iski|iske|uski|uske|uska|rasam|namak|choti|darwaze|manzil|teesri|dost|purani|mahine|tareekh|banaungi|banauaga|daalungi|bulaungi|chalta|chalti|samajh|poochh|poochho|poochha|sofe|sofa|kamra|idli|sambhar|bhej|behen|tareeke|waala|kisne|kaha|chhod)\b/i;

function renderInlineFormatting(text, keyPrefix = 'seg') {
  const tokens = String(text || '').split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return <strong key={`${keyPrefix}-b-${i}`}>{tok.slice(2, -2)}</strong>;
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      return <em key={`${keyPrefix}-i-${i}`}>{tok.slice(1, -1)}</em>;
    }
    return tok;
  });
}

function renderWithHindiItalics(text) {
  const parts = String(text || '').split(/(\u201C[^\u201D]+\u201D|"[^"]+")/g);
  return parts.map((part, idx) => {
    const isQuoted =
      (part.startsWith('\u201C') && part.endsWith('\u201D')) ||
      (part.startsWith('"') && part.endsWith('"'));
    if (isQuoted && HINDI_DIALOGUE_PATTERN.test(part)) {
      return (
        <em key={idx} className="ir-prose__hindi">
          {renderInlineFormatting(part, `h-${idx}`)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{renderInlineFormatting(part, `t-${idx}`)}</React.Fragment>;
  });
}

function renderParagraphInner(p, preserveVerseBreaks = false) {
  if (p.type === 'lyric') {
    return (
      <p className="ir-prose__lyric" style={{ marginBottom: 0, whiteSpace: 'pre-line' }}>
        {p.text}
      </p>
    );
  }
  if (p.type === 'opening') {
    return (
      <p
        className="ir-prose__opening"
        style={{ marginBottom: 0, whiteSpace: preserveVerseBreaks ? 'pre-line' : undefined }}
      >
        {renderWithHindiItalics(p.text)}
      </p>
    );
  }
  if (p.type === 'monologue') {
    return (
      <p
        className="ir-prose__monologue"
        style={{ marginBottom: 0, whiteSpace: preserveVerseBreaks ? 'pre-line' : undefined }}
      >
        {p.text}
      </p>
    );
  }
  return (
    <p style={{ marginBottom: 0, whiteSpace: preserveVerseBreaks ? 'pre-line' : undefined }}>
      {renderWithHindiItalics(p.text)}
      {p.thoughtTail && (
        <>
          {' '}
          <span className="ir-prose__thought">{p.thoughtTail}</span>
        </>
      )}
    </p>
  );
}

export function ChapterProseBody({
  paragraphs = [],
  readSize = 1.28,
  preserveVerseBreaks = false,
  interactive = false,
  activeHighlights,
  activeBookmark = null,
  chapterId = '',
  selectedLineIdx = null,
  onSelectLine,
  onToggleHighlight,
  onSaveBookmark,
}) {
  return (
    <div className="ir-prose" style={{ fontSize: `${readSize}rem` }}>
      {paragraphs.map((p, idx) => {
        if (!p) return null;
        if (p.type === 'break') {
          return (
            <div key={idx} className="ir-prose__scene-break" aria-hidden="true">
              ✦ ✦ ✦
            </div>
          );
        }

        if (!interactive) {
          return (
            <div key={idx} style={{ marginBottom: '1.25em' }}>
              {renderParagraphInner(p, preserveVerseBreaks)}
            </div>
          );
        }

        const isHl = Boolean(activeHighlights?.has(idx));
        const isBm =
          activeBookmark?.chapter_id === chapterId && activeBookmark?.paragraph_idx === idx;
        const isSelected = selectedLineIdx === idx;
        const fullParaText = `${p.text || ''} ${p.thoughtTail || ''}`.trim();

        const lineCls = [
          'ir-prose-line ir-prose-line--interactive',
          isHl ? 'ir-prose-line--highlighted' : '',
          isBm ? 'ir-prose-line--bookmarked' : '',
        ]
          .filter(Boolean)
          .join(' ');

        return (
          <div key={idx} style={{ marginBottom: '1.25em' }}>
            <div
              data-para-idx={idx}
              className={lineCls}
              onClick={() => onSelectLine && onSelectLine((curr) => (curr === idx ? null : idx))}
            >
              {renderParagraphInner(p, preserveVerseBreaks)}
            </div>

            {isSelected && (
              <div className="ir-line-tools">
                <button
                  type="button"
                  onClick={() => onToggleHighlight && onToggleHighlight(idx, fullParaText)}
                  className="ir-comment-action"
                  style={{ color: isHl ? 'var(--gold)' : 'var(--ink)' }}
                >
                  <Highlighter className="w-3.5 h-3.5" />
                  <span>{isHl ? 'Remove highlight' : 'Highlight'}</span>
                </button>

                <span className="ir-sep" style={{ height: '0.9rem' }} aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => onSaveBookmark && onSaveBookmark(idx)}
                  className="ir-comment-action"
                  style={{ color: isBm ? 'var(--oxblood)' : 'var(--ink)' }}
                >
                  <Bookmark
                    className="w-3.5 h-3.5"
                    style={{ fill: isBm ? 'currentColor' : 'none' }}
                  />
                  <span>{isBm ? 'Saved till here' : 'Save till this line'}</span>
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
