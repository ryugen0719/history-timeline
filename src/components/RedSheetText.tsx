import { useMemo, type KeyboardEvent, type MouseEvent } from 'react';
import type { HistoricalEvent } from '../types/timeline';

interface RedSheetTextProps {
  text: string;
  keyTerms?: string[];
  enabled: boolean;
  scopeKey: string;
  revealedKeys: ReadonlySet<string>;
  onToggleTerm: (termKey: string) => void;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function getEventKeyTerms(event: HistoricalEvent): string[] {
  const seen = new Set<string>();
  const terms: string[] = [];

  const pushTerm = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed.length < 2) return;
    if (seen.has(trimmed)) return;
    seen.add(trimmed);
    terms.push(trimmed);
  };

  if (event.key_terms && event.key_terms.length > 0) {
    for (const term of event.key_terms) {
      pushTerm(term);
    }
  } else {
    // Fallback for custom imported datasets without explicit key_terms
    for (const person of event.people) {
      pushTerm(person);
    }
  }

  return terms;
}

interface TextSegment {
  type: 'plain' | 'term';
  value: string;
  matchIndex: number;
}

function splitTextByTerms(text: string, keyTerms: string[]): TextSegment[] {
  const uniqueSorted = Array.from(
    new Set(keyTerms.map((t) => t.trim()).filter((t) => t.length >= 2))
  ).sort((a, b) => b.length - a.length);

  if (uniqueSorted.length === 0) {
    return [{ type: 'plain', value: text, matchIndex: -1 }];
  }

  const pattern = new RegExp(
    `(${uniqueSorted.map(escapeRegExp).join('|')})`,
    'g'
  );
  const segments: TextSegment[] = [];
  let lastIndex = 0;
  let matchIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const idx = match.index ?? 0;
    const matched = match[0];
    if (idx > lastIndex) {
      segments.push({
        type: 'plain',
        value: text.slice(lastIndex, idx),
        matchIndex: -1,
      });
    }
    segments.push({
      type: 'term',
      value: matched,
      matchIndex,
    });
    matchIndex += 1;
    lastIndex = idx + matched.length;
  }

  if (lastIndex < text.length) {
    segments.push({
      type: 'plain',
      value: text.slice(lastIndex),
      matchIndex: -1,
    });
  }

  return segments.length > 0
    ? segments
    : [{ type: 'plain', value: text, matchIndex: -1 }];
}

export function RedSheetText({
  text,
  keyTerms,
  enabled,
  scopeKey,
  revealedKeys,
  onToggleTerm,
}: RedSheetTextProps) {
  const segments = useMemo(() => {
    if (!enabled || !text || !keyTerms || keyTerms.length === 0) {
      return null;
    }
    const result = splitTextByTerms(text, keyTerms);
    return result.some((s) => s.type === 'term') ? result : null;
  }, [enabled, text, keyTerms]);

  if (!segments) {
    return <>{text}</>;
  }

  return (
    <>
      {segments.map((segment, idx) => {
        if (segment.type === 'plain') {
          return <span key={idx}>{segment.value}</span>;
        }

        const termKey = `${scopeKey}:${segment.matchIndex}:${segment.value}`;
        const isRevealed = revealedKeys.has(termKey);

        const handleClick = (e: MouseEvent<HTMLSpanElement>) => {
          e.stopPropagation();
          onToggleTerm(termKey);
        };

        const handleKeyDown = (e: KeyboardEvent<HTMLSpanElement>) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onToggleTerm(termKey);
          }
        };

        return (
          <span
            key={termKey}
            role="button"
            tabIndex={0}
            aria-pressed={isRevealed}
            aria-label={
              isRevealed
                ? `${segment.value}（タップして隠す）`
                : '暗記語句（タップして表示）'
            }
            title={isRevealed ? 'タップして隠す' : 'タップして表示'}
            data-redsheet-term="true"
            data-revealed={isRevealed ? 'true' : 'false'}
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            className={`inline align-baseline px-1.5 py-0.5 sm:px-1 sm:py-0 mx-0.5 rounded-[3px] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1C1917] ${
              isRevealed
                ? 'bg-[#FEF2F2] text-[#9A3412] font-semibold border-b border-[#9A3412]/45 hover:bg-[#FEE2E2]'
                : 'bg-[#9A3412] text-transparent select-none hover:bg-[#7C2D12]'
            }`}
          >
            {segment.value}
          </span>
        );
      })}
    </>
  );
}
