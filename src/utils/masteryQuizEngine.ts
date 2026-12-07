import { resolveChronoBand } from '../data/printRelations';
import type { HistoricalEvent } from '../types/timeline';
import {
  extractEventUnit,
  parseHistoricalDate,
  parseUnitMeta,
} from './timelineParser';

export type QuizScopeId = 'all' | 'part1' | 'part2' | 'part3' | 'weak';
export type QuizModeId = 'mixed' | 'chronology' | 'causality' | 'contemporaneous';

export interface ChronologyQuizQuestion {
  id: string;
  kind: 'chronology';
  prompt: string;
  items: Array<{
    eventId: string;
    title: string;
    date: string;
    unitNumber: string;
    unitShort: string;
    sortYear: number;
  }>;
  correctOrderIds: string[];
  explanation: string;
}

export interface ChoiceQuizQuestion {
  id: string;
  kind: 'causality' | 'contemporaneous';
  subkind: 'cause' | 'consequence' | 'same-era';
  prompt: string;
  targetEventId: string;
  targetDate: string;
  targetUnitLabel: string;
  choices: Array<{
    id: string;
    text: string;
    meta?: string;
    eventId: string;
  }>;
  correctChoiceId: string;
  explanation: string;
}

export type MasteryQuizQuestion = ChronologyQuizQuestion | ChoiceQuizQuestion;

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getNumericStartYear(ev: HistoricalEvent): number | null {
  const parsed = parseHistoricalDate(ev.date, ev.date_precision);
  if (parsed.isUnknown || parsed.yearApprox === null) return null;
  return parsed.yearApprox;
}

function getUnitNumberInt(ev: HistoricalEvent): number | null {
  const unit = extractEventUnit(ev);
  if (!unit) return null;
  const meta = parseUnitMeta(unit);
  if (!meta.number) return null;
  const n = Number.parseInt(meta.number, 10);
  return Number.isFinite(n) ? n : null;
}

function filterEventsByQuizScope(
  events: HistoricalEvent[],
  scope: QuizScopeId,
  weakUnitNumbers: string[]
): HistoricalEvent[] {
  if (scope === 'all') return events;
  if (scope === 'part1') {
    return events.filter((e) => {
      const n = getUnitNumberInt(e);
      return n !== null && n >= 20 && n <= 25;
    });
  }
  if (scope === 'part2') {
    return events.filter((e) => {
      const n = getUnitNumberInt(e);
      return n !== null && n >= 26 && n <= 31;
    });
  }
  if (scope === 'part3') {
    return events.filter((e) => {
      const n = getUnitNumberInt(e);
      return n !== null && n >= 32 && n <= 34;
    });
  }
  if (scope === 'weak' && weakUnitNumbers.length > 0) {
    const weakSet = new Set(weakUnitNumbers);
    const matched = events.filter((e) => {
      const n = getUnitNumberInt(e);
      return n !== null && weakSet.has(String(n));
    });
    if (matched.length >= 6) return matched;
  }
  return events;
}

function buildChronologyQuestion(
  pool: HistoricalEvent[],
  fallbackPool: HistoricalEvent[],
  seq: number
): ChronologyQuizQuestion | null {
  const dated = shuffleArray(
    (pool.length >= 6 ? pool : fallbackPool)
      .map((ev) => ({ ev, yr: getNumericStartYear(ev) }))
      .filter(
        (x): x is { ev: HistoricalEvent; yr: number } =>
          x.yr !== null && x.yr >= 1850
      )
  );

  // Pick 4 events separated by at least 2 years so chronological order is 100% unambiguous
  const picked: Array<{ ev: HistoricalEvent; yr: number }> = [];
  for (const cand of dated) {
    if (picked.every((p) => Math.abs(p.yr - cand.yr) >= 2)) {
      picked.push(cand);
      if (picked.length === 4) break;
    }
  }
  if (picked.length < 4) return null;

  const sorted = [...picked].sort((a, b) => a.yr - b.yr);
  const shuffledItems = shuffleArray(
    sorted.map(({ ev, yr }) => {
      const unit = extractEventUnit(ev) ?? '';
      const meta = parseUnitMeta(unit);
      return {
        eventId: ev.id,
        title: ev.title,
        date: ev.date,
        unitNumber: meta.number ?? '',
        unitShort: meta.shortTitle,
        sortYear: yr,
      };
    })
  );

  return {
    id: `chrono-${seq}-${sorted.map((s) => s.ev.id).join('-')}`,
    kind: 'chronology',
    prompt: '次の4つの出来事を、始まった時期が「古い順」に並べ替えてください。',
    items: shuffledItems,
    correctOrderIds: sorted.map((s) => s.ev.id),
    explanation: sorted
      .map((s, idx) => `${idx + 1}. ${s.ev.date}｜${s.ev.title}`)
      .join('\n'),
  };
}

function buildCausalityQuestion(
  target: HistoricalEvent,
  allEvents: HistoricalEvent[],
  seq: number
): ChoiceQuizQuestion | null {
  const hasCause = target.causes.length > 0;
  const hasConsequence = target.consequences.length > 0;
  if (!hasCause && !hasConsequence) return null;

  const askCause =
    hasCause && hasConsequence ? seq % 2 === 0 : hasCause;
  const correctText = askCause ? target.causes[0] : target.consequences[0];

  const distractorPool = shuffleArray(
    allEvents.filter((ev) => {
      if (ev.id === target.id) return false;
      const text = askCause ? ev.causes[0] : ev.consequences[0];
      return Boolean(text && text !== correctText);
    })
  );

  const distractors: Array<{ id: string; text: string; eventId: string }> = [];
  const seenTexts = new Set<string>([correctText]);
  for (const ev of distractorPool) {
    const text = askCause ? ev.causes[0] : ev.consequences[0];
    if (!text || seenTexts.has(text)) continue;
    seenTexts.add(text);
    distractors.push({ id: `opt-${ev.id}`, text, eventId: ev.id });
    if (distractors.length === 3) break;
  }
  if (distractors.length < 3) return null;

  const correctChoiceId = `opt-${target.id}`;
  const choices = shuffleArray([
    { id: correctChoiceId, text: correctText, eventId: target.id },
    ...distractors,
  ]);

  const unitLabel = extractEventUnit(target) ?? '';

  return {
    id: `causal-${seq}-${target.id}-${askCause ? 'cause' : 'conseq'}`,
    kind: 'causality',
    subkind: askCause ? 'cause' : 'consequence',
    prompt: askCause
      ? `「${target.title}（${target.date}）」が起きた主な背景・原因として最も適切なものはどれか。`
      : `「${target.title}（${target.date}）」の結果・影響として最も適切なものはどれか。`,
    targetEventId: target.id,
    targetDate: target.date,
    targetUnitLabel: unitLabel,
    choices,
    correctChoiceId,
    explanation: askCause
      ? `【背景・原因】${correctText}\n【結果・影響】${target.consequences[0] ?? target.description}`
      : `【結果・影響】${correctText}\n【背景・原因】${target.causes[0] ?? target.description}`,
  };
}

function buildContemporaneousQuestion(
  target: HistoricalEvent,
  allEvents: HistoricalEvent[],
  seq: number
): ChoiceQuizQuestion | null {
  const targetBand = resolveChronoBand(target);
  const targetYear = getNumericStartYear(target);
  const targetUnit = extractEventUnit(target);
  if (!targetYear || !targetUnit) return null;

  // Find a same-band event from a DIFFERENT print
  const peers = shuffleArray(
    allEvents.filter((ev) => {
      if (ev.id === target.id) return false;
      const u = extractEventUnit(ev);
      if (!u || u === targetUnit) return false;
      return resolveChronoBand(ev).id === targetBand.id;
    })
  );
  if (peers.length === 0) return null;
  const peer = peers[0];

  // Pick 3 distractors at least 8 years away from targetBand so there is ZERO ambiguity
  const farEvents = shuffleArray(
    allEvents.filter((ev) => {
      if (ev.id === target.id || ev.id === peer.id) return false;
      const yr = getNumericStartYear(ev);
      if (!yr || yr < 1850) return false;
      return (
        Math.abs(yr - targetYear) >= 8 &&
        resolveChronoBand(ev).id !== targetBand.id
      );
    })
  );
  if (farEvents.length < 3) return null;

  const pickedFar = farEvents.slice(0, 3);
  const peerMeta = parseUnitMeta(extractEventUnit(peer) ?? '');
  const targetMeta = parseUnitMeta(targetUnit);

  const correctChoiceId = `opt-${peer.id}`;
  const choices = shuffleArray([
    {
      id: correctChoiceId,
      text: peer.title,
      meta: peerMeta.number
        ? `プリント${peerMeta.number}・${peerMeta.shortTitle}`
        : undefined,
      eventId: peer.id,
    },
    ...pickedFar.map((ev) => {
      const m = parseUnitMeta(extractEventUnit(ev) ?? '');
      return {
        id: `opt-${ev.id}`,
        text: ev.title,
        meta: m.number ? `プリント${m.number}・${m.shortTitle}` : undefined,
        eventId: ev.id,
      };
    }),
  ]);

  return {
    id: `contemp-${seq}-${target.id}-${peer.id}`,
    kind: 'contemporaneous',
    subkind: 'same-era',
    prompt: `「${target.title}（${target.date}／プリント${targetMeta.number ?? ''}）」と同じ時期（${targetBand.label}）に、別のプリント・地域で起きていた出来事はどれか。`,
    targetEventId: peer.id,
    targetDate: peer.date,
    targetUnitLabel: extractEventUnit(peer) ?? '',
    choices,
    correctChoiceId,
    explanation: `同じ「${targetBand.label}」に起きたのは「${peer.title}（${peer.date}）」です。他の選択肢の年代：${pickedFar
      .map((e) => `${e.title.slice(0, 14)}…（${e.date}）`)
      .join(' / ')}`,
  };
}

/**
 * Generates an exam-ready set of chronology, causality, and contemporaneous questions.
 */
export function generateMasteryQuiz(params: {
  allEvents: HistoricalEvent[];
  scope: QuizScopeId;
  mode: QuizModeId;
  count: number;
  weakUnitNumbers?: string[];
}): MasteryQuizQuestion[] {
  const { allEvents, scope, mode, count, weakUnitNumbers = [] } = params;
  const scopedEvents = filterEventsByQuizScope(
    allEvents,
    scope,
    weakUnitNumbers
  );
  const shuffledScoped = shuffleArray(scopedEvents);

  const questions: MasteryQuizQuestion[] = [];
  const usedTargets = new Set<string>();

  const desiredKinds: Array<'chronology' | 'causality' | 'contemporaneous'> =
    [];
  for (let i = 0; i < count; i++) {
    if (mode === 'chronology') {
      desiredKinds.push('chronology');
    } else if (mode === 'causality') {
      desiredKinds.push('causality');
    } else if (mode === 'contemporaneous') {
      desiredKinds.push('contemporaneous');
    } else {
      // Mixed balanced exam drill: chronology -> causality -> contemporaneous cycle
      const cycle: Array<'chronology' | 'causality' | 'contemporaneous'> = [
        'chronology',
        'causality',
        'contemporaneous',
        'causality',
        'chronology',
      ];
      desiredKinds.push(cycle[i % cycle.length]);
    }
  }

  let cursor = 0;
  for (let idx = 0; idx < desiredKinds.length; idx++) {
    const kind = desiredKinds[idx];
    let created: MasteryQuizQuestion | null = null;

    if (kind === 'chronology') {
      created = buildChronologyQuestion(scopedEvents, allEvents, idx);
    } else if (kind === 'causality') {
      for (let tries = 0; tries < shuffledScoped.length; tries++) {
        const cand = shuffledScoped[(cursor + tries) % shuffledScoped.length];
        if (usedTargets.has(`c-${cand.id}`)) continue;
        const q = buildCausalityQuestion(cand, allEvents, idx);
        if (q) {
          usedTargets.add(`c-${cand.id}`);
          cursor += tries + 1;
          created = q;
          break;
        }
      }
    } else if (kind === 'contemporaneous') {
      for (let tries = 0; tries < shuffledScoped.length; tries++) {
        const cand = shuffledScoped[(cursor + tries) % shuffledScoped.length];
        if (usedTargets.has(`t-${cand.id}`)) continue;
        const q = buildContemporaneousQuestion(cand, allEvents, idx);
        if (q) {
          usedTargets.add(`t-${cand.id}`);
          cursor += tries + 1;
          created = q;
          break;
        }
      }
    }

    // Fallback to causality or chronology if contemporaneous couldn't find a same-era peer
    if (!created) {
      const fallbackCand =
        shuffledScoped[idx % Math.max(1, shuffledScoped.length)];
      if (fallbackCand) {
        created =
          buildCausalityQuestion(fallbackCand, allEvents, idx + 100) ??
          buildChronologyQuestion(scopedEvents, allEvents, idx + 100);
      }
    }

    if (created) {
      questions.push(created);
    }
  }

  return questions;
}
