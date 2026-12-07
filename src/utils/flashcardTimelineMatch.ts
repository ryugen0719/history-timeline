import { INITIAL_FLASHCARDS } from '../data/initialFlashcards';
import type { Flashcard, SrsProgressMap } from '../types/flashcards';
import type { HistoricalEvent } from '../types/timeline';
import { getSrsProgress, isCardDue } from './srsEngine';
import {
  extractEventUnit,
  parseUnitMeta,
  sortEventsChronologically,
} from './timelineParser';

export const STORAGE_KEY_REVIEWED_UNITS = 'chrononote_reviewed_units_v1';
export const STORAGE_KEY_QUIZ_HISTORY = 'chrononote_mastery_quiz_history_v1';
const STORAGE_KEY_FC_CARDS = 'chrononote_flashcards_cards_v1';
const STORAGE_KEY_FC_SRS = 'chrononote_flashcards_srs_v1';

export interface QuizSessionRecord {
  id: string;
  timestamp: number;
  scope: string;
  mode: string;
  correct: number;
  total: number;
  wrongEventIds: string[];
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[＝=・･\s　「」『』()（）【】、。,．.?!？！:：]/g, '')
    .trim();
}

function extractAnswerTokens(back: string): string[] {
  const cleaned = back.trim();
  if (!cleaned) return [];
  const rawParts = cleaned
    .split(/[、,／/（）()「」『』\s　]+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);

  const tokens = new Set<string>();
  const wholeNorm = normalizeForMatch(cleaned);
  if (wholeNorm.length >= 2 && wholeNorm.length <= 24) {
    tokens.add(wholeNorm);
  }
  for (const part of rawParts) {
    const norm = normalizeForMatch(part);
    if (norm.length >= 2) {
      tokens.add(norm);
    }
  }
  return Array.from(tokens);
}

function extractUnitNumber(label: string | null | undefined): string | null {
  if (!label) return null;
  const m = label.trim().match(/^(\d+)/);
  return m ? m[1] : null;
}

/**
 * Matches a flashcard (from built-in 313 cards or user-added cards) to the single
 * most relevant timeline event so students can jump straight from a missed card
 * into its full historical flow.
 */
export function findMatchingTimelineEvent(
  card: Pick<Flashcard, 'unit' | 'front' | 'back'>,
  allEvents: HistoricalEvent[]
): HistoricalEvent | null {
  if (allEvents.length === 0) return null;

  const cardUnitNum = extractUnitNumber(card.unit);
  const sortedEvents = sortEventsChronologically(allEvents, 'asc');
  const unitEvents = cardUnitNum
    ? sortedEvents.filter(
        (ev) => extractUnitNumber(extractEventUnit(ev)) === cardUnitNum
      )
    : [];

  const candidates = unitEvents.length > 0 ? unitEvents : sortedEvents;
  const answerTokens = extractAnswerTokens(card.back);
  const frontNorm = normalizeForMatch(card.front);

  let bestEvent: HistoricalEvent = candidates[0];
  let bestScore = -1;

  for (const ev of candidates) {
    let score = 0;
    const titleNorm = normalizeForMatch(ev.title);
    const descNorm = normalizeForMatch(ev.description);
    const keyTermsNorm = (ev.key_terms ?? []).map(normalizeForMatch);
    const peopleNorm = (ev.people ?? []).map(normalizeForMatch);
    const stepTextsNorm = (ev.flow_steps ?? []).map((s) =>
      normalizeForMatch(`${s.date} ${s.title} ${s.detail ?? ''}`)
    );
    const causalNorm = normalizeForMatch(
      `${ev.causes.join(' ')} ${ev.consequences.join(' ')}`
    );

    // 1. Score answer tokens (strongest signal)
    for (const token of answerTokens) {
      if (keyTermsNorm.some((kt) => kt === token)) {
        score += 18;
      } else if (
        keyTermsNorm.some((kt) => kt.includes(token) || token.includes(kt))
      ) {
        score += 12;
      }
      if (titleNorm.includes(token)) score += 12;
      if (peopleNorm.some((p) => p.includes(token) || token.includes(p))) {
        score += 10;
      }
      if (stepTextsNorm.some((st) => st.includes(token))) score += 8;
      if (descNorm.includes(token)) score += 6;
      if (causalNorm.includes(token)) score += 4;
    }

    // 2. Score key_terms appearing inside the flashcard question text
    for (const kt of keyTermsNorm) {
      if (kt.length >= 2 && frontNorm.includes(kt)) {
        score += 6;
      }
    }

    // 3. Year mention inside front text matching event date/steps
    const frontYears = card.front.match(/(?:18|19)\d{2}/g) ?? [];
    for (const yr of frontYears) {
      if (ev.date.includes(yr)) score += 5;
      if ((ev.flow_steps ?? []).some((s) => s.date.includes(yr))) score += 5;
    }

    if (score > bestScore) {
      bestScore = score;
      bestEvent = ev;
    }
  }

  return bestEvent;
}

export interface UnitMasterySummary {
  unitLabel: string;
  unitNumber: string;
  shortTitle: string;
  fullTitle: string;
  timelineEventCount: number;
  coreEventCount: number;
  timelineReviewed: boolean;
  flashcardTotal: number;
  flashcardMastered: number;
  flashcardLearning: number;
  flashcardWeak: number;
  flashcardDue: number;
  flashcardMasteryPercent: number;
  combinedMasteryPercent: number;
}

export interface OverallMasterySnapshot {
  units: UnitMasterySummary[];
  totalFlashcards: number;
  totalMasteredFlashcards: number;
  totalWeakFlashcards: number;
  totalDueFlashcards: number;
  reviewedUnitCount: number;
  overallMasteryPercent: number;
  recommendedUnit: UnitMasterySummary | null;
}

export function loadFlashcardStateFromStorage(): {
  cards: Flashcard[];
  srsMap: SrsProgressMap;
} {
  try {
    const rawCards = localStorage.getItem(STORAGE_KEY_FC_CARDS);
    const rawSrs = localStorage.getItem(STORAGE_KEY_FC_SRS);
    const cards: Flashcard[] = rawCards
      ? (JSON.parse(rawCards) as Flashcard[])
      : INITIAL_FLASHCARDS;
    const srsMap: SrsProgressMap = rawSrs
      ? (JSON.parse(rawSrs) as SrsProgressMap)
      : {};
    return {
      cards: cards.length > 0 ? cards : INITIAL_FLASHCARDS,
      srsMap,
    };
  } catch {
    return {
      cards: INITIAL_FLASHCARDS,
      srsMap: {},
    };
  }
}

/**
 * Computes a unified mastery snapshot across all 15 exam prints (20–34),
 * combining flashcard SRS mastery with timeline unit review checkmarks.
 */
export function computeOverallMasterySnapshot(params: {
  availableUnits: string[];
  timelineEvents: HistoricalEvent[];
  reviewedUnits: ReadonlySet<string>;
  cards: Flashcard[];
  srsMap: SrsProgressMap;
  nowMs?: number;
}): OverallMasterySnapshot {
  const {
    availableUnits,
    timelineEvents,
    reviewedUnits,
    cards,
    srsMap,
    nowMs = Date.now(),
  } = params;

  const units: UnitMasterySummary[] = availableUnits.map((unitLabel) => {
    const meta = parseUnitMeta(unitLabel);
    const unitNum = meta.number ?? '';
    const unitEvents = timelineEvents.filter(
      (ev) => extractEventUnit(ev) === unitLabel
    );
    const coreEventCount = unitEvents.filter((ev) => ev.importance === 3).length;

    const unitCards = cards.filter((c) => {
      if (c.suspended) return false;
      if (c.unit === unitLabel) return true;
      return unitNum !== '' && extractUnitNumber(c.unit) === unitNum;
    });

    let mastered = 0;
    let learning = 0;
    let weak = 0;
    let due = 0;

    for (const card of unitCards) {
      const progress = getSrsProgress(srsMap, card.id);
      if (progress.state === 'review' && progress.intervalDays >= 3) {
        mastered += 1;
      } else if (progress.totalReviews > 0) {
        learning += 1;
      }
      const accuracy =
        progress.totalReviews > 0
          ? progress.correctReviews / progress.totalReviews
          : 1;
      if (
        progress.lapses > 0 ||
        progress.state === 'relearning' ||
        (progress.totalReviews > 0 && accuracy < 0.7)
      ) {
        weak += 1;
      }
      if (isCardDue(progress, nowMs) && progress.totalReviews > 0) {
        due += 1;
      }
    }

    const timelineReviewed = reviewedUnits.has(unitLabel);
    const flashcardTotal = unitCards.length;
    const flashcardMasteryPercent =
      flashcardTotal > 0
        ? Math.round(((mastered + learning * 0.4) / flashcardTotal) * 100)
        : 0;

    // Combined mastery: 75% flashcard retention + 25% timeline comprehension check
    const combinedMasteryPercent = Math.min(
      100,
      Math.round(
        flashcardMasteryPercent * 0.75 + (timelineReviewed ? 25 : 0)
      )
    );

    return {
      unitLabel,
      unitNumber: unitNum,
      shortTitle: meta.shortTitle,
      fullTitle: meta.title,
      timelineEventCount: unitEvents.length,
      coreEventCount,
      timelineReviewed,
      flashcardTotal,
      flashcardMastered: mastered,
      flashcardLearning: learning,
      flashcardWeak: weak,
      flashcardDue: due,
      flashcardMasteryPercent,
      combinedMasteryPercent,
    };
  });

  const totalFlashcards = units.reduce((acc, u) => acc + u.flashcardTotal, 0);
  const totalMasteredFlashcards = units.reduce(
    (acc, u) => acc + u.flashcardMastered,
    0
  );
  const totalWeakFlashcards = units.reduce(
    (acc, u) => acc + u.flashcardWeak,
    0
  );
  const totalDueFlashcards = units.reduce((acc, u) => acc + u.flashcardDue, 0);
  const reviewedUnitCount = units.filter((u) => u.timelineReviewed).length;

  const overallMasteryPercent =
    units.length > 0
      ? Math.round(
          units.reduce((acc, u) => acc + u.combinedMasteryPercent, 0) /
            units.length
        )
      : 0;

  // Recommend the print with weak cards first, otherwise the lowest combined mastery
  const recommendedUnit =
    [...units].sort((a, b) => {
      if (b.flashcardWeak !== a.flashcardWeak) {
        return b.flashcardWeak - a.flashcardWeak;
      }
      return a.combinedMasteryPercent - b.combinedMasteryPercent;
    })[0] ?? null;

  return {
    units,
    totalFlashcards,
    totalMasteredFlashcards,
    totalWeakFlashcards,
    totalDueFlashcards,
    reviewedUnitCount,
    overallMasteryPercent,
    recommendedUnit,
  };
}
