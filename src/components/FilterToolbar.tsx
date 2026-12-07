import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Columns3,
  Eye,
  FileText,
  GitCompareArrows,
  List,
  Palette,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
  Zap,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  COLOR_PALETTE,
  type ColorLabelsMap,
  type EventCategory,
  type TimelineFilters,
  type TimelineGranularity,
  type TimelineGroupMode,
  type TimelineScope,
  type ViewMode,
} from '../types/timeline';
import {
  parseUnitMeta,
  type ColorCountsSummary,
} from '../utils/timelineParser';

export interface PrintUnitSummary {
  unitLabel: string;
  count: number;
  dateRange: string;
}

interface FilterToolbarProps {
  datasetTitle: string;
  totalCount: number;
  filteredCount: number;
  activeView: ViewMode;
  timelineScope: TimelineScope;
  onChangeTimelineScope: (scope: TimelineScope) => void;
  timelineGranularity?: TimelineGranularity;
  selectedPrintUnit: string;
  prevPrintUnit: string | null;
  nextPrintUnit: string | null;
  onSelectPrintUnit: (unit: string) => void;
  groupMode: TimelineGroupMode;
  onChangeGroupMode: (mode: TimelineGroupMode) => void;
  availableCategories: EventCategory[];
  unitSummaries: PrintUnitSummary[];
  filters: TimelineFilters;
  colorCounts: ColorCountsSummary;
  colorLabels: ColorLabelsMap;
  redSheetMode: boolean;
  onToggleRedSheetMode: () => void;
  cramMode: boolean;
  onToggleCramMode: () => void;
  expandAllFlows: boolean;
  onToggleExpandAllFlows: () => void;
  revealedCount: number;
  onResetRevealedTerms: () => void;
  activeTrickyTitle?: string | null;
  onOpenTrickyFocus?: () => void;
  onClearTrickyFocus?: () => void;
  onOpenColorEdit: () => void;
  onChangeFilters: (next: TimelineFilters) => void;
  onResetFilters: () => void;
}

export function FilterToolbar({
  datasetTitle,
  totalCount,
  filteredCount,
  activeView,
  timelineScope,
  onChangeTimelineScope,
  timelineGranularity = 'steps',
  selectedPrintUnit,
  prevPrintUnit,
  nextPrintUnit,
  onSelectPrintUnit,
  groupMode,
  onChangeGroupMode,
  availableCategories,
  unitSummaries,
  filters,
  colorCounts,
  colorLabels,
  redSheetMode,
  onToggleRedSheetMode,
  cramMode,
  onToggleCramMode,
  expandAllFlows,
  onToggleExpandAllFlows,
  revealedCount,
  onResetRevealedTerms,
  activeTrickyTitle,
  onOpenTrickyFocus,
  onClearTrickyFocus,
  onOpenColorEdit,
  onChangeFilters,
  onResetFilters,
}: FilterToolbarProps) {
  const [isStudyMenuOpen, setIsStudyMenuOpen] = useState(false);
  const [isPrintIndexOpen, setIsPrintIndexOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isStudyMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setIsStudyMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsStudyMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isStudyMenuOpen]);

  useEffect(() => {
    if (!isPrintIndexOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPrintIndexOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPrintIndexOpen]);

  useEffect(() => {
    if (isMobileSearchOpen) {
      mobileSearchInputRef.current?.focus();
    }
  }, [isMobileSearchOpen]);

  const hasUnits = unitSummaries.length > 0;
  const isSearching = filters.search.trim() !== '';
  const isBoardActiveOnDesktop =
    activeView === 'timeline' &&
    timelineScope === 'compare' &&
    unitSummaries.length >= 2 &&
    !isSearching &&
    !activeTrickyTitle;

  const selectedPrintMeta = selectedPrintUnit
    ? parseUnitMeta(selectedPrintUnit)
    : null;

  const hasAssignedColors = colorCounts.assignedTotal > 0;

  const activeToolCount =
    (redSheetMode ? 1 : 0) +
    (cramMode ? 1 : 0) +
    (activeView === 'timeline' &&
    timelineGranularity === 'flows' &&
    expandAllFlows
      ? 1
      : 0) +
    (activeTrickyTitle ? 1 : 0) +
    (filters.category !== 'all' ? 1 : 0) +
    (filters.color !== 'all' ? 1 : 0) +
    (filters.sortOrder === 'desc' ? 1 : 0) +
    (activeView === 'timeline' &&
    timelineScope === 'all' &&
    groupMode !== 'era'
      ? 1
      : 0);

  const hasActiveStatusStrip =
    redSheetMode ||
    cramMode ||
    Boolean(activeTrickyTitle) ||
    isSearching ||
    filters.category !== 'all' ||
    filters.color !== 'all';

  const activeColorDef =
    filters.color !== 'all'
      ? COLOR_PALETTE.find((c) => c.id === filters.color) ?? null
      : null;

  const handleChooseUnitFromModal = (unit: string) => {
    if (activeTrickyTitle && onClearTrickyFocus) {
      onClearTrickyFocus();
    }
    onSelectPrintUnit(unit);
    setIsPrintIndexOpen(false);
  };

  const handleResetAll = () => {
    onResetFilters();
    if (redSheetMode) onToggleRedSheetMode();
    if (expandAllFlows) onToggleExpandAllFlows();
    if (groupMode !== 'era') onChangeGroupMode('era');
  };

  return (
    <section
      aria-label="表示切替と学習メニュー"
      className="bg-[#FBF9F5] border-b border-[#E6E0D6]"
    >
      <div
        className={`${
          isBoardActiveOnDesktop ? 'max-w-[1440px]' : 'max-w-[1280px]'
        } mx-auto px-3.5 sm:px-6 lg:px-8 py-2`}
      >
        {/* Strictly Single-Row Workspace Bar */}
        <div className="flex items-center justify-between gap-2 sm:gap-3 min-h-[40px]">
          {/* Left Zone: Unified Scope Switcher + Contextual Print Picker */}
          <div className="flex items-center gap-2 min-w-0">
            {hasUnits ? (
              <>
                <div
                  role="group"
                  aria-label="年表の表示範囲"
                  className="inline-flex items-center p-0.5 bg-[#EFEAE0] rounded-lg shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => onChangeTimelineScope('all')}
                    aria-pressed={
                      timelineScope === 'all' ||
                      (activeView === 'places' && timelineScope === 'compare')
                    }
                    data-testid="scope-tab-all"
                    className={`inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-[30px] px-2.5 sm:px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      timelineScope === 'all' ||
                      (activeView === 'places' && timelineScope === 'compare')
                        ? 'bg-[#1C1917] text-[#FBF9F5] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    <List className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{activeView === 'places' ? '全範囲' : '全年表'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onChangeTimelineScope('print')}
                    aria-pressed={timelineScope === 'print'}
                    data-testid="scope-tab-print"
                    className={`inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-[30px] px-2.5 sm:px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      timelineScope === 'print'
                        ? 'bg-[#1C1917] text-[#FBF9F5] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    <FileText
                      className="w-3.5 h-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>プリント別</span>
                  </button>

                  {activeView === 'timeline' && unitSummaries.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => onChangeTimelineScope('compare')}
                      aria-pressed={timelineScope === 'compare'}
                      data-testid="scope-tab-compare"
                      className={`hidden lg:inline-flex items-center gap-1.5 min-h-[30px] px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        timelineScope === 'compare'
                          ? 'bg-[#1C1917] text-[#FBF9F5] shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      <Columns3
                        className="w-3.5 h-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>並べて比較</span>
                    </button>
                  )}
                </div>

                {/* Inline Print Picker (only when プリント別 mode is active) */}
                {timelineScope === 'print' && selectedPrintMeta && (
                  <div className="flex items-center gap-1 min-w-0">
                    <button
                      type="button"
                      disabled={!prevPrintUnit}
                      onClick={() =>
                        prevPrintUnit && onSelectPrintUnit(prevPrintUnit)
                      }
                      aria-label="前のプリントへ"
                      className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-md border border-[#E6E0D6] bg-white text-[#57534E] hover:text-[#1C1917] hover:border-[#1C1917] disabled:opacity-35 disabled:pointer-events-none transition-colors shrink-0"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsPrintIndexOpen(true)}
                      data-testid="print-index-trigger"
                      aria-label="プリントを選ぶ"
                      className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[32px] max-w-[165px] sm:max-w-[260px] px-2.5 text-xs font-medium bg-white text-[#1C1917] border border-[#D6CEBE] hover:border-[#9A3412] rounded-lg sm:rounded-md transition-colors min-w-0"
                    >
                      {selectedPrintMeta.number && (
                        <span className="font-mono tabular-nums font-bold text-[#9A3412] shrink-0">
                          {selectedPrintMeta.number}
                        </span>
                      )}
                      <span className="truncate">
                        {selectedPrintMeta.shortTitle}
                      </span>
                      <ChevronDown
                        className="w-3.5 h-3.5 text-[#78716C] shrink-0"
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      disabled={!nextPrintUnit}
                      onClick={() =>
                        nextPrintUnit && onSelectPrintUnit(nextPrintUnit)
                      }
                      aria-label="次のプリントへ"
                      className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-md border border-[#E6E0D6] bg-white text-[#57534E] hover:text-[#1C1917] hover:border-[#1C1917] disabled:opacity-35 disabled:pointer-events-none transition-colors shrink-0"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {/* Quiet count indicator in Full Timeline */}
                {timelineScope === 'all' && (
                  <span className="hidden md:inline text-xs font-mono tabular-nums text-[#78716C] whitespace-nowrap">
                    {filteredCount === totalCount
                      ? `全${totalCount}件`
                      : `${filteredCount} / ${totalCount}件`}
                  </span>
                )}
              </>
            ) : (
              <div className="flex items-baseline gap-2 min-w-0">
                <h1 className="text-sm sm:text-base font-serif font-semibold text-[#1C1917] truncate">
                  {datasetTitle}
                </h1>
                <span className="text-xs font-mono tabular-nums text-[#78716C] shrink-0">
                  {filteredCount}件
                </span>
              </div>
            )}
          </div>

          {/* Right Zone: Quiet Search + Unified Study Menu Popover */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Desktop Inline Search */}
            <div className="hidden md:block relative w-48 lg:w-60">
              <Search
                className="w-3.5 h-3.5 text-[#78716C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="timeline-search-desktop" className="sr-only">
                出来事・人物・語句を検索
              </label>
              <input
                id="timeline-search-desktop"
                type="text"
                value={filters.search}
                onChange={(e) =>
                  onChangeFilters({ ...filters, search: e.target.value })
                }
                placeholder="出来事・語句を検索..."
                className="w-full h-8 pl-8 pr-7 text-xs bg-white border border-[#E6E0D6] hover:border-[#D6CEBE] rounded-md text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#9A3412] transition-colors"
              />
              {filters.search && (
                <button
                  type="button"
                  aria-label="検索をクリア"
                  onClick={() => onChangeFilters({ ...filters, search: '' })}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-[#78716C] hover:text-[#1C1917]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Mobile Search Toggle */}
            <button
              type="button"
              onClick={() => setIsMobileSearchOpen((prev) => !prev)}
              aria-expanded={isMobileSearchOpen}
              aria-label="検索を開く"
              data-testid="mobile-search-toggle"
              className={`md:hidden inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded-lg border transition-colors ${
                isMobileSearchOpen || isSearching
                  ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                  : 'bg-white text-[#57534E] border-[#D6CEBE]'
              }`}
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Unified Study & Filter Popover Trigger */}
            <div ref={menuContainerRef} className="relative">
              <button
                type="button"
                onClick={() => setIsStudyMenuOpen((prev) => !prev)}
                aria-expanded={isStudyMenuOpen}
                aria-haspopup="dialog"
                data-testid="study-menu-toggle"
                className={`inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[32px] px-2.5 sm:px-3 text-xs font-medium rounded-lg sm:rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                  isStudyMenuOpen || activeToolCount > 0
                    ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                    : 'bg-white text-[#44403C] border-[#D6CEBE] hover:border-[#1C1917] hover:text-[#1C1917]'
                }`}
              >
                <SlidersHorizontal
                  className="w-3.5 h-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">学習メニュー</span>
                <span className="sm:hidden">学習</span>
                {activeToolCount > 0 && (
                  <span className="font-mono tabular-nums text-[11px] text-[#F59E0B]">
                    {activeToolCount}
                  </span>
                )}
              </button>

              {/* Calm Popover Menu housing all secondary study & filter tools */}
              {isStudyMenuOpen && (
                <div
                  role="dialog"
                  aria-label="学習モードと絞り込み"
                  data-testid="study-menu-popover"
                  className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[104px] sm:top-full sm:mt-2 z-40 sm:w-[340px] max-h-[76dvh] overflow-y-auto archival-scroll bg-white border border-[#D6CEBE] rounded-xl shadow-xl p-4 space-y-4"
                >
                  {/* Section 1: Study Modes */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#78716C]">
                        学習サポート
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsStudyMenuOpen(false)}
                        aria-label="メニューを閉じる"
                        className="p-1 text-[#78716C] hover:text-[#1C1917] rounded"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={onToggleRedSheetMode}
                        aria-pressed={redSheetMode}
                        data-testid="redsheet-mode-toggle"
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 sm:py-2 rounded-lg border text-left transition-colors ${
                          redSheetMode
                            ? 'bg-[#FFF5F2] border-[#9A3412]/40 text-[#9A3412]'
                            : 'bg-[#FBF9F5] border-transparent hover:border-[#E6E0D6] text-[#1C1917]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>
                            <span className="block text-xs font-semibold">
                              赤シート（語句隠し）
                            </span>
                            <span className="block text-[11px] text-[#78716C]">
                              重要語句を隠してタップで確認
                            </span>
                          </span>
                        </span>
                        <span
                          className={`text-[11px] font-mono font-semibold shrink-0 ${
                            redSheetMode ? 'text-[#9A3412]' : 'text-[#A8A29E]'
                          }`}
                        >
                          {redSheetMode ? 'ON' : 'OFF'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={onToggleCramMode}
                        aria-pressed={cramMode}
                        data-testid="cram-mode-toggle"
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 sm:py-2 rounded-lg border text-left transition-colors ${
                          cramMode
                            ? 'bg-[#FFF5F2] border-[#9A3412]/40 text-[#9A3412]'
                            : 'bg-[#FBF9F5] border-transparent hover:border-[#E6E0D6] text-[#1C1917]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>
                            <span className="block text-xs font-semibold">
                              最重要のみに絞る（★3）
                            </span>
                            <span className="block text-[11px] text-[#78716C]">
                              テスト直前に最重要（★3）へ集中
                            </span>
                          </span>
                        </span>
                        <span
                          className={`text-[11px] font-mono font-semibold shrink-0 ${
                            cramMode ? 'text-[#9A3412]' : 'text-[#A8A29E]'
                          }`}
                        >
                          {cramMode ? 'ON' : 'OFF'}
                        </span>
                      </button>

                      {activeView === 'timeline' &&
                        timelineGranularity === 'flows' && (
                        <button
                          type="button"
                          onClick={onToggleExpandAllFlows}
                          aria-pressed={expandAllFlows}
                          data-testid="expand-flows-toggle"
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 sm:py-2 rounded-lg border text-left transition-colors ${
                            expandAllFlows
                              ? 'bg-[#F4F0E8] border-[#1C1917]/30 text-[#1C1917]'
                              : 'bg-[#FBF9F5] border-transparent hover:border-[#E6E0D6] text-[#1C1917]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <ChevronsUpDown
                              className="w-4 h-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              <span className="block text-xs font-semibold">
                                出来事の流れを一括展開
                              </span>
                              <span className="block text-[11px] text-[#78716C]">
                                各カード内の詳細ステップを表示
                              </span>
                            </span>
                          </span>
                          <span
                            className={`text-[11px] font-mono font-semibold shrink-0 ${
                              expandAllFlows
                                ? 'text-[#1C1917]'
                                : 'text-[#A8A29E]'
                            }`}
                          >
                            {expandAllFlows ? 'ON' : 'OFF'}
                          </span>
                        </button>
                      )}

                      {onOpenTrickyFocus && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsStudyMenuOpen(false);
                            onOpenTrickyFocus();
                          }}
                          data-testid="tricky-focus-toggle"
                          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 sm:py-2 rounded-lg border border-transparent bg-[#FBF9F5] hover:border-[#9A3412]/40 text-left transition-colors"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <GitCompareArrows
                              className="w-4 h-4 text-[#9A3412] shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              <span className="block text-xs font-semibold text-[#1C1917]">
                                混同対策ガイド
                              </span>
                              <span className="block text-[11px] text-[#78716C]">
                                似た条約・戦争・場所を比較整理
                              </span>
                            </span>
                          </span>
                          <ChevronRight
                            className="w-3.5 h-3.5 text-[#78716C] shrink-0"
                            aria-hidden="true"
                          />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Section 2: Grouping, Sorting & Filters */}
                  <div className="pt-3 border-t border-[#EFEAE0] space-y-3">
                    <span className="block text-[11px] font-semibold text-[#78716C]">
                      表示と絞り込み
                    </span>

                    {activeView === 'timeline' && timelineScope === 'all' && (
                      <div className="space-y-1">
                        <span className="block text-[11px] text-[#57534E]">
                          全年表のまとめ方
                        </span>
                        <div
                          role="group"
                          aria-label="全年表のまとめ方"
                          className="grid grid-cols-3 gap-1 p-0.5 bg-[#EFEAE0] rounded-lg"
                        >
                          {(
                            [
                              { id: 'era', label: '時代順' },
                              { id: 'unit', label: 'プリント順' },
                              { id: 'color', label: '色別' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onChangeGroupMode(opt.id)}
                              aria-pressed={groupMode === opt.id}
                              data-testid={`group-mode-${opt.id}`}
                              className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                                groupMode === opt.id
                                  ? 'bg-white text-[#1C1917] shadow-xs'
                                  : 'text-[#57534E] hover:text-[#1C1917]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label
                          htmlFor="category-filter-menu"
                          className="block text-[11px] text-[#57534E] mb-1"
                        >
                          分野
                        </label>
                        <select
                          id="category-filter-menu"
                          value={filters.category}
                          onChange={(e) =>
                            onChangeFilters({
                              ...filters,
                              category: e.target.value as
                                | EventCategory
                                | 'all',
                            })
                          }
                          className="w-full h-9 px-2.5 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-md text-[#1C1917] focus:outline-none focus:border-[#9A3412]"
                        >
                          <option value="all">すべて</option>
                          {availableCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {CATEGORY_LABELS[cat]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <span className="block text-[11px] text-[#57534E] mb-1">
                          年代順
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onChangeFilters({
                              ...filters,
                              sortOrder:
                                filters.sortOrder === 'asc' ? 'desc' : 'asc',
                            })
                          }
                          className="w-full h-9 px-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium bg-[#FBF9F5] border border-[#D6CEBE] hover:border-[#1C1917] rounded-md text-[#1C1917] whitespace-nowrap transition-colors"
                        >
                          <ArrowDownUp
                            className="w-3.5 h-3.5 text-[#57534E]"
                            aria-hidden="true"
                          />
                          {filters.sortOrder === 'asc'
                            ? '古い順'
                            : '新しい順'}
                        </button>
                      </div>
                    </div>

                    {hasAssignedColors && (
                      <div className="space-y-1.5">
                        <span className="block text-[11px] text-[#57534E]">
                          色で絞り込み
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onChangeFilters({ ...filters, color: 'all' })
                            }
                            aria-pressed={filters.color === 'all'}
                            className={`px-2 py-1 text-xs rounded border transition-colors ${
                              filters.color === 'all'
                                ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                                : 'bg-white text-[#57534E] border-[#E6E0D6]'
                            }`}
                          >
                            すべて
                          </button>
                          {COLOR_PALETTE.map((def) => {
                            const count = colorCounts.byColor[def.id] ?? 0;
                            const active = filters.color === def.id;
                            if (count === 0 && !active) return null;
                            const label =
                              colorLabels[def.id] || def.defaultLabel;
                            return (
                              <button
                                key={def.id}
                                type="button"
                                onClick={() =>
                                  onChangeFilters({
                                    ...filters,
                                    color: active ? 'all' : def.id,
                                  })
                                }
                                aria-pressed={active}
                                className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded border transition-colors ${
                                  active
                                    ? 'text-[#1C1917] border-[#1C1917] font-semibold'
                                    : 'bg-white text-[#44403C] border-[#E6E0D6]'
                                }`}
                                style={
                                  active
                                    ? { backgroundColor: def.surfaceHex }
                                    : undefined
                                }
                              >
                                <span
                                  className="w-2 h-2 rounded-[2px] shrink-0"
                                  style={{ backgroundColor: def.swatchHex }}
                                  aria-hidden="true"
                                />
                                <span>{label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFEAE0]">
                      <button
                        type="button"
                        onClick={() => {
                          setIsStudyMenuOpen(false);
                          onOpenColorEdit();
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] hover:bg-[#F4F0E8] rounded-md transition-colors whitespace-nowrap"
                      >
                        <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                        色分けを編集
                      </button>

                      {activeToolCount > 0 && (
                        <button
                          type="button"
                          onClick={handleResetAll}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#9A3412] hover:bg-[#FFF5F2] rounded-md transition-colors whitespace-nowrap"
                        >
                          <RotateCcw
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                          条件リセット
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Expandable Search Row (only when toggled) */}
        {isMobileSearchOpen && (
          <div className="md:hidden pt-2 mt-2 border-t border-[#EFEAE0]">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="timeline-search-mobile" className="sr-only">
                出来事・人物・語句を検索
              </label>
              <input
                ref={mobileSearchInputRef}
                id="timeline-search-mobile"
                type="text"
                value={filters.search}
                onChange={(e) =>
                  onChangeFilters({ ...filters, search: e.target.value })
                }
                placeholder="全プリントから出来事・語句を検索..."
                className="w-full h-10 pl-9 pr-9 text-base bg-white border border-[#D6CEBE] rounded-lg text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#9A3412]"
              />
              {filters.search && (
                <button
                  type="button"
                  aria-label="検索をクリア"
                  onClick={() => onChangeFilters({ ...filters, search: '' })}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-[#78716C]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Quiet Active-State Strip (ONLY visible when a mode or filter is ON) */}
        {hasActiveStatusStrip && (
          <div
            data-testid="active-status-strip"
            className="pt-2 mt-2 border-t border-[#EFEAE0] flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs"
          >
            {redSheetMode && (
              <span className="inline-flex items-center gap-1.5 text-[#9A3412] font-medium">
                <span>赤シートON</span>
                {revealedCount > 0 && (
                  <button
                    type="button"
                    onClick={onResetRevealedTerms}
                    data-testid="redsheet-hide-all"
                    className="underline underline-offset-2 text-[#57534E] hover:text-[#1C1917]"
                  >
                    すべて隠す({revealedCount})
                  </button>
                )}
                <button
                  type="button"
                  onClick={onToggleRedSheetMode}
                  aria-label="赤シートを解除"
                  className="p-0.5 hover:bg-[#FFF5F2] rounded"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {cramMode && (
              <span className="inline-flex items-center gap-1 text-[#9A3412] font-medium">
                <span>最重要のみ（{filteredCount}件）</span>
                <button
                  type="button"
                  onClick={onToggleCramMode}
                  aria-label="最重要のみを解除"
                  className="p-0.5 hover:bg-[#FFF5F2] rounded"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {activeTrickyTitle && (
              <span className="inline-flex items-center gap-1 text-[#9A3412] font-medium">
                <span>混同対策：{activeTrickyTitle}</span>
                {onClearTrickyFocus && (
                  <button
                    type="button"
                    onClick={onClearTrickyFocus}
                    aria-label="混同対策を解除"
                    className="p-0.5 hover:bg-[#FFF5F2] rounded"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            )}

            {isSearching && (
              <span className="inline-flex items-center gap-1 text-[#1C1917]">
                <span>
                  検索「{filters.search.trim()}」{filteredCount}件
                </span>
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, search: '' })}
                  aria-label="検索を解除"
                  className="p-0.5 text-[#78716C] hover:text-[#1C1917] rounded"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filters.category !== 'all' && (
              <span className="inline-flex items-center gap-1 text-[#44403C]">
                <span>分野：{CATEGORY_LABELS[filters.category]}</span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeFilters({ ...filters, category: 'all' })
                  }
                  aria-label="分野絞り込みを解除"
                  className="p-0.5 text-[#78716C] hover:text-[#1C1917] rounded"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {activeColorDef && (
              <span className="inline-flex items-center gap-1 text-[#44403C]">
                <span
                  className="w-2 h-2 rounded-[2px]"
                  style={{ backgroundColor: activeColorDef.swatchHex }}
                  aria-hidden="true"
                />
                <span>
                  {colorLabels[activeColorDef.id] ||
                    activeColorDef.defaultLabel}
                </span>
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, color: 'all' })}
                  aria-label="色絞り込みを解除"
                  className="p-0.5 text-[#78716C] hover:text-[#1C1917] rounded"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Print Index Modal / Bottom Sheet */}
      {isPrintIndexOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1917]/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="プリント一覧から選ぶ"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsPrintIndexOpen(false);
          }}
        >
          <div className="w-full sm:max-w-2xl max-h-[85dvh] bg-[#FBF9F5] border border-[#E6E0D6] rounded-t-2xl sm:rounded-xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E6E0D6] bg-white flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-serif font-bold text-[#1C1917]">
                  プリントを選んで年表で学ぶ
                </h2>
                <p className="text-xs text-[#78716C] mt-0.5">
                  全15プリント（20〜34）から1枚ずつ集中して確認できます
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPrintIndexOpen(false)}
                aria-label="プリント一覧を閉じる"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#57534E] hover:text-[#1C1917] rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto archival-scroll space-y-2 pb-safe">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {unitSummaries.map((item) => {
                  const meta = parseUnitMeta(item.unitLabel);
                  const isActive =
                    timelineScope === 'print' &&
                    selectedPrintUnit === item.unitLabel;
                  return (
                    <button
                      key={item.unitLabel}
                      type="button"
                      data-testid={`print-modal-item-${meta.number ?? meta.shortTitle}`}
                      onClick={() => handleChooseUnitFromModal(item.unitLabel)}
                      className={`text-left p-3.5 rounded-xl sm:rounded-lg border transition-colors flex items-start gap-3 ${
                        isActive
                          ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                          : 'bg-white text-[#1C1917] border-[#E6E0D6] hover:border-[#9A3412]'
                      }`}
                    >
                      {meta.number && (
                        <span
                          className={`font-mono tabular-nums text-base font-bold leading-tight shrink-0 pt-0.5 ${
                            isActive ? 'text-[#F59E0B]' : 'text-[#9A3412]'
                          }`}
                        >
                          {meta.number}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-serif font-semibold leading-snug">
                          {meta.title}
                        </div>
                        <div
                          className={`mt-1 text-[11px] font-mono tabular-nums ${
                            isActive ? 'text-[#D6CEBE]' : 'text-[#78716C]'
                          }`}
                        >
                          {item.dateRange} · {item.count}つの流れ
                        </div>
                      </div>
                      {isActive && (
                        <Check
                          className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-[#E6E0D6]">
                <button
                  type="button"
                  onClick={() => handleChooseUnitFromModal('all')}
                  className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl sm:rounded-lg border text-sm font-medium transition-colors flex items-center justify-between ${
                    timelineScope === 'all'
                      ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                      : 'bg-white text-[#44403C] border-[#D6CEBE] hover:border-[#1C1917]'
                  }`}
                >
                  <span>全年表（時代順1列）で全体を通覧する</span>
                  <span className="font-mono tabular-nums text-xs opacity-80">
                    全{totalCount}件
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
