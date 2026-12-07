import { useMemo, useState, type KeyboardEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Palette,
  Star,
  X,
} from 'lucide-react';
import { getPrintStoryForUnit } from '../data/printStories';
import {
  COLOR_PALETTE,
  type ColorLabelsMap,
  type EventColorsMap,
  type HistoricalEvent,
  type TimelineGranularity,
  type TimelineGroupMode,
} from '../types/timeline';
import {
  buildFlowKindChain,
  NOTATION_META,
  resolveEventNotationKind,
  resolveStepNotationKind,
} from '../utils/eventNotation';
import { findRelatedEventIdsForHighlight } from '../utils/regionGrouping';
import {
  findSameFlowSiblingIds,
  getCanonicalEventId,
  resolveEventColorId,
} from '../utils/stepDecomposition';
import {
  extractEventUnit,
  getEventFocusRelation,
  groupEventsByColor,
  groupEventsByEra,
  groupEventsByUnit,
  parseUnitMeta,
} from '../utils/timelineParser';
import {
  AllianceBlock,
  ConferenceBlock,
  NotationStamp,
  TreatyBlock,
  WarMatchupBlock,
} from './NotationBlocks';
import { getEventKeyTerms, RedSheetText } from './RedSheetText';

interface TimelineViewProps {
  events: HistoricalEvent[];
  allEvents: HistoricalEvent[];
  totalUnfilteredCount?: number;
  selectedEventId: string | null;
  groupMode: TimelineGroupMode;
  timelineGranularity: TimelineGranularity;
  onChangeTimelineGranularity: (next: TimelineGranularity) => void;
  activePrintUnit: string | null;
  prevPrintUnit: string | null;
  nextPrintUnit: string | null;
  onSelectPrintUnit: (unit: string) => void;
  onJumpToFlashcardsUnit?: (unit: string) => void;
  isActivePrintReviewed?: boolean;
  onTogglePrintReviewed?: (unit: string) => void;
  eventColors: EventColorsMap;
  colorLabels: ColorLabelsMap;
  redSheetMode: boolean;
  cramMode: boolean;
  expandAllFlows: boolean;
  revealedTermKeys: ReadonlySet<string>;
  onToggleRevealTerm: (termKey: string) => void;
  onSelectEvent: (eventId: string) => void;
  onClearSelection?: () => void;
  onOpenColorEdit: () => void;
  onResetFilters: () => void;
}

function getDateSpan(events: HistoricalEvent[]): string {
  if (events.length === 0) return '';
  let minYear = Number.POSITIVE_INFINITY;
  let maxYear = Number.NEGATIVE_INFINITY;
  for (const ev of events) {
    const matches = ev.date.match(/\d{3,4}/g);
    if (!matches) continue;
    for (const m of matches) {
      const y = Number.parseInt(m, 10);
      if (y >= 100 && y <= 2100) {
        if (y < minYear) minYear = y;
        if (y > maxYear) maxYear = y;
      }
    }
  }
  const first = events[0]?.date ?? '';
  if (first.includes('世紀') && Number.isFinite(maxYear)) {
    return `${first} 〜 ${maxYear}`;
  }
  if (Number.isFinite(minYear) && Number.isFinite(maxYear)) {
    return minYear === maxYear ? `${minYear}` : `${minYear} 〜 ${maxYear}`;
  }
  const last = events[events.length - 1]?.date ?? '';
  if (!first) return '';
  if (!last || first === last) return first;
  return `${first} 〜 ${last}`;
}

export function TimelineView({
  events,
  allEvents,
  totalUnfilteredCount,
  selectedEventId,
  groupMode,
  timelineGranularity,
  onChangeTimelineGranularity,
  activePrintUnit,
  prevPrintUnit,
  nextPrintUnit,
  onSelectPrintUnit,
  onJumpToFlashcardsUnit,
  isActivePrintReviewed = false,
  onTogglePrintReviewed,
  eventColors,
  colorLabels,
  redSheetMode,
  cramMode,
  expandAllFlows,
  revealedTermKeys,
  onToggleRevealTerm,
  onSelectEvent,
  onClearSelection,
  onOpenColorEdit,
  onResetFilters,
}: TimelineViewProps) {
  const [expandedEventIds, setExpandedEventIds] = useState<Set<string>>(
    () => new Set()
  );
  const [isStoryExpanded, setIsStoryExpanded] = useState(false);

  const toggleEventFlow = (eventId: string) => {
    setExpandedEventIds((prev) => {
      const next = new Set(prev);
      if (next.has(eventId)) {
        next.delete(eventId);
      } else {
        next.add(eventId);
      }
      return next;
    });
  };

  const selectedEvent = useMemo(
    () =>
      selectedEventId
        ? events.find((e) => e.id === selectedEventId) ??
          allEvents.find((e) => e.id === selectedEventId) ??
          null
        : null,
    [events, allEvents, selectedEventId]
  );

  const sameFlowSiblingIds = useMemo(
    () => findSameFlowSiblingIds(selectedEvent, events),
    [selectedEvent, events]
  );

  const relatedParentIds = useMemo(
    () => findRelatedEventIdsForHighlight(selectedEvent, allEvents),
    [selectedEvent, allEvents]
  );

  const highlightedEventIds = useMemo(() => {
    if (!selectedEvent) return new Set<string>();
    if (selectedEvent.step_meta && selectedEvent.step_meta.stepTotal >= 2) {
      return sameFlowSiblingIds;
    }
    const ids = new Set<string>();
    for (const ev of events) {
      if (ev.id === selectedEvent.id) continue;
      if (relatedParentIds.has(getCanonicalEventId(ev))) {
        ids.add(ev.id);
      }
    }
    return ids;
  }, [selectedEvent, sameFlowSiblingIds, relatedParentIds, events]);

  if (events.length === 0) {
    return (
      <div className="bg-white border border-[#E6E0D6] rounded-2xl sm:rounded-lg p-8 sm:p-12 text-center">
        <h2 className="text-lg font-serif font-semibold text-[#1C1917] mb-2">
          該当する出来事が見つかりませんでした
        </h2>
        <p className="text-sm text-[#57534E] mb-5">
          検索語や絞り込み条件を変更してお試しください。
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="min-h-[44px] sm:min-h-[38px] px-5 py-2 text-sm font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] rounded-xl sm:rounded-md transition-colors"
        >
          絞り込みをリセット
        </button>
      </div>
    );
  }

  const activePrintMeta = activePrintUnit
    ? parseUnitMeta(activePrintUnit)
    : null;
  const prevPrintMeta = prevPrintUnit ? parseUnitMeta(prevPrintUnit) : null;
  const nextPrintMeta = nextPrintUnit ? parseUnitMeta(nextPrintUnit) : null;

  const sections = activePrintUnit
    ? [
        {
          key: activePrintUnit,
          title: activePrintUnit,
          unitLabel: activePrintUnit,
          swatchHex: null as string | null,
          hideHeader: true,
          events,
        },
      ]
    : groupMode === 'unit'
      ? groupEventsByUnit(events).map((g) => ({
          key: g.unitLabel,
          title: g.meta.number
            ? `プリント ${g.meta.number}　${g.meta.title}`
            : g.unitLabel,
          unitLabel: g.unitLabel !== 'その他' ? g.unitLabel : null,
          swatchHex: null as string | null,
          hideHeader: false,
          events: g.events,
        }))
      : groupMode === 'color'
        ? groupEventsByColor(events, eventColors, colorLabels).map((g) => ({
            key: g.colorId,
            title: g.label,
            unitLabel: null as string | null,
            swatchHex: g.swatchHex,
            hideHeader: false,
            events: g.events,
          }))
        : groupEventsByEra(events).map((g) => ({
            key: g.eraLabel,
            title: g.eraLabel,
            unitLabel: null as string | null,
            swatchHex: null as string | null,
            hideHeader: false,
            events: g.events,
          }));

  const hasAnyColoredInView = events.some((ev) =>
    Boolean(resolveEventColorId(ev, eventColors))
  );
  const visibleRelatedCount = events.filter((ev) =>
    highlightedEventIds.has(ev.id)
  ).length;
  const isShowingAllUnfiltered =
    totalUnfilteredCount !== undefined
      ? events.length === totalUnfilteredCount
      : events.length === allEvents.length;

  const granularitySwitcher = (
    <div
      role="group"
      aria-label="年表の表示粒度"
      data-testid="granularity-switcher"
      className="inline-flex items-center p-0.5 bg-[#EFEAE0] rounded-lg shrink-0"
    >
      <button
        type="button"
        onClick={() => onChangeTimelineGranularity('steps')}
        aria-pressed={timelineGranularity === 'steps'}
        data-testid="granularity-steps"
        className={`min-h-[32px] sm:min-h-[28px] px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
          timelineGranularity === 'steps'
            ? 'bg-white text-[#1C1917] shadow-xs'
            : 'text-[#57534E] hover:text-[#1C1917]'
        }`}
      >
        出来事ごと
      </button>
      <button
        type="button"
        onClick={() => onChangeTimelineGranularity('flows')}
        aria-pressed={timelineGranularity === 'flows'}
        data-testid="granularity-flows"
        className={`min-h-[32px] sm:min-h-[28px] px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
          timelineGranularity === 'flows'
            ? 'bg-white text-[#1C1917] shadow-xs'
            : 'text-[#57534E] hover:text-[#1C1917]'
        }`}
      >
        流れまとめ
      </button>
    </div>
  );

  return (
    <div className="space-y-5 sm:space-y-6" data-testid="timeline-list">
      {/* Calm Archival Full Timeline Header + Era Jump Strip (when viewing 全年表) */}
      {!activePrintUnit && (
        <header
          data-testid="full-timeline-header"
          className="pb-3.5 border-b border-[#D6CEBE] space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
              <h1 className="text-lg sm:text-xl font-serif font-bold text-[#1C1917] leading-snug">
                {isShowingAllUnfiltered
                  ? '全15プリント 通史年表'
                  : '絞り込み結果の通史年表'}
              </h1>
              <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#78716C]">
                <span>{getDateSpan(events)}</span>
                <span aria-hidden="true">·</span>
                <span>{events.length}件</span>
              </div>
            </div>
            {granularitySwitcher}
          </div>

          {groupMode === 'era' && sections.length >= 3 && (
            <nav
              aria-label="年代ジャンプ"
              data-testid="era-jump-strip"
              className="flex items-center gap-x-1.5 gap-y-1 flex-wrap text-xs text-[#57534E]"
            >
              <span className="text-[11px] text-[#78716C] mr-0.5 shrink-0">
                年代へ:
              </span>
              {sections.map((section, idx) => (
                <span key={section.key} className="inline-flex items-center gap-1.5">
                  {idx > 0 && (
                    <span className="text-[#D6CEBE]" aria-hidden="true">
                      ·
                    </span>
                  )}
                  <button
                    type="button"
                    data-testid={`era-jump-${idx}`}
                    onClick={() => {
                      const target = document.getElementById(
                        `era-section-${idx}`
                      );
                      target?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                      });
                    }}
                    className="font-mono tabular-nums text-[#44403C] hover:text-[#9A3412] hover:underline underline-offset-4 py-0.5 transition-colors whitespace-nowrap"
                  >
                    {section.title}
                  </button>
                </span>
              ))}
            </nav>
          )}
        </header>
      )}

      {/* Focused Editorial Print Header (when studying a single print) */}
      {activePrintUnit && activePrintMeta && (
        <header
          data-testid="active-print-header"
          className="pb-4 border-b border-[#D6CEBE] flex flex-col sm:flex-row sm:items-end justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#78716C] mb-1">
              {activePrintMeta.number && (
                <span className="font-mono font-semibold text-[#9A3412]">
                  プリント {activePrintMeta.number}
                </span>
              )}
              {activePrintMeta.number && <span aria-hidden="true">·</span>}
              <span className="font-mono tabular-nums">
                {getDateSpan(events)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {timelineGranularity === 'steps'
                  ? `${events.length}件の出来事`
                  : `${events.length}つの流れ`}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#1C1917] leading-snug">
              {activePrintMeta.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {granularitySwitcher}
            {onTogglePrintReviewed && (
              <button
                type="button"
                onClick={() => onTogglePrintReviewed(activePrintUnit)}
                aria-pressed={isActivePrintReviewed}
                data-testid="print-header-reviewed-toggle"
                className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-3 py-2 sm:py-1.5 text-xs sm:text-sm font-medium rounded-xl sm:rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  isActivePrintReviewed
                    ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                    : 'bg-white text-[#57534E] border-[#D6CEBE] hover:border-[#1C1917] hover:text-[#1C1917]'
                }`}
              >
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isActivePrintReviewed ? '理解済' : '理解チェック'}</span>
              </button>
            )}
            {onJumpToFlashcardsUnit && (
              <button
                type="button"
                onClick={() => onJumpToFlashcardsUnit(activePrintUnit)}
                data-testid="print-header-flashcards-cta"
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-4 py-2 sm:py-1.5 text-xs sm:text-sm font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] rounded-xl sm:rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>このプリントの一問一答</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        </header>
      )}

      {/* 30-Second Print Story Guide (concise 1-line headline + expandable 3-step arc) */}
      {activePrintUnit &&
        (() => {
          const story = getPrintStoryForUnit(activePrintUnit);
          if (!story) return null;
          return (
            <section
              aria-label="このプリントの30秒ストーリー"
              data-testid="print-story-card"
              className="bg-[#F4F0E8]/75 border border-[#E6E0D6] rounded-xl px-4 py-3 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-mono font-semibold text-[#9A3412]">
                    30秒で掴む全体像
                  </div>
                  <p className="text-sm font-serif font-semibold text-[#1C1917] leading-snug mt-0.5">
                    {story.headline}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsStoryExpanded((prev) => !prev)}
                  aria-expanded={isStoryExpanded}
                  data-testid="print-story-toggle"
                  className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-white border border-[#D6CEBE] rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  {isStoryExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{isStoryExpanded ? '閉じる' : '流れを読む'}</span>
                </button>
              </div>

              {isStoryExpanded && (
                <div className="pt-2.5 border-t border-[#E6E0D6] space-y-2.5 text-xs leading-relaxed">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="bg-white/85 border border-[#E6E0D6] rounded-lg p-2.5">
                      <div className="font-mono text-[11px] font-bold text-[#9A3412] mb-1">
                        1. 背景・なぜ
                      </div>
                      <p className="text-[#44403C]">{story.background}</p>
                    </div>
                    <div className="bg-white/85 border border-[#E6E0D6] rounded-lg p-2.5">
                      <div className="font-mono text-[11px] font-bold text-[#1C1917] mb-1">
                        2. 転換点・展開
                      </div>
                      <p className="text-[#44403C]">{story.turningPoint}</p>
                    </div>
                    <div className="bg-white/85 border border-[#E6E0D6] rounded-lg p-2.5">
                      <div className="font-mono text-[11px] font-bold text-[#1D4ED8] mb-1">
                        3. 結果・次へ
                      </div>
                      <p className="text-[#44403C]">{story.outcome}</p>
                    </div>
                  </div>
                  <div className="text-[11px] text-[#57534E]">
                    <span className="font-semibold text-[#1C1917]">必出語句:</span>{' '}
                    {story.mustKnowTerms.join(' · ')}
                  </div>
                </div>
              )}
            </section>
          );
        })()}

      {/* Quiet Selection Context Bar (whenever an event is selected) */}
      {selectedEvent && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg text-xs border ${
            visibleRelatedCount > 0
              ? 'bg-[#F5F8FF] border-[#BFDBFE] text-[#1E3A8A]'
              : 'bg-[#F4F0E8]/85 border-[#D6CEBE] text-[#44403C]'
          }`}
          data-testid="timeline-focus-banner"
        >
          <span className="truncate min-w-0">
            <strong className="font-semibold text-[#1C1917]">選択中:</strong>{' '}
            {selectedEvent.title}
            {selectedEvent.step_meta && selectedEvent.step_meta.stepTotal >= 2 ? (
              <span className="ml-1.5 text-[#1D4ED8] font-medium">
                （ステップ {selectedEvent.step_meta.stepIndex + 1}/
                {selectedEvent.step_meta.stepTotal}
                {visibleRelatedCount > 0
                  ? ` · 同じ流れ ${visibleRelatedCount}件を強調`
                  : ''}
                ）
              </span>
            ) : (
              visibleRelatedCount > 0 && (
                <span className="ml-1.5 text-[#1D4ED8] font-medium">
                  （関連 {visibleRelatedCount}件を強調）
                </span>
              )
            )}
          </span>
          {onClearSelection && (
            <button
              type="button"
              onClick={onClearSelection}
              data-testid="timeline-clear-selection"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/85 border border-[#D6CEBE] text-[#44403C] hover:border-[#1C1917] hover:text-[#1C1917] font-medium transition-colors shrink-0"
            >
              <X className="w-3 h-3" aria-hidden="true" />
              <span>選択解除</span>
              <span className="hidden sm:inline font-mono text-[10px] text-[#78716C]">
                Esc
              </span>
            </button>
          )}
        </div>
      )}

      {!activePrintUnit && groupMode === 'color' && !hasAnyColoredInView && (
        <div className="bg-white border border-[#D6CEBE] rounded-xl sm:rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-[#44403C]">
            まだ色分けが設定されていないため、すべて「未分類」に表示されています。
          </div>
          <button
            type="button"
            onClick={onOpenColorEdit}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] rounded-lg sm:rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Palette className="w-3.5 h-3.5" aria-hidden="true" />
            色分け編集を開く
          </button>
        </div>
      )}

      {sections.map((section, sectionIdx) => {
        const sectionId =
          !activePrintUnit && groupMode === 'era'
            ? `era-section-${sectionIdx}`
            : `timeline-section-${encodeURIComponent(section.key)}`;
        return (
          <section
            key={section.key}
            id={sectionId}
            aria-label={section.title}
            className="scroll-mt-24"
          >
            {/* Section Header (only in Full Range view) */}
            {!section.hideHeader && (
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#D6CEBE] pb-1.5 mb-3.5 sm:mb-4">
                <h2 className="text-base sm:text-lg font-serif font-bold text-[#1C1917] inline-flex items-center gap-2">
                  {section.swatchHex && (
                    <span
                      className="w-3 h-3 rounded-[2px] shrink-0"
                      style={{ backgroundColor: section.swatchHex }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{section.title}</span>
                </h2>
                <div className="flex items-center gap-3 text-xs">
                  {section.unitLabel && (
                    <button
                      type="button"
                      onClick={() => onSelectPrintUnit(section.unitLabel!)}
                      className="font-medium text-[#9A3412] hover:underline underline-offset-2 whitespace-nowrap"
                    >
                      このプリントだけ学ぶ →
                    </button>
                  )}
                  <span className="font-mono tabular-nums text-[#78716C]">
                    {section.events.length}件
                  </span>
                </div>
              </div>
            )}

            {/* Clean Chronological Rows */}
            <div className="relative space-y-3 sm:space-y-3.5">
              {section.events.map((ev, index) => {
                const focusRelation = getEventFocusRelation(
                  ev,
                  selectedEvent,
                  highlightedEventIds
                );
                const isSelected = focusRelation === 'selected';
                const isSameFlowSibling = sameFlowSiblingIds.has(ev.id);
                const isRelated =
                  focusRelation === 'related-before' ||
                  focusRelation === 'related-after' ||
                  focusRelation === 'related';
                const isUnrelated =
                  visibleRelatedCount > 0 && focusRelation === 'unrelated';
                const isLast = index === section.events.length - 1;
                const assignedColorId = resolveEventColorId(ev, eventColors);
                const colorDef = assignedColorId
                  ? COLOR_PALETTE.find((c) => c.id === assignedColorId)
                  : undefined;

                const eventKind = resolveEventNotationKind(ev);
                const stepMeta = ev.step_meta;
                const unitLabel = extractEventUnit(ev);
                const unitMeta = unitLabel ? parseUnitMeta(unitLabel) : null;
                const keyTerms = getEventKeyTerms(ev);
                const flowSteps = ev.flow_steps ?? [];
                const flowKindChain = buildFlowKindChain(flowSteps);
                const hasStructuredSummary = Boolean(
                  ev.war || ev.alliance || ev.treaty || ev.conference
                );
                const isStepsExpanded =
                  expandAllFlows || expandedEventIds.has(ev.id);

                const handleCardKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectEvent(ev.id);
                  }
                };

                return (
                  <div
                    key={`${section.key}-${ev.id}`}
                    data-focus-state={focusRelation}
                    data-event-id={ev.id}
                    data-event-kind={eventKind}
                    className={`relative flex items-stretch gap-2.5 sm:gap-5 transition-opacity duration-150 ${
                      isUnrelated
                        ? 'opacity-45 hover:opacity-100 focus-within:opacity-100'
                        : 'opacity-100'
                    }`}
                  >
                    {/* Desktop Left Date Column */}
                    <div className="hidden sm:block sm:w-28 shrink-0 pt-3.5 text-right">
                      <div
                        className={`text-sm font-mono tabular-nums leading-tight ${
                          isSelected
                            ? 'font-bold text-[#9A3412]'
                            : isRelated
                              ? 'font-semibold text-[#1D4ED8]'
                              : 'font-medium text-[#44403C]'
                        }`}
                      >
                        {ev.date}
                      </div>
                    </div>

                    {/* Vertical Hairline Spine */}
                    <div
                      className="relative flex flex-col items-center shrink-0 w-2.5 sm:w-3.5 pt-4"
                      aria-hidden="true"
                    >
                      {!isLast && (
                        <div className="absolute top-6 bottom-[-1.15rem] sm:bottom-[-1.3rem] w-px bg-[#D6CEBE]" />
                      )}
                      <div
                        className={`relative z-10 rounded-full transition-transform ${
                          ev.importance === 3
                            ? 'w-2.5 h-2.5 bg-[#9A3412]'
                            : 'w-2 h-2 bg-[#FBF9F5] border-2 border-[#78716C]'
                        } ${
                          isSelected
                            ? 'scale-125 ring-4 ring-[#9A3412]/20'
                            : isRelated
                              ? 'scale-115 ring-4 ring-[#1D4ED8]/20'
                              : ''
                        }`}
                        style={
                          isRelated && !colorDef
                            ? {
                                backgroundColor: '#1D4ED8',
                                borderColor: '#1D4ED8',
                              }
                            : colorDef
                              ? {
                                  backgroundColor: colorDef.swatchHex,
                                  borderColor: colorDef.swatchHex,
                                }
                              : undefined
                        }
                      />
                    </div>

                    {/* Calm, Scannable Archival Card */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectEvent(ev.id)}
                      onKeyDown={handleCardKeyDown}
                      aria-pressed={isSelected}
                      className={`flex-1 min-w-0 text-left cursor-pointer transition-all duration-150 rounded-xl sm:rounded-lg px-4 py-3.5 sm:px-5 sm:py-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1917] ${
                        isSelected
                          ? 'bg-[#FFFDF9] border border-[#9A3412] ring-2 ring-[#9A3412]/15 shadow-xs'
                          : isRelated
                            ? 'bg-[#F5F8FF] border border-[#93C5FD] hover:border-[#1D4ED8]'
                            : 'bg-white border border-[#E6E0D6] hover:border-[#B8AFA0]'
                      }`}
                      style={
                        colorDef
                          ? {
                              backgroundColor: colorDef.surfaceHex,
                              borderColor: isSelected
                                ? '#9A3412'
                                : colorDef.borderHex,
                            }
                          : undefined
                      }
                    >
                      {/* Layer 1: Quiet Single-Line Kicker (Date on mobile + Event Type + Importance) */}
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-1.5 min-w-0 text-xs">
                          <span className="sm:hidden font-mono tabular-nums font-semibold text-[#9A3412] whitespace-nowrap shrink-0">
                            {ev.date}
                          </span>
                          <span
                            className="sm:hidden text-[#D6CEBE]"
                            aria-hidden="true"
                          >
                            ·
                          </span>
                          <NotationStamp kind={eventKind} size="xs" />
                          {!activePrintUnit && unitMeta && unitLabel && (
                            <>
                              <span
                                className="text-[#D6CEBE]"
                                aria-hidden="true"
                              >
                                ·
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectPrintUnit(unitLabel);
                                }}
                                title={`「${unitMeta.title}」のプリント別年表を開く`}
                                className="text-[11px] text-[#78716C] hover:text-[#9A3412] hover:underline underline-offset-2 truncate min-w-0 transition-colors"
                              >
                                {unitMeta.number
                                  ? `${unitMeta.number} ${unitMeta.shortTitle}`
                                  : unitMeta.shortTitle}
                              </button>
                            </>
                          )}
                          {stepMeta && stepMeta.stepTotal >= 2 && (
                            <>
                              <span
                                className="text-[#D6CEBE]"
                                aria-hidden="true"
                              >
                                ·
                              </span>
                              <span
                                data-testid={`step-kicker-${ev.id}`}
                                title={`${stepMeta.parentTitle}（全${stepMeta.stepTotal}ステップの${stepMeta.stepIndex + 1}番目）`}
                                className="text-[11px] text-[#78716C] truncate min-w-0"
                              >
                                <span className="font-mono tabular-nums font-medium text-[#57534E]">
                                  ステップ {stepMeta.stepIndex + 1}/
                                  {stepMeta.stepTotal}
                                </span>
                                <span className="hidden sm:inline">
                                  （{stepMeta.parentTitle}）
                                </span>
                              </span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isSameFlowSibling && stepMeta && (
                            <span
                              data-testid="same-flow-sibling-cue"
                              className="text-[11px] font-semibold text-[#1D4ED8] whitespace-nowrap"
                            >
                              同じ流れ {stepMeta.stepIndex + 1}/
                              {stepMeta.stepTotal}
                            </span>
                          )}
                          {isSelected && onClearSelection && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onClearSelection();
                              }}
                              data-testid={`deselect-card-${ev.id}`}
                              aria-label={`${ev.title}の選択を解除`}
                              title="クリックで選択を解除"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-medium text-[#9A3412] bg-[#FEF3C7]/45 hover:bg-[#9A3412] hover:text-[#FBF9F5] rounded transition-colors"
                            >
                              <span>選択中</span>
                              <X className="w-3 h-3" aria-hidden="true" />
                            </button>
                          )}
                          {ev.importance === 3 && (
                            <Star
                              className="w-3.5 h-3.5 fill-[#9A3412] text-[#9A3412]"
                              aria-label="最重要"
                            />
                          )}
                          {colorDef && (
                            <span
                              className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                              style={{ backgroundColor: colorDef.swatchHex }}
                              title={
                                colorLabels[colorDef.id] ||
                                colorDef.defaultLabel
                              }
                            />
                          )}
                        </div>
                      </div>

                      {/* Layer 2: Clear Headline */}
                      <h3 className="text-[16px] sm:text-[17px] font-serif font-semibold text-[#1C1917] leading-snug">
                        <RedSheetText
                          text={ev.title}
                          keyTerms={keyTerms}
                          enabled={redSheetMode}
                          scopeKey={`${ev.id}-title`}
                          revealedKeys={revealedTermKeys}
                          onToggleTerm={onToggleRevealTerm}
                        />
                      </h3>

                      {/* Layer 3: ONE High-Signal Takeaway (Structured Strip OR Concise 1-2 line Gist) */}
                      {ev.war && (
                        <WarMatchupBlock
                          war={ev.war}
                          scopePrefix={ev.id}
                          keyTerms={keyTerms}
                          redSheetMode={redSheetMode}
                          revealedTermKeys={revealedTermKeys}
                          onToggleRevealTerm={onToggleRevealTerm}
                        />
                      )}
                      {!ev.war && ev.alliance && (
                        <AllianceBlock
                          alliance={ev.alliance}
                          scopePrefix={ev.id}
                          keyTerms={keyTerms}
                          redSheetMode={redSheetMode}
                          revealedTermKeys={revealedTermKeys}
                          onToggleRevealTerm={onToggleRevealTerm}
                        />
                      )}
                      {!ev.war && !ev.alliance && ev.treaty && (
                        <TreatyBlock
                          treaty={ev.treaty}
                          scopePrefix={ev.id}
                          keyTerms={keyTerms}
                          redSheetMode={redSheetMode}
                          revealedTermKeys={revealedTermKeys}
                          onToggleRevealTerm={onToggleRevealTerm}
                        />
                      )}
                      {!ev.war &&
                        !ev.alliance &&
                        !ev.treaty &&
                        ev.conference && (
                          <ConferenceBlock
                            conference={ev.conference}
                            scopePrefix={ev.id}
                            keyTerms={keyTerms}
                            redSheetMode={redSheetMode}
                            revealedTermKeys={revealedTermKeys}
                            onToggleRevealTerm={onToggleRevealTerm}
                          />
                        )}

                      {(!hasStructuredSummary || isStepsExpanded) &&
                        ev.description && (
                          <p
                            className={`mt-1.5 text-[13.5px] sm:text-sm text-[#57534E] leading-relaxed ${
                              isStepsExpanded || cramMode ? '' : 'line-clamp-2'
                            }`}
                          >
                            <RedSheetText
                              text={ev.description}
                              keyTerms={keyTerms}
                              enabled={redSheetMode}
                              scopeKey={`${ev.id}-desc`}
                              revealedKeys={revealedTermKeys}
                              onToggleTerm={onToggleRevealTerm}
                            />
                          </p>
                        )}

                      {/* Layer 4: Progressive Disclosure Flow Toggle (only in grouped flow mode; decomposed step cards show their full step position in the detail panel) */}
                      {!stepMeta && flowSteps.length >= 2 && (
                        <div className="mt-2.5 pt-2 border-t border-[#F0EAE0]">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleEventFlow(ev.id);
                            }}
                            aria-expanded={isStepsExpanded}
                            data-testid={`flow-toggle-${ev.id}`}
                            className="inline-flex items-center gap-1.5 min-h-[32px] sm:min-h-[26px] text-xs font-medium text-[#78716C] hover:text-[#1C1917] transition-colors text-left"
                          >
                            {isStepsExpanded ? (
                              <ChevronDown
                                className="w-3.5 h-3.5 text-[#9A3412] shrink-0"
                                aria-hidden="true"
                              />
                            ) : (
                              <ChevronRight
                                className="w-3.5 h-3.5 text-[#9A3412] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span className="text-[#44403C]">
                              {isStepsExpanded
                                ? '流れを閉じる'
                                : `流れを見る（${flowSteps.length}ステップ）`}
                            </span>
                            {!isStepsExpanded && flowKindChain.length >= 2 && (
                              <span className="hidden sm:inline text-[11px] text-[#78716C] ml-1">
                                {flowKindChain
                                  .map((k) => NOTATION_META[k].label)
                                  .join(' → ')}
                              </span>
                            )}
                          </button>

                          {isStepsExpanded && (
                            <ol
                              aria-label="出来事の流れ"
                              data-testid={`flow-steps-${ev.id}`}
                              className="mt-2 space-y-2 pl-1"
                            >
                              {flowSteps.map((step, stepIdx) => {
                                const stepKind = resolveStepNotationKind(step);
                                return (
                                  <li
                                    key={`${ev.id}-step-${stepIdx}`}
                                    className="flex items-start gap-2 text-[13px] leading-snug"
                                  >
                                    <span
                                      className="font-mono tabular-nums text-[11px] font-semibold text-[#9A3412] w-4 shrink-0 pt-0.5"
                                      aria-hidden="true"
                                    >
                                      {stepIdx + 1}.
                                    </span>
                                    <div className="min-w-0 flex-1">
                                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                                        <span className="font-mono tabular-nums text-[11px] text-[#78716C] shrink-0">
                                          {step.date}
                                        </span>
                                        <NotationStamp
                                          kind={stepKind}
                                          size="xs"
                                        />
                                        <span className="font-medium text-[#1C1917]">
                                          <RedSheetText
                                            text={step.title}
                                            keyTerms={keyTerms}
                                            enabled={redSheetMode}
                                            scopeKey={`${ev.id}-step-title-${stepIdx}`}
                                            revealedKeys={revealedTermKeys}
                                            onToggleTerm={onToggleRevealTerm}
                                          />
                                        </span>
                                      </div>

                                      {step.war && (
                                        <WarMatchupBlock
                                          war={step.war}
                                          scopePrefix={`${ev.id}-s${stepIdx}`}
                                          compact
                                          keyTerms={keyTerms}
                                          redSheetMode={redSheetMode}
                                          revealedTermKeys={revealedTermKeys}
                                          onToggleRevealTerm={
                                            onToggleRevealTerm
                                          }
                                        />
                                      )}
                                      {!step.war && step.alliance && (
                                        <AllianceBlock
                                          alliance={step.alliance}
                                          scopePrefix={`${ev.id}-s${stepIdx}`}
                                          compact
                                          keyTerms={keyTerms}
                                          redSheetMode={redSheetMode}
                                          revealedTermKeys={revealedTermKeys}
                                          onToggleRevealTerm={
                                            onToggleRevealTerm
                                          }
                                        />
                                      )}
                                      {!step.war &&
                                        !step.alliance &&
                                        step.treaty && (
                                          <TreatyBlock
                                            treaty={step.treaty}
                                            scopePrefix={`${ev.id}-s${stepIdx}`}
                                            compact
                                            keyTerms={keyTerms}
                                            redSheetMode={redSheetMode}
                                            revealedTermKeys={revealedTermKeys}
                                            onToggleRevealTerm={
                                              onToggleRevealTerm
                                            }
                                          />
                                        )}
                                      {!step.war &&
                                        !step.alliance &&
                                        !step.treaty &&
                                        step.conference && (
                                          <ConferenceBlock
                                            conference={step.conference}
                                            scopePrefix={`${ev.id}-s${stepIdx}`}
                                            compact
                                            keyTerms={keyTerms}
                                            redSheetMode={redSheetMode}
                                            revealedTermKeys={revealedTermKeys}
                                            onToggleRevealTerm={
                                              onToggleRevealTerm
                                            }
                                          />
                                        )}
                                    </div>
                                  </li>
                                );
                              })}
                            </ol>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Print-to-Print Progression Footer */}
      {activePrintUnit && (prevPrintUnit || nextPrintUnit || onJumpToFlashcardsUnit) && (
        <footer
          data-testid="print-progression-footer"
          className="pt-5 border-t border-[#E6E0D6] space-y-3"
        >
          {onJumpToFlashcardsUnit && (
            <button
              type="button"
              onClick={() => onJumpToFlashcardsUnit(activePrintUnit)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl sm:rounded-lg bg-[#9A3412] text-[#FBF9F5] hover:bg-[#7C2D12] transition-colors flex items-center justify-center gap-2 text-sm font-semibold"
            >
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                「{activePrintMeta?.shortTitle ?? activePrintUnit}
                」の一問一答で定着チェック
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!prevPrintUnit}
              onClick={() => {
                if (!prevPrintUnit) return;
                onSelectPrintUnit(prevPrintUnit);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              data-testid="prev-print-btn"
              className="min-h-[48px] px-3.5 py-2.5 rounded-xl sm:rounded-lg bg-white border border-[#D6CEBE] hover:border-[#1C1917] disabled:opacity-35 disabled:pointer-events-none text-left flex items-center gap-2 transition-colors"
            >
              <ArrowLeft
                className="w-4 h-4 text-[#57534E] shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-[10px] text-[#78716C]">前のプリント</div>
                <div className="text-xs font-medium text-[#1C1917] truncate">
                  {prevPrintMeta
                    ? `${prevPrintMeta.number ? `${prevPrintMeta.number}. ` : ''}${prevPrintMeta.shortTitle}`
                    : 'なし'}
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={!nextPrintUnit}
              onClick={() => {
                if (!nextPrintUnit) return;
                onSelectPrintUnit(nextPrintUnit);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              data-testid="next-print-btn"
              className="min-h-[48px] px-3.5 py-2.5 rounded-xl sm:rounded-lg bg-white border border-[#D6CEBE] hover:border-[#1C1917] disabled:opacity-35 disabled:pointer-events-none text-right flex items-center justify-end gap-2 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-[10px] text-[#78716C]">次のプリント</div>
                <div className="text-xs font-medium text-[#1C1917] truncate">
                  {nextPrintMeta
                    ? `${nextPrintMeta.number ? `${nextPrintMeta.number}. ` : ''}${nextPrintMeta.shortTitle}`
                    : '最後のプリント'}
                </div>
              </div>
              <ArrowRight
                className="w-4 h-4 text-[#57534E] shrink-0"
                aria-hidden="true"
              />
            </button>
          </div>
        </footer>
      )}
    </div>
  );
}
