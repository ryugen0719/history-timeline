import type {
  DatePrecision,
  EventColorsMap,
  HistoricalEvent,
  TimelineGranularity,
} from '../types/timeline';
import {
  parseHistoricalDate,
  sortEventsChronologically,
} from './timelineParser';

function inferStepDatePrecision(stepDate: string): DatePrecision {
  const raw = stepDate.trim();
  if (!raw || raw === '不明') return 'unknown';
  if (raw.includes('世紀')) return 'century';
  if (
    raw.includes('年代') ||
    raw.includes('前半') ||
    raw.includes('後半') ||
    raw.includes('〜') ||
    raw.includes('–')
  ) {
    return 'period';
  }
  if (/\d{3,4}\s*[-/年.]\s*\d{1,2}\s*[-/月.]\s*\d{1,2}/.test(raw)) {
    return 'day';
  }
  if (/\d{3,4}\s*[-/年.]\s*\d{1,2}|年(春|夏|秋|冬|末|初)/.test(raw)) {
    return 'month';
  }
  return 'year';
}

export const STEP_ID_DELIMITER = '::step-';

export function buildStepEventId(
  parentEventId: string,
  stepIndex: number
): string {
  return `${parentEventId}${STEP_ID_DELIMITER}${stepIndex}`;
}

export function parseStepEventId(
  id: string
): { parentEventId: string; stepIndex: number } | null {
  const idx = id.lastIndexOf(STEP_ID_DELIMITER);
  if (idx === -1) return null;
  const parentEventId = id.slice(0, idx);
  const rawStep = id.slice(idx + STEP_ID_DELIMITER.length);
  const stepIndex = Number.parseInt(rawStep, 10);
  if (!parentEventId || !Number.isInteger(stepIndex) || stepIndex < 0) {
    return null;
  }
  return { parentEventId, stepIndex };
}

export function getCanonicalEventId(
  eventOrId: HistoricalEvent | string
): string {
  if (typeof eventOrId === 'string') {
    return parseStepEventId(eventOrId)?.parentEventId ?? eventOrId;
  }
  return eventOrId.step_meta?.parentEventId ?? eventOrId.id;
}

export function resolveEventColorId(
  ev: HistoricalEvent,
  eventColors: EventColorsMap
) {
  return (
    eventColors[ev.id] ??
    (ev.step_meta ? eventColors[ev.step_meta.parentEventId] : undefined)
  );
}

/**
 * Decomposes grouped HistoricalEvents (each containing 1..N `flow_steps`)
 * into individual step-level HistoricalEvent cards placed at their exact dates,
 * while preserving full parent flow context in `step_meta` and `flow_steps`.
 */
export function decomposeEventsToStepEvents(
  events: HistoricalEvent[]
): HistoricalEvent[] {
  const result: HistoricalEvent[] = [];

  for (const ev of events) {
    const steps = ev.flow_steps ?? [];
    if (steps.length === 0) {
      result.push({
        ...ev,
        id: buildStepEventId(ev.id, 0),
        sort_key: undefined,
        step_meta: {
          parentEventId: ev.id,
          parentTitle: ev.title,
          stepIndex: 0,
          stepTotal: 1,
        },
      });
      continue;
    }

    const isSingleStep = steps.length === 1;
    let prevSortValue: number | null = null;
    let prevYear: number | null = null;

    steps.forEach((step, idx) => {
      const stepDate = step.date?.trim() || ev.date;
      const stepPrecision = inferStepDatePrecision(stepDate);
      const parsed = parseHistoricalDate(stepDate, stepPrecision);

      let stepSortKey: number | undefined;
      if (
        prevSortValue !== null &&
        !parsed.isUnknown &&
        parsed.yearApprox !== null &&
        prevYear === parsed.yearApprox &&
        parsed.sortValue <= prevSortValue
      ) {
        stepSortKey = prevSortValue + 1;
      }

      if (!parsed.isUnknown) {
        prevSortValue = stepSortKey ?? parsed.sortValue;
        prevYear = parsed.yearApprox;
      }

      result.push({
        ...ev,
        id: buildStepEventId(ev.id, idx),
        date: stepDate,
        date_precision: stepPrecision,
        title: step.title,
        description: step.detail?.trim() || ev.description,
        event_kind: step.kind ?? ev.event_kind,
        war: step.war ?? (isSingleStep ? ev.war : undefined),
        treaty: step.treaty ?? (isSingleStep ? ev.treaty : undefined),
        alliance: step.alliance ?? (isSingleStep ? ev.alliance : undefined),
        conference:
          step.conference ?? (isSingleStep ? ev.conference : undefined),
        flow_steps: steps,
        sort_key: stepSortKey,
        step_meta: {
          parentEventId: ev.id,
          parentTitle: ev.title,
          stepIndex: idx,
          stepTotal: steps.length,
        },
      });
    });
  }

  return sortEventsChronologically(result, 'asc');
}

/**
 * Finds IDs of all sibling step events that belong to the same parent flow
 * as `selectedEvent` (excluding `selectedEvent` itself).
 */
export function findSameFlowSiblingIds(
  selectedEvent: HistoricalEvent | null,
  candidateEvents: HistoricalEvent[]
): Set<string> {
  const ids = new Set<string>();
  const parentId = selectedEvent?.step_meta?.parentEventId;
  if (!selectedEvent || !parentId) return ids;

  for (const ev of candidateEvents) {
    if (
      ev.id !== selectedEvent.id &&
      ev.step_meta?.parentEventId === parentId
    ) {
      ids.add(ev.id);
    }
  }
  return ids;
}

/**
 * Maps an active selection cleanly when toggling between
 * `'steps'` (individual step cards) and `'flows'` (grouped parent flows).
 */
export function mapSelectionAcrossGranularity(
  currentSelectedId: string | null,
  nextGranularity: TimelineGranularity,
  allFlowEvents: HistoricalEvent[]
): string | null {
  if (!currentSelectedId) return null;
  const canonicalId = getCanonicalEventId(currentSelectedId);
  const parent = allFlowEvents.find((ev) => ev.id === canonicalId);
  if (!parent) return null;

  if (nextGranularity === 'flows') {
    return parent.id;
  }

  const parsed = parseStepEventId(currentSelectedId);
  const maxIdx = Math.max(0, (parent.flow_steps?.length ?? 1) - 1);
  const targetIdx = parsed ? Math.min(parsed.stepIndex, maxIdx) : 0;
  return buildStepEventId(parent.id, targetIdx);
}
