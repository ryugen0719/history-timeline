import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Link2,
  Maximize2,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import {
  buildSynchronizedChronoRows,
  computeRelatedPrintsForUnit,
  PRINT_RELATION_PRESETS,
  resolvePresetUnits,
} from '../data/printRelations';
import {
  COLOR_PALETTE,
  type ColorLabelsMap,
  type EventColorsMap,
  type HistoricalEvent,
} from '../types/timeline';
import {
  buildFlowKindChain,
  NOTATION_META,
  resolveEventNotationKind,
  resolveStepNotationKind,
} from '../utils/eventNotation';
import {
  extractEventUnit,
  findConnectedEvents,
  getEventFocusRelation,
  parseUnitMeta,
  sortEventsChronologically,
} from '../utils/timelineParser';
import {
  AllianceBlock,
  ConferenceBlock,
  NotationStamp,
  TreatyBlock,
  WarMatchupBlock,
} from './NotationBlocks';
import { getEventKeyTerms, RedSheetText } from './RedSheetText';

interface PrintBoardViewProps {
  allEvents: HistoricalEvent[];
  filteredEvents: HistoricalEvent[];
  availableUnits: string[];
  boardUnits: string[];
  onChangeBoardUnits: (units: string[]) => void;
  selectedEventId: string | null;
  eventColors: EventColorsMap;
  colorLabels: ColorLabelsMap;
  redSheetMode: boolean;
  cramMode: boolean;
  expandAllFlows: boolean;
  revealedTermKeys: ReadonlySet<string>;
  onToggleRevealTerm: (termKey: string) => void;
  onSelectEvent: (eventId: string) => void;
  onClearSelection: () => void;
  onFocusSinglePrint: (unitLabel: string) => void;
  onJumpToFlashcardsUnit: (unitLabel: string) => void;
}

interface ConnectorCurve {
  id: string;
  path: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  relation: 'before' | 'after' | 'neutral';
}

function getColumnDateSpan(events: HistoricalEvent[]): string {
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
    return `${first}〜${maxYear}`;
  }
  if (Number.isFinite(minYear) && Number.isFinite(maxYear)) {
    return minYear === maxYear ? `${minYear}` : `${minYear}〜${maxYear}`;
  }
  return first;
}

export function PrintBoardView({
  allEvents,
  filteredEvents,
  availableUnits,
  boardUnits,
  onChangeBoardUnits,
  selectedEventId,
  eventColors,
  colorLabels,
  redSheetMode,
  cramMode,
  expandAllFlows,
  revealedTermKeys,
  onToggleRevealTerm,
  onSelectEvent,
  onClearSelection,
  onFocusSinglePrint,
  onJumpToFlashcardsUnit,
}: PrintBoardViewProps) {
  const [hoveredEventId, setHoveredEventId] = useState<string | null>(null);
  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [expandedEventIds, setExpandedEventIds] = useState<Set<string>>(
    () => new Set()
  );
  const [connectors, setConnectors] = useState<ConnectorCurve[]>([]);

  const matrixBodyRef = useRef<HTMLDivElement | null>(null);
  const cardElementRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const setCardRef = useCallback(
    (eventId: string) => (el: HTMLDivElement | null) => {
      if (el) {
        cardElementRefs.current.set(eventId, el);
      } else {
        cardElementRefs.current.delete(eventId);
      }
    },
    []
  );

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

  // Resolve active presets that exist in current dataset
  const resolvedPresets = useMemo(
    () =>
      PRINT_RELATION_PRESETS.map((preset) => ({
        ...preset,
        units: resolvePresetUnits(preset, availableUnits),
      })).filter((p) => p.units.length >= 2),
    [availableUnits]
  );

  const activePreset = useMemo(() => {
    return (
      resolvedPresets.find(
        (p) =>
          p.units.length === boardUnits.length &&
          p.units.every((u, idx) => boardUnits[idx] === u)
      ) ?? null
    );
  }, [resolvedPresets, boardUnits]);

  // Events per column (filtered by cram/category/color, partitioned by each column's unit)
  const columns = useMemo(() => {
    const filteredIds = new Set(filteredEvents.map((e) => e.id));
    const sourceEvents = allEvents.filter((e) => filteredIds.has(e.id));
    return boardUnits.map((unitLabel) => {
      const unitEvents = sortEventsChronologically(
        sourceEvents.filter((ev) => extractEventUnit(ev) === unitLabel),
        'asc'
      );
      const relatedPrints = computeRelatedPrintsForUnit(
        unitLabel,
        allEvents
      ).slice(0, 4);
      return {
        unitLabel,
        meta: parseUnitMeta(unitLabel),
        events: unitEvents,
        dateSpan: getColumnDateSpan(unitEvents),
        relatedPrints,
      };
    });
  }, [allEvents, filteredEvents, boardUnits]);

  // Synchronized horizontal chronological rows across all displayed print columns
  const { rows: synchronizedRows, columnBounds } = useMemo(
    () => buildSynchronizedChronoRows(columns.map((c) => c.events)),
    [columns]
  );

  const visibleEventMap = useMemo(() => {
    const map = new Map<
      string,
      { event: HistoricalEvent; colIdx: number; rowIdx: number }
    >();
    synchronizedRows.forEach((row, rowIdx) => {
      row.cells.forEach((cellEvents, colIdx) => {
        for (const ev of cellEvents) {
          map.set(ev.id, { event: ev, colIdx, rowIdx });
        }
      });
    });
    return map;
  }, [synchronizedRows]);

  // Precompute cross-print links for each visible event
  const crossPrintLinksByEvent = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const [evId, { event, colIdx }] of visibleEventMap.entries()) {
      const { explicitRelated, reverseRelated } = findConnectedEvents(
        event,
        allEvents
      );
      const linkedUnitNums = new Set<string>();
      for (const rel of [...explicitRelated, ...reverseRelated]) {
        const entry = visibleEventMap.get(rel.id);
        if (entry && entry.colIdx !== colIdx) {
          const relUnit = extractEventUnit(rel);
          if (relUnit) {
            const meta = parseUnitMeta(relUnit);
            linkedUnitNums.add(
              meta.number ? `プリント${meta.number}` : meta.shortTitle
            );
          }
        }
      }
      if (linkedUnitNums.size > 0) {
        map.set(evId, Array.from(linkedUnitNums));
      }
    }
    return map;
  }, [visibleEventMap, allEvents]);

  // Count total direct cross-print links across the currently displayed columns
  const totalCrossLinksOnBoard = useMemo(() => {
    const seenPairs = new Set<string>();
    for (const [evId, { event, colIdx }] of visibleEventMap.entries()) {
      for (const relId of event.related_events) {
        const target = visibleEventMap.get(relId);
        if (target && target.colIdx !== colIdx) {
          const pairKey = [evId, relId].sort().join('::');
          seenPairs.add(pairKey);
        }
      }
    }
    return seenPairs.size;
  }, [visibleEventMap]);

  // Active focus event (hover takes live precedence over clicked drawer selection)
  const activeFocusId = hoveredEventId ?? selectedEventId;
  const activeFocusEntry = activeFocusId
    ? visibleEventMap.get(activeFocusId) ?? null
    : null;
  const activeFocusEvent = activeFocusEntry?.event ?? null;

  const connectedEventIds = useMemo(() => {
    if (!activeFocusEvent) return new Set<string>();
    const { explicitRelated, reverseRelated } = findConnectedEvents(
      activeFocusEvent,
      allEvents
    );
    const ids = new Set<string>();
    for (const r of [...explicitRelated, ...reverseRelated]) {
      if (visibleEventMap.has(r.id)) {
        ids.add(r.id);
      }
    }
    return ids;
  }, [activeFocusEvent, allEvents, visibleEventMap]);

  // Compute live SVG Bezier curves between active card and connected cards in OTHER columns
  const recalculateConnectors = useCallback(() => {
    if (!activeFocusEntry || !matrixBodyRef.current) {
      setConnectors([]);
      return;
    }

    const containerRect = matrixBodyRef.current.getBoundingClientRect();
    const srcEl = cardElementRefs.current.get(activeFocusEntry.event.id);
    if (!srcEl) {
      setConnectors([]);
      return;
    }
    const srcRect = srcEl.getBoundingClientRect();

    const nextCurves: ConnectorCurve[] = [];
    for (const relId of connectedEventIds) {
      const targetEntry = visibleEventMap.get(relId);
      if (!targetEntry || targetEntry.colIdx === activeFocusEntry.colIdx) {
        continue;
      }
      const dstEl = cardElementRefs.current.get(relId);
      if (!dstEl) continue;

      const dstRect = dstEl.getBoundingClientRect();
      const goingRight = targetEntry.colIdx > activeFocusEntry.colIdx;

      const startX =
        (goingRight ? srcRect.right : srcRect.left) - containerRect.left;
      const startY = srcRect.top + srcRect.height * 0.42 - containerRect.top;
      const endX =
        (goingRight ? dstRect.left : dstRect.right) - containerRect.left;
      const endY = dstRect.top + dstRect.height * 0.42 - containerRect.top;

      const dx = Math.abs(endX - startX);
      const curveOffset = Math.max(32, Math.min(96, dx * 0.42));
      const cp1X = goingRight ? startX + curveOffset : startX - curveOffset;
      const cp2X = goingRight ? endX - curveOffset : endX + curveOffset;

      const relType = getEventFocusRelation(
        targetEntry.event,
        activeFocusEntry.event,
        connectedEventIds
      );
      const relation: 'before' | 'after' | 'neutral' =
        relType === 'related-before'
          ? 'before'
          : relType === 'related-after'
            ? 'after'
            : 'neutral';

      nextCurves.push({
        id: `${activeFocusEntry.event.id}->${relId}`,
        path: `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${cp1X.toFixed(1)} ${startY.toFixed(1)}, ${cp2X.toFixed(1)} ${endY.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`,
        startX,
        startY,
        endX,
        endY,
        relation,
      });
    }

    setConnectors(nextCurves);
  }, [activeFocusEntry, connectedEventIds, visibleEventMap]);

  useLayoutEffect(() => {
    recalculateConnectors();
  }, [
    recalculateConnectors,
    boardUnits,
    expandedEventIds,
    expandAllFlows,
    cramMode,
    redSheetMode,
  ]);

  useEffect(() => {
    const handleResize = () => recalculateConnectors();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [recalculateConnectors]);

  const handleToggleUnitInBoard = (unitLabel: string) => {
    if (boardUnits.includes(unitLabel)) {
      if (boardUnits.length <= 2) return;
      onChangeBoardUnits(boardUnits.filter((u) => u !== unitLabel));
    } else {
      const next = [...boardUnits, unitLabel];
      const capped = next.length > 4 ? next.slice(next.length - 4) : next;
      const ordered = availableUnits.filter((u) => capped.includes(u));
      onChangeBoardUnits(ordered);
    }
  };

  const handleAddRelatedPrint = (targetUnit: string) => {
    if (boardUnits.includes(targetUnit)) return;
    const next =
      boardUnits.length >= 3
        ? [...boardUnits.slice(0, 2), targetUnit]
        : [...boardUnits, targetUnit];
    const ordered = availableUnits.filter((u) => next.includes(u));
    onChangeBoardUnits(ordered);
  };

  const matrixGridClass =
    columns.length <= 2
      ? 'grid-cols-[96px_repeat(2,minmax(0,1fr))]'
      : columns.length === 3
        ? 'grid-cols-[96px_repeat(3,minmax(0,1fr))]'
        : 'grid-cols-[88px_repeat(4,minmax(0,1fr))]';

  return (
    <div className="space-y-3.5" data-testid="print-board-view">
      {/* Compact 1-Row Relationship Presets & Free Multi-Print Picker */}
      <section
        aria-label="比較するプリントの組み合わせ"
        className="bg-white border border-[#E6E0D6] rounded-lg px-3.5 py-2.5 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-medium text-[#78716C] mr-0.5 whitespace-nowrap">
              関係セット:
            </span>
            {resolvedPresets.map((preset) => {
              const isActive = activePreset?.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onChangeBoardUnits(preset.units);
                    setShowCustomPicker(false);
                  }}
                  aria-pressed={isActive}
                  data-testid={`board-preset-${preset.id}`}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917] font-semibold'
                      : 'bg-[#FBF9F5] text-[#44403C] border-[#E6E0D6] hover:border-[#9A3412] hover:text-[#1C1917]'
                  }`}
                >
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      isActive ? 'text-[#F59E0B]' : 'text-[#9A3412]'
                    }`}
                  >
                    {preset.shortLabel}
                  </span>
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowCustomPicker((prev) => !prev)}
            aria-expanded={showCustomPicker}
            data-testid="board-custom-picker-toggle"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              showCustomPicker
                ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                : 'bg-white text-[#57534E] border-[#D6CEBE] hover:border-[#1C1917] hover:text-[#1C1917]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>自由に選ぶ（{boardUnits.length}枚）</span>
          </button>
        </div>

        {/* Free 2–4 Print Multi-Selector */}
        {showCustomPicker && (
          <div
            data-testid="board-custom-picker"
            className="pt-2 border-t border-[#F0EAE0] space-y-2"
          >
            <div className="text-[11px] text-[#78716C]">
              並べて比較したいプリントを2〜4枚まで選択できます（4枚を超えると古い選択が入れ替わります）
            </div>
            <div className="flex flex-wrap gap-1.5">
              {availableUnits.map((unitLabel) => {
                const meta = parseUnitMeta(unitLabel);
                const selected = boardUnits.includes(unitLabel);
                return (
                  <button
                    key={unitLabel}
                    type="button"
                    onClick={() => handleToggleUnitInBoard(unitLabel)}
                    aria-pressed={selected}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917] font-medium'
                        : 'bg-[#FBF9F5] text-[#57534E] border-[#E6E0D6] hover:border-[#9A3412]'
                    }`}
                  >
                    {selected && (
                      <Check
                        className="w-3 h-3 text-[#F59E0B] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span className="font-mono tabular-nums text-[11px] opacity-85">
                      {meta.number}
                    </span>
                    <span>{meta.shortTitle}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Calm 1-Line Relationship Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#F0EAE0] text-xs">
          <p className="text-[#44403C] leading-relaxed flex items-center gap-2 min-w-0">
            <Link2
              className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0"
              aria-hidden="true"
            />
            <span>
              {activePreset ? (
                activePreset.summary
              ) : (
                <>
                  表示中の {columns.length} プリント間に{' '}
                  <strong className="font-mono tabular-nums text-[#1D4ED8]">
                    {totalCrossLinksOnBoard}件
                  </strong>{' '}
                  の直接つながりがあります。出来事にカーソルを合わせるかクリックすると、プリントをまたぐ関連線が光ります。
                </>
              )}
            </span>
          </p>

          {activeFocusEvent ? (
            <div className="inline-flex items-center gap-2 text-[#1D4ED8] shrink-0">
              <span className="font-medium">
                「{activeFocusEvent.title}」の関連 {connectors.length}本を表示中
              </span>
              {selectedEventId && (
                <button
                  type="button"
                  onClick={onClearSelection}
                  className="underline underline-offset-2 text-[#57534E] hover:text-[#1C1917]"
                >
                  解除
                </button>
              )}
            </div>
          ) : (
            <span className="text-[11px] text-[#78716C] shrink-0">
              同じ年代が横一列に揃います · 出来事に重ねると関連線を表示
            </span>
          )}
        </div>
      </section>

      {/* Synchronized Chronological Comparative Timeline Ledger */}
      <div
        className="bg-white border border-[#E6E0D6] rounded-xl overflow-clip shadow-[0_1px_2px_rgba(28,25,23,0.03)]"
        onMouseLeave={() => setHoveredEventId(null)}
      >
        {/* Sticky Aligned Print Header Row */}
        <div
          className={`grid ${matrixGridClass} items-stretch sticky top-[57px] z-20 bg-[#F4F0E8]/95 backdrop-blur-sm border-b-2 border-[#D6CEBE]`}
        >
          {/* Left Axis Column Header */}
          <div className="px-3 py-3 flex flex-col justify-between bg-[#EFEAE0]/90">
            <span className="font-mono text-[11px] font-bold tracking-wider text-[#9A3412]">
              年代
            </span>
            <span className="text-[10px] text-[#78716C] leading-tight">
              横列で同時代を比較
            </span>
          </div>

          {/* Print Column Headers */}
          {columns.map((col) => (
            <header
              key={col.unitLabel}
              data-testid={`board-column-${col.meta.number ?? col.meta.shortTitle}`}
              aria-label={col.unitLabel}
              className="min-w-0 border-l border-[#D6CEBE] px-3.5 py-3 flex flex-col justify-between gap-1.5"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs min-w-0">
                    {col.meta.number && (
                      <span className="font-mono font-bold text-[#9A3412] shrink-0">
                        プリント {col.meta.number}
                      </span>
                    )}
                    <span className="text-[#A8A29E]" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-[#78716C] truncate">
                      {col.dateSpan}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onJumpToFlashcardsUnit(col.unitLabel)}
                      title={`「${col.meta.shortTitle}」の一問一答を解く`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-[#1C1917] bg-white border border-[#D6CEBE] hover:border-[#9A3412] hover:text-[#9A3412] rounded transition-colors whitespace-nowrap"
                    >
                      <BookOpen className="w-3 h-3" aria-hidden="true" />
                      一問一答
                    </button>
                    <button
                      type="button"
                      onClick={() => onFocusSinglePrint(col.unitLabel)}
                      title="このプリントを1枚集中モードで開く"
                      aria-label={`${col.meta.title}を1枚集中表示`}
                      className="p-1 text-[#78716C] hover:text-[#1C1917] hover:bg-white rounded transition-colors"
                    >
                      <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    {columns.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeBoardUnits(
                            boardUnits.filter((u) => u !== col.unitLabel)
                          )
                        }
                        title="このプリント列を閉じる"
                        aria-label={`${col.meta.title}の列を閉じる`}
                        className="p-1 text-[#78716C] hover:text-[#9A3412] hover:bg-white rounded transition-colors"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <h2 className="text-[16px] font-serif font-bold text-[#1C1917] leading-snug">
                  {col.meta.title}
                </h2>
              </div>

              {/* Related Prints Quick Bridge */}
              {col.relatedPrints.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#78716C] pt-1 border-t border-[#E6E0D6]/80">
                  <span className="shrink-0">関連:</span>
                  {col.relatedPrints.map((rp) => {
                    const rpMeta = parseUnitMeta(rp.targetUnit);
                    const isOnBoard = boardUnits.includes(rp.targetUnit);
                    return (
                      <button
                        key={rp.targetUnit}
                        type="button"
                        onClick={() =>
                          isOnBoard
                            ? onFocusSinglePrint(rp.targetUnit)
                            : handleAddRelatedPrint(rp.targetUnit)
                        }
                        title={
                          isOnBoard
                            ? '表示中（クリックで1枚集中表示）'
                            : `クリックで「${rpMeta.title}」を並べて比較`
                        }
                        className={`inline-flex items-center gap-0.5 transition-colors whitespace-nowrap ${
                          isOnBoard
                            ? 'font-semibold text-[#1D4ED8] hover:underline'
                            : 'text-[#57534E] hover:text-[#9A3412] underline decoration-dotted underline-offset-2'
                        }`}
                      >
                        <span className="font-mono tabular-nums">
                          {rpMeta.number}
                        </span>
                        <span>{rpMeta.shortTitle}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </header>
          ))}
        </div>

        {/* Synchronized Chronological Rows + Live Cross-Print SVG Curves */}
        <div ref={matrixBodyRef} className="relative">
          {/* Cross-Print SVG Connector Overlay */}
          {connectors.length > 0 && (
            <svg
              aria-hidden="true"
              data-testid="cross-print-svg-overlay"
              className="pointer-events-none absolute inset-0 w-full h-full z-20 overflow-visible"
            >
              <defs>
                <marker
                  id="chrononote-arrow-lapis"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5.5"
                  markerHeight="5.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#1D4ED8" />
                </marker>
              </defs>
              {connectors.map((curve) => (
                <g key={curve.id}>
                  <path
                    d={curve.path}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="4.5"
                    strokeOpacity="0.88"
                  />
                  <path
                    d={curve.path}
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth="2"
                    strokeOpacity="0.88"
                    strokeDasharray={
                      curve.relation === 'before' ? '5 3' : undefined
                    }
                    markerEnd="url(#chrononote-arrow-lapis)"
                  />
                  <circle
                    cx={curve.startX}
                    cy={curve.startY}
                    r="3.5"
                    fill="#1D4ED8"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                </g>
              ))}
            </svg>
          )}

          {synchronizedRows.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#78716C]">
              表示条件に一致する出来事がありません
            </div>
          ) : (
            <div>
              {synchronizedRows.map((row, rowIdx) => {
                const isActiveRow = activeFocusEntry?.rowIdx === rowIdx;
                const isLastRow = rowIdx === synchronizedRows.length - 1;

                return (
                  <div
                    key={row.band.id}
                    data-testid={`board-band-${row.band.id}`}
                    className={`grid ${matrixGridClass} items-stretch ${
                      !isLastRow ? 'border-b border-[#E6E0D6]' : ''
                    } ${
                      rowIdx % 2 === 0 ? 'bg-[#FBF9F5]/65' : 'bg-[#F4F0E8]/35'
                    }`}
                  >
                    {/* Left Shared Chronological Axis Cell */}
                    <div
                      className={`px-3 py-3.5 flex flex-col justify-start transition-colors ${
                        isActiveRow
                          ? 'bg-[#EFF6FF]/90 border-r-2 border-[#1D4ED8]'
                          : 'bg-[#F4F0E8]/60'
                      }`}
                    >
                      <span
                        className={`font-mono tabular-nums text-[12.5px] font-bold leading-snug whitespace-nowrap ${
                          isActiveRow ? 'text-[#1D4ED8]' : 'text-[#9A3412]'
                        }`}
                      >
                        {row.band.label}
                      </span>
                      {row.band.sublabel && (
                        <span className="mt-1 text-[10px] text-[#78716C] leading-snug">
                          {row.band.sublabel}
                        </span>
                      )}
                    </div>

                    {/* Synchronized Print Cells for This Period */}
                    {row.cells.map((cellEvents, colIdx) => {
                      const col = columns[colIdx];
                      const bounds = columnBounds[colIdx];
                      const hasBefore =
                        bounds.firstRow !== -1 && rowIdx > bounds.firstRow;
                      const hasAfter =
                        bounds.lastRow !== -1 && rowIdx < bounds.lastRow;
                      const isBetween =
                        bounds.firstRow !== -1 &&
                        rowIdx > bounds.firstRow &&
                        rowIdx < bounds.lastRow;

                      return (
                        <div
                          key={`${row.band.id}-${col.unitLabel}`}
                          className="relative min-w-0 border-l border-[#E6E0D6] px-3 py-3"
                        >
                          {cellEvents.length === 0 ? (
                            isBetween ? (
                              /* Subtle vertical continuation rail showing this print spans through this era */
                              <div
                                className="absolute top-0 bottom-0 left-[17px] w-px bg-[#D6CEBE]/75"
                                aria-hidden="true"
                              />
                            ) : (
                              <div className="min-h-[24px]" aria-hidden="true" />
                            )
                          ) : (
                            <div className="relative space-y-2.5">
                              {/* Continuous column timeline spine connecting across band boundaries */}
                              {hasBefore && (
                                <div
                                  className="absolute -top-3 left-[5px] h-7 w-px bg-[#D6CEBE]"
                                  aria-hidden="true"
                                />
                              )}
                              {hasAfter && (
                                <div
                                  className="absolute top-4 -bottom-3 left-[5px] w-px bg-[#D6CEBE]"
                                  aria-hidden="true"
                                />
                              )}

                              {cellEvents.map((ev, evIdx) => {
                                const isLastInCell =
                                  evIdx === cellEvents.length - 1;
                                const focusRelation = getEventFocusRelation(
                                  ev,
                                  activeFocusEvent,
                                  connectedEventIds
                                );
                                const isFocused = focusRelation === 'selected';
                                const isConnected =
                                  focusRelation === 'related-before' ||
                                  focusRelation === 'related-after' ||
                                  focusRelation === 'related';
                                const isDimmed =
                                  Boolean(activeFocusEvent) &&
                                  connectedEventIds.size > 0 &&
                                  focusRelation === 'unrelated';

                                const assignedColorId = eventColors[ev.id];
                                const colorDef = assignedColorId
                                  ? COLOR_PALETTE.find(
                                      (c) => c.id === assignedColorId
                                    )
                                  : undefined;

                                const eventKind = resolveEventNotationKind(ev);
                                const keyTerms = getEventKeyTerms(ev);
                                const flowSteps = ev.flow_steps ?? [];
                                const flowKindChain =
                                  buildFlowKindChain(flowSteps);
                                const hasStructured = Boolean(
                                  ev.war ||
                                    ev.alliance ||
                                    ev.treaty ||
                                    ev.conference
                                );
                                const isStepsExpanded =
                                  expandAllFlows ||
                                  expandedEventIds.has(ev.id);
                                const crossLinks =
                                  crossPrintLinksByEvent.get(ev.id) ?? [];

                                const handleCardKeyDown = (
                                  e: KeyboardEvent<HTMLDivElement>
                                ) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    onSelectEvent(ev.id);
                                  }
                                };

                                return (
                                  <div
                                    key={ev.id}
                                    className={`relative flex items-stretch gap-2.5 transition-opacity duration-150 ${
                                      isDimmed
                                        ? 'opacity-40 hover:opacity-100'
                                        : 'opacity-100'
                                    }`}
                                  >
                                    {/* Slim Spine Dot */}
                                    <div
                                      className="relative flex flex-col items-center shrink-0 w-2.5 pt-3.5"
                                      aria-hidden="true"
                                    >
                                      {!isLastInCell && (
                                        <div className="absolute top-5 bottom-[-0.95rem] w-px bg-[#D6CEBE]" />
                                      )}
                                      <div
                                        className={`relative z-10 rounded-full ${
                                          isFocused
                                            ? 'w-2.5 h-2.5 bg-[#9A3412] ring-4 ring-[#9A3412]/20'
                                            : isConnected
                                              ? 'w-2.5 h-2.5 bg-[#1D4ED8] ring-4 ring-[#1D4ED8]/20'
                                              : ev.importance === 3
                                                ? 'w-2 h-2 bg-[#9A3412]'
                                                : 'w-2 h-2 bg-[#FBF9F5] border-2 border-[#78716C]'
                                        }`}
                                      />
                                    </div>

                                    {/* Calm Scannable Board Card */}
                                    <div
                                      ref={setCardRef(ev.id)}
                                      role="button"
                                      tabIndex={0}
                                      data-testid={`board-card-${ev.id}`}
                                      data-board-event-id={ev.id}
                                      data-board-focus={focusRelation}
                                      onMouseEnter={() =>
                                        setHoveredEventId(ev.id)
                                      }
                                      onClick={() => onSelectEvent(ev.id)}
                                      onKeyDown={handleCardKeyDown}
                                      aria-pressed={selectedEventId === ev.id}
                                      className={`relative z-10 flex-1 min-w-0 text-left cursor-pointer rounded-lg px-3 py-2.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C1917] ${
                                        isFocused
                                          ? 'bg-white border border-[#1C1917] shadow-sm'
                                          : isConnected
                                            ? 'bg-[#F5F8FF] border border-[#1D4ED8] shadow-xs'
                                            : 'bg-white border border-[#E6E0D6] hover:border-[#B8AFA0]'
                                      }`}
                                      style={
                                        colorDef && !isConnected
                                          ? {
                                              backgroundColor:
                                                colorDef.surfaceHex,
                                              borderColor: isFocused
                                                ? '#1C1917'
                                                : colorDef.borderHex,
                                            }
                                          : undefined
                                      }
                                    >
                                      {/* Date + Event Type + Cross-Link Relation */}
                                      <div className="flex items-center justify-between gap-1.5 mb-1">
                                        <div className="flex items-center gap-1.5 min-w-0 text-[11px]">
                                          <span
                                            className={`font-mono tabular-nums font-semibold whitespace-nowrap ${
                                              isConnected
                                                ? 'text-[#1D4ED8]'
                                                : 'text-[#9A3412]'
                                            }`}
                                          >
                                            {ev.date}
                                          </span>
                                          <span
                                            className="text-[#D6CEBE]"
                                            aria-hidden="true"
                                          >
                                            ·
                                          </span>
                                          <NotationStamp
                                            kind={eventKind}
                                            size="xs"
                                          />
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                          {isConnected && (
                                            <span className="text-[10.5px] font-semibold text-[#1D4ED8]">
                                              {focusRelation ===
                                              'related-before'
                                                ? '原因・前'
                                                : focusRelation ===
                                                    'related-after'
                                                  ? '影響・次'
                                                  : '関連'}
                                            </span>
                                          )}
                                          {ev.importance === 3 && (
                                            <Star
                                              className="w-3 h-3 fill-[#9A3412] text-[#9A3412]"
                                              aria-label="最重要"
                                            />
                                          )}
                                          {colorDef && (
                                            <span
                                              className="w-2 h-2 rounded-[2px] shrink-0"
                                              style={{
                                                backgroundColor:
                                                  colorDef.swatchHex,
                                              }}
                                              title={
                                                colorLabels[colorDef.id] ||
                                                colorDef.defaultLabel
                                              }
                                            />
                                          )}
                                        </div>
                                      </div>

                                      {/* Card Title */}
                                      <h3 className="text-[14px] font-serif font-semibold text-[#1C1917] leading-snug">
                                        <RedSheetText
                                          text={ev.title}
                                          keyTerms={keyTerms}
                                          enabled={redSheetMode}
                                          scopeKey={`board-${ev.id}-title`}
                                          revealedKeys={revealedTermKeys}
                                          onToggleTerm={onToggleRevealTerm}
                                        />
                                      </h3>

                                      {/* ONE High-Signal Takeaway */}
                                      {ev.war && (
                                        <WarMatchupBlock
                                          war={ev.war}
                                          scopePrefix={`board-${ev.id}`}
                                          compact
                                          keyTerms={keyTerms}
                                          redSheetMode={redSheetMode}
                                          revealedTermKeys={revealedTermKeys}
                                          onToggleRevealTerm={
                                            onToggleRevealTerm
                                          }
                                        />
                                      )}
                                      {!ev.war && ev.alliance && (
                                        <AllianceBlock
                                          alliance={ev.alliance}
                                          scopePrefix={`board-${ev.id}`}
                                          compact
                                          keyTerms={keyTerms}
                                          redSheetMode={redSheetMode}
                                          revealedTermKeys={revealedTermKeys}
                                          onToggleRevealTerm={
                                            onToggleRevealTerm
                                          }
                                        />
                                      )}
                                      {!ev.war &&
                                        !ev.alliance &&
                                        ev.treaty && (
                                          <TreatyBlock
                                            treaty={ev.treaty}
                                            scopePrefix={`board-${ev.id}`}
                                            compact
                                            keyTerms={keyTerms}
                                            redSheetMode={redSheetMode}
                                            revealedTermKeys={revealedTermKeys}
                                            onToggleRevealTerm={
                                              onToggleRevealTerm
                                            }
                                          />
                                        )}
                                      {!ev.war &&
                                        !ev.alliance &&
                                        !ev.treaty &&
                                        ev.conference && (
                                          <ConferenceBlock
                                            conference={ev.conference}
                                            scopePrefix={`board-${ev.id}`}
                                            compact
                                            keyTerms={keyTerms}
                                            redSheetMode={redSheetMode}
                                            revealedTermKeys={revealedTermKeys}
                                            onToggleRevealTerm={
                                              onToggleRevealTerm
                                            }
                                          />
                                        )}

                                      {!hasStructured && ev.description && (
                                        <p className="mt-1 text-xs text-[#57534E] leading-relaxed line-clamp-2">
                                          <RedSheetText
                                            text={ev.description}
                                            keyTerms={keyTerms}
                                            enabled={redSheetMode}
                                            scopeKey={`board-${ev.id}-desc`}
                                            revealedKeys={revealedTermKeys}
                                            onToggleTerm={onToggleRevealTerm}
                                          />
                                        </p>
                                      )}

                                      {/* Bottom Quiet Action Row: Flow Toggle + Cross-Print Bridge Hint */}
                                      {(flowSteps.length >= 2 ||
                                        crossLinks.length > 0) && (
                                        <div className="mt-2 pt-1.5 border-t border-[#F0EAE0] flex flex-wrap items-center justify-between gap-1.5">
                                          {flowSteps.length >= 2 ? (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                toggleEventFlow(ev.id);
                                              }}
                                              aria-expanded={isStepsExpanded}
                                              data-testid={`board-flow-toggle-${ev.id}`}
                                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#78716C] hover:text-[#1C1917] transition-colors"
                                            >
                                              {isStepsExpanded ? (
                                                <ChevronDown
                                                  className="w-3 h-3 text-[#9A3412]"
                                                  aria-hidden="true"
                                                />
                                              ) : (
                                                <ChevronRight
                                                  className="w-3 h-3 text-[#9A3412]"
                                                  aria-hidden="true"
                                                />
                                              )}
                                              <span>
                                                {isStepsExpanded
                                                  ? '流れを閉じる'
                                                  : `流れ（${flowSteps.length}）`}
                                              </span>
                                              {!isStepsExpanded &&
                                                flowKindChain.length >= 2 && (
                                                  <span className="text-[10px] text-[#A8A29E] truncate max-w-[130px]">
                                                    {flowKindChain
                                                      .map(
                                                        (k) =>
                                                          NOTATION_META[k]
                                                            .shortMark
                                                      )
                                                      .join('→')}
                                                  </span>
                                                )}
                                            </button>
                                          ) : (
                                            <span />
                                          )}

                                          {crossLinks.length > 0 && (
                                            <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#1D4ED8]/85 whitespace-nowrap">
                                              <ArrowRight
                                                className="w-3 h-3 shrink-0"
                                                aria-hidden="true"
                                              />
                                              <span>
                                                {crossLinks.join('・')}と関連
                                              </span>
                                            </span>
                                          )}
                                        </div>
                                      )}

                                      {/* Expanded Step Sequence */}
                                      {isStepsExpanded &&
                                        flowSteps.length >= 2 && (
                                          <ol className="mt-2 pt-1.5 border-t border-[#F0EAE0] space-y-1.5">
                                            {flowSteps.map((step, sIdx) => {
                                              const stepKind =
                                                resolveStepNotationKind(step);
                                              return (
                                                <li
                                                  key={`${ev.id}-bs-${sIdx}`}
                                                  className="flex items-start gap-1.5 text-xs leading-snug"
                                                >
                                                  <span className="font-mono tabular-nums text-[10.5px] font-semibold text-[#9A3412] w-3.5 shrink-0 pt-0.5">
                                                    {sIdx + 1}.
                                                  </span>
                                                  <div className="min-w-0 flex-1">
                                                    <span className="font-mono tabular-nums text-[10.5px] text-[#78716C] mr-1">
                                                      {step.date}
                                                    </span>
                                                    <NotationStamp
                                                      kind={stepKind}
                                                      size="xs"
                                                    />{' '}
                                                    <span className="text-[#1C1917] font-medium">
                                                      <RedSheetText
                                                        text={step.title}
                                                        keyTerms={keyTerms}
                                                        enabled={redSheetMode}
                                                        scopeKey={`board-${ev.id}-st-${sIdx}`}
                                                        revealedKeys={
                                                          revealedTermKeys
                                                        }
                                                        onToggleTerm={
                                                          onToggleRevealTerm
                                                        }
                                                      />
                                                    </span>
                                                  </div>
                                                </li>
                                              );
                                            })}
                                          </ol>
                                        )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
