import type {
  EventFlowStep,
  EventNotationKind,
  HistoricalEvent,
} from '../types/timeline';

export interface NotationVisualMeta {
  kind: EventNotationKind;
  label: string;
  shortMark: string;
  stampClass: string;
  accentTextClass: string;
}

export const NOTATION_META: Record<EventNotationKind, NotationVisualMeta> = {
  war: {
    kind: 'war',
    label: '戦争',
    shortMark: '戦',
    stampClass:
      'bg-[#9A3412] text-[#FBF9F5] border border-[#9A3412]',
    accentTextClass: 'text-[#9A3412]',
  },
  treaty: {
    kind: 'treaty',
    label: '条約',
    shortMark: '条約',
    stampClass:
      'bg-[#FEF9EE] text-[#92400E] border border-[#B45309]/45',
    accentTextClass: 'text-[#92400E]',
  },
  alliance: {
    kind: 'alliance',
    label: '同盟',
    shortMark: '同盟',
    stampClass:
      'bg-[#1E3A8A] text-[#F8FAFC] border border-[#1E3A8A]',
    accentTextClass: 'text-[#1E3A8A]',
  },
  conference: {
    kind: 'conference',
    label: '会議',
    shortMark: '会議',
    stampClass:
      'bg-[#78593A] text-[#FBF9F5] border border-[#78593A]',
    accentTextClass: 'text-[#78593A]',
  },
  economy: {
    kind: 'economy',
    label: '経済',
    shortMark: '経済',
    stampClass:
      'bg-[#166534] text-[#F0FDF4] border border-[#166534]',
    accentTextClass: 'text-[#166534]',
  },
  revolution: {
    kind: 'revolution',
    label: '革命・運動',
    shortMark: '革命',
    stampClass:
      'bg-[#FFF7ED] text-[#C2410C] border border-[#EA580C]/40',
    accentTextClass: 'text-[#C2410C]',
  },
  diplomacy: {
    kind: 'diplomacy',
    label: '外交',
    shortMark: '外交',
    stampClass:
      'bg-[#F1F5F9] text-[#334155] border border-[#64748B]/40',
    accentTextClass: 'text-[#334155]',
  },
  politics: {
    kind: 'politics',
    label: '政治・制度',
    shortMark: '政治',
    stampClass:
      'bg-[#F4F0E8] text-[#44403C] border border-[#A8A29E]/50',
    accentTextClass: 'text-[#44403C]',
  },
};

export function inferNotationKindFromText(
  text: string,
  fallbackCategories: string[] = []
): EventNotationKind {
  if (/戦争|大戦|事変|出兵|占領|北伐|内戦|参戦|戦線/.test(text)) {
    return 'war';
  }
  if (/同盟|協商/.test(text)) {
    return 'alliance';
  }
  if (/会議/.test(text)) {
    return 'conference';
  }
  if (/条約|条規|議定書|協約|協定|講和|併合|休戦/.test(text)) {
    return 'treaty';
  }
  if (/恐慌|ニューディール|ブロック経済|五か年計画|金本位制|産業革命|景気|ネップ|大戦景気/.test(text)) {
    return 'economy';
  }
  if (/革命|運動|クーデタ|暴動|焼打ち|蜂起|反乱|独立|騒動/.test(text)) {
    return 'revolution';
  }
  if (/干渉|外交|承認|宣言|要求|開国|使節団|国境/.test(text)) {
    return 'diplomacy';
  }
  if (fallbackCategories.includes('military')) return 'war';
  if (fallbackCategories.includes('economy')) return 'economy';
  if (fallbackCategories.includes('diplomacy')) return 'diplomacy';
  return 'politics';
}

export function resolveEventNotationKind(
  event: HistoricalEvent
): EventNotationKind {
  if (event.event_kind) return event.event_kind;
  if (event.war) return 'war';
  if (event.alliance) return 'alliance';
  if (event.conference) return 'conference';
  if (event.treaty) return 'treaty';
  return inferNotationKindFromText(event.title, event.category);
}

export function resolveStepNotationKind(
  step: EventFlowStep
): EventNotationKind {
  if (step.kind) return step.kind;
  if (step.war) return 'war';
  if (step.alliance) return 'alliance';
  if (step.conference) return 'conference';
  if (step.treaty) return 'treaty';
  return inferNotationKindFromText(step.title);
}

/**
 * Builds a concise consecutive sequence of distinct step types for a multi-step
 * story card (e.g. ["同盟", "戦争", "条約"] or ["戦争", "会議", "条約"]).
 */
export function buildFlowKindChain(steps: EventFlowStep[]): EventNotationKind[] {
  if (steps.length < 2) return [];
  const rawKinds = steps.map(resolveStepNotationKind);
  const collapsed: EventNotationKind[] = [];
  for (const k of rawKinds) {
    if (collapsed[collapsed.length - 1] !== k) {
      collapsed.push(k);
    }
  }
  return collapsed.length >= 2 ? collapsed : [];
}
