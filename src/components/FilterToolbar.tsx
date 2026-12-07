import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownUp,
  ChevronsDownUp,
  ChevronsUpDown,
  Columns3,
  Eye,
  EyeOff,
  FileText,
  GitCompareArrows,
  LayoutGrid,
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
  type TimelineGroupMode,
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
  desktopTimelineLayout?: 'board' | 'single';
  onChangeDesktopTimelineLayout?: (layout: 'board' | 'single') => void;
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
  desktopTimelineLayout = 'single',
  onChangeDesktopTimelineLayout,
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
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [isPrintIndexOpen, setIsPrintIndexOpen] = useState(false);
  const activeTabRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (activeTabRef.current) {
      activeTabRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'nearest',
        block: 'nearest',
      });
    }
  }, [filters.unit]);

  useEffect(() => {
    if (!isPrintIndexOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPrintIndexOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPrintIndexOpen]);

  const hasUnits = unitSummaries.length > 0;
  const isSearching = filters.search.trim() !== '';
  const isBoardActiveOnDesktop =
    activeView === 'timeline' &&
    desktopTimelineLayout === 'board' &&
    unitSummaries.length >= 2 &&
    !isSearching &&
    !activeTrickyTitle;
  const advancedFilterCount =
    (isSearching ? 1 : 0) +
    (filters.category !== 'all' ? 1 : 0) +
    (filters.color !== 'all' ? 1 : 0);

  const hasAssignedColors = colorCounts.assignedTotal > 0;
  const showActiveBanner =
    Boolean(activeTrickyTitle) ||
    isSearching ||
    (redSheetMode && revealedCount > 0);

  const handleSelectUnit = (unit: string) => {
    if (activeTrickyTitle && onClearTrickyFocus) {
      onClearTrickyFocus();
    }
    onChangeFilters({
      ...filters,
      unit,
      search: '',
    });
    setIsPrintIndexOpen(false);
  };

  return (
    <section
      aria-label="プリント選択と学習モード"
      className="bg-[#F4F0E8]/65 border-b border-[#E6E0D6]"
    >
      <div
        className={`${
          isBoardActiveOnDesktop ? 'max-w-[1440px]' : 'max-w-[1280px]'
        } mx-auto px-3.5 sm:px-6 lg:px-8 py-2.5 sm:py-3 space-y-2.5`}
      >
        {/* Row 1: Print-by-Print Switcher Bar (hidden on lg when Desktop Multi-Print Board manages its own presets) */}
        {hasUnits ? (
          <div
            className={`${
              isBoardActiveOnDesktop ? 'flex lg:hidden' : 'flex'
            } items-center gap-1.5`}
          >
            <button
              type="button"
              onClick={() => setIsPrintIndexOpen(true)}
              data-testid="print-index-trigger"
              aria-label="プリント一覧を開く"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[34px] px-2.5 sm:px-3 text-xs font-medium bg-white text-[#1C1917] border border-[#D6CEBE] hover:border-[#1C1917] rounded-lg sm:rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <LayoutGrid
                className="w-3.5 h-3.5 text-[#9A3412] shrink-0"
                aria-hidden="true"
              />
              <span>プリント一覧</span>
            </button>

            <nav
              aria-label="プリント別タブ"
              data-testid="print-tab-strip"
              className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5"
            >
              {unitSummaries.map((item) => {
                const meta = parseUnitMeta(item.unitLabel);
                const isActive =
                  !activeTrickyTitle &&
                  !isSearching &&
                  filters.unit === item.unitLabel;
                return (
                  <button
                    key={item.unitLabel}
                    ref={isActive ? activeTabRef : null}
                    type="button"
                    onClick={() => handleSelectUnit(item.unitLabel)}
                    aria-pressed={isActive}
                    data-testid={`print-tab-${meta.number ?? meta.shortTitle}`}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[34px] px-3 sm:px-2.5 text-xs rounded-lg sm:rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#1C1917] text-[#FBF9F5] font-semibold'
                        : 'text-[#57534E] hover:text-[#1C1917] hover:bg-white/80'
                    }`}
                  >
                    {meta.number && (
                      <span
                        className={`font-mono tabular-nums text-[11px] ${
                          isActive ? 'text-[#F59E0B]' : 'text-[#9A3412]'
                        }`}
                      >
                        {meta.number}
                      </span>
                    )}
                    <span>{meta.shortTitle}</span>
                  </button>
                );
              })}

              <button
                type="button"
                ref={
                  !activeTrickyTitle && !isSearching && filters.unit === 'all'
                    ? activeTabRef
                    : null
                }
                onClick={() => handleSelectUnit('all')}
                aria-pressed={
                  !activeTrickyTitle && !isSearching && filters.unit === 'all'
                }
                data-testid="print-tab-all"
                className={`inline-flex items-center gap-1 min-h-[40px] sm:min-h-[34px] px-3 sm:px-2.5 text-xs rounded-lg sm:rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  !activeTrickyTitle && !isSearching && filters.unit === 'all'
                    ? 'bg-[#1C1917] text-[#FBF9F5] font-semibold'
                    : 'text-[#57534E] hover:text-[#1C1917] hover:bg-white/80'
                }`}
              >
                <span>全範囲</span>
                <span className="font-mono tabular-nums text-[11px] opacity-75">
                  {totalCount}
                </span>
              </button>
            </nav>
          </div>
        ) : (
          <div className="flex items-baseline justify-between gap-2">
            <h1 className="text-base sm:text-lg font-serif font-semibold text-[#1C1917] truncate">
              {datasetTitle}
            </h1>
            <span className="text-xs font-mono tabular-nums text-[#78716C] shrink-0">
              {filteredCount}件
            </span>
          </div>
        )}

        {/* Row 2: Calm Study Controls (+ Desktop Multi-Print Board Switch) */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {activeView === 'timeline' &&
              unitSummaries.length >= 2 &&
              onChangeDesktopTimelineLayout && (
                <div
                  role="group"
                  aria-label="PC表示レイアウト"
                  className="hidden lg:inline-flex items-center p-0.5 bg-[#E6E0D6]/85 rounded-md mr-1.5 shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => onChangeDesktopTimelineLayout('board')}
                    aria-pressed={desktopTimelineLayout === 'board'}
                    data-testid="desktop-layout-board"
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      desktopTimelineLayout === 'board'
                        ? 'bg-[#1C1917] text-[#FBF9F5] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    <Columns3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>複数プリント並列</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDesktopTimelineLayout('single')}
                    aria-pressed={desktopTimelineLayout === 'single'}
                    data-testid="desktop-layout-single"
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      desktopTimelineLayout === 'single'
                        ? 'bg-white text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>1プリント集中</span>
                  </button>
                </div>
              )}

            <button
              type="button"
              onClick={onToggleRedSheetMode}
              aria-pressed={redSheetMode}
              data-testid="redsheet-mode-toggle"
              className={`inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[32px] px-3 sm:px-2.5 text-xs font-medium rounded-lg sm:rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                redSheetMode
                  ? 'bg-[#9A3412] text-[#FBF9F5] border-[#9A3412]'
                  : 'bg-white text-[#44403C] border-[#D6CEBE] hover:border-[#1C1917]'
              }`}
            >
              {redSheetMode ? (
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>赤シート</span>
            </button>

            {activeView === 'timeline' && (
              <button
                type="button"
                onClick={onToggleExpandAllFlows}
                aria-pressed={expandAllFlows}
                data-testid="expand-flows-toggle"
                className={`inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[32px] px-3 sm:px-2.5 text-xs font-medium rounded-lg sm:rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                  expandAllFlows
                    ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                    : 'bg-white text-[#44403C] border-[#D6CEBE] hover:border-[#1C1917]'
                }`}
              >
                {expandAllFlows ? (
                  <ChevronsDownUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronsUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{expandAllFlows ? '流れを閉じる' : '流れを展開'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleCramMode}
              aria-pressed={cramMode}
              data-testid="cram-mode-toggle"
              className={`inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[32px] px-3 sm:px-2.5 text-xs font-medium rounded-lg sm:rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                cramMode
                  ? 'bg-[#9A3412] text-[#FBF9F5] border-[#9A3412]'
                  : 'bg-white text-[#44403C] border-[#D6CEBE] hover:border-[#1C1917]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>最重要のみ</span>
            </button>

            {onOpenTrickyFocus && (
              <button
                type="button"
                onClick={onOpenTrickyFocus}
                data-testid="tricky-focus-toggle"
                className={`inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[32px] px-3 sm:px-2.5 text-xs font-medium rounded-lg sm:rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                  activeTrickyTitle
                    ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                    : 'bg-white text-[#9A3412] border-[#9A3412]/35 hover:bg-[#FFF5F2]'
                }`}
              >
                <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
                <span>混同対策</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowAdvancedFilters((prev) => !prev)}
            aria-expanded={showAdvancedFilters}
            data-testid="search-filter-toggle"
            className={`inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[32px] px-3 sm:px-2.5 text-xs font-medium rounded-lg sm:rounded-md border whitespace-nowrap shrink-0 transition-colors ${
              showAdvancedFilters || advancedFilterCount > 0
                ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                : 'bg-white text-[#57534E] border-[#D6CEBE] hover:text-[#1C1917] hover:border-[#1C1917]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">検索・絞込</span>
            <span className="sm:hidden">検索</span>
            {advancedFilterCount > 0 && (
              <span className="font-mono tabular-nums text-[11px]">
                ({advancedFilterCount})
              </span>
            )}
          </button>
        </div>

        {/* Active Contextual Banner (only shown when searching, tricky focus, or red-sheet has revealed items) */}
        {showActiveBanner && (
          <div
            data-testid="study-mode-strip"
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-white border border-[#E6E0D6] rounded-lg sm:rounded-md text-xs text-[#44403C]"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              {activeTrickyTitle && (
                <span className="inline-flex items-center gap-1 font-semibold text-[#9A3412]">
                  <GitCompareArrows
                    className="w-3.5 h-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  混同フォーカス：{activeTrickyTitle}（{filteredCount}件）
                </span>
              )}
              {isSearching && (
                <span className="text-[#1C1917]">
                  全プリントから「{filters.search.trim()}」を検索中（
                  {filteredCount}件）
                </span>
              )}
              {redSheetMode && revealedCount > 0 && (
                <span className="text-[#57534E]">
                  赤シート：{revealedCount}語を表示中
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {redSheetMode && revealedCount > 0 && (
                <button
                  type="button"
                  onClick={onResetRevealedTerms}
                  data-testid="redsheet-hide-all"
                  className="inline-flex items-center gap-1 min-h-[32px] sm:min-h-0 px-2.5 py-1 text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-[#F4F0E8] hover:bg-[#E6E0D6] rounded transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  すべて隠す
                </button>
              )}
              {activeTrickyTitle && onClearTrickyFocus && (
                <button
                  type="button"
                  onClick={onClearTrickyFocus}
                  className="inline-flex items-center gap-1 min-h-[32px] sm:min-h-0 px-2.5 py-1 text-xs font-medium text-[#9A3412] bg-[#FFF5F2] hover:bg-[#FEE2E2] rounded transition-colors whitespace-nowrap"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                  解除
                </button>
              )}
              {isSearching && (
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, search: '' })}
                  className="inline-flex items-center gap-1 min-h-[32px] sm:min-h-0 px-2.5 py-1 text-xs font-medium text-[#9A3412] hover:bg-[#FFF5F2] rounded transition-colors whitespace-nowrap"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                  検索クリア
                </button>
              )}
            </div>
          </div>
        )}

        {/* Collapsible Secondary Controls (Search, Category, Sort, Group, Colors) */}
        {showAdvancedFilters && (
          <div
            data-testid="advanced-filters-panel"
            className="pt-2.5 border-t border-[#E6E0D6] space-y-2.5"
          >
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="timeline-search" className="sr-only">
                  全プリントから出来事・人物・場所・語句を検索
                </label>
                <input
                  id="timeline-search"
                  type="text"
                  value={filters.search}
                  onChange={(e) =>
                    onChangeFilters({ ...filters, search: e.target.value })
                  }
                  placeholder="全プリントから出来事・人物・語句を検索..."
                  className="w-full h-11 sm:h-9 pl-9 sm:pl-8 pr-9 text-base sm:text-sm bg-white border border-[#D6CEBE] rounded-xl sm:rounded-md text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:border-[#9A3412]"
                />
                {filters.search && (
                  <button
                    type="button"
                    aria-label="検索語をクリア"
                    onClick={() => onChangeFilters({ ...filters, search: '' })}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1 text-[#78716C] hover:text-[#1C1917]"
                  >
                    <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  id="category-filter"
                  aria-label="分野で絞り込み"
                  value={filters.category}
                  onChange={(e) =>
                    onChangeFilters({
                      ...filters,
                      category: e.target.value as EventCategory | 'all',
                    })
                  }
                  className="h-10 sm:h-9 px-3 text-xs sm:text-sm bg-white border border-[#D6CEBE] rounded-lg sm:rounded-md text-[#1C1917] focus:outline-none focus:border-[#9A3412]"
                >
                  <option value="all">分野: すべて</option>
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() =>
                    onChangeFilters({
                      ...filters,
                      sortOrder: filters.sortOrder === 'asc' ? 'desc' : 'asc',
                    })
                  }
                  className="inline-flex items-center gap-1.5 h-10 sm:h-9 px-3 text-xs font-medium bg-white border border-[#D6CEBE] hover:border-[#1C1917] rounded-lg sm:rounded-md text-[#1C1917] whitespace-nowrap transition-colors"
                >
                  <ArrowDownUp
                    className="w-3.5 h-3.5 text-[#57534E]"
                    aria-hidden="true"
                  />
                  {filters.sortOrder === 'asc' ? '古い順' : '新しい順'}
                </button>

                {activeView === 'timeline' && filters.unit === 'all' && (
                  <div
                    role="group"
                    aria-label="全範囲の並び分け"
                    className="inline-flex items-center p-0.5 bg-[#E6E0D6]/75 rounded-lg sm:rounded-md"
                  >
                    {(
                      [
                        { id: 'unit', label: 'プリント順' },
                        { id: 'era', label: '時代順' },
                        { id: 'color', label: '色別' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeGroupMode(opt.id)}
                        aria-pressed={groupMode === opt.id}
                        className={`px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                          groupMode === opt.id
                            ? 'bg-white text-[#1C1917] shadow-xs'
                            : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={onOpenColorEdit}
                  className="inline-flex items-center gap-1.5 h-10 sm:h-9 px-3 text-xs font-medium rounded-lg sm:rounded-md border bg-white text-[#57534E] border-[#D6CEBE] hover:text-[#1C1917] hover:border-[#1C1917] whitespace-nowrap transition-colors"
                >
                  <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                  色分け編集
                </button>

                {(advancedFilterCount > 0 || cramMode || activeTrickyTitle) && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="inline-flex items-center gap-1 h-10 sm:h-9 px-2.5 text-xs font-medium text-[#9A3412] hover:bg-[#9A3412]/10 rounded-lg sm:rounded-md whitespace-nowrap transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    条件リセット
                  </button>
                )}
              </div>
            </div>

            {hasAssignedColors && (
              <div
                role="group"
                aria-label="色による絞り込み"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
              >
                <span className="text-xs text-[#78716C] mr-0.5 shrink-0">
                  色:
                </span>
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, color: 'all' })}
                  aria-pressed={filters.color === 'all'}
                  className={`inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-0 px-2.5 py-1 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                    filters.color === 'all'
                      ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                      : 'bg-white text-[#57534E] border-[#E6E0D6]'
                  }`}
                >
                  <span>すべて</span>
                  <span className="font-mono tabular-nums opacity-75">
                    {colorCounts.total}
                  </span>
                </button>
                {COLOR_PALETTE.map((def) => {
                  const count = colorCounts.byColor[def.id] ?? 0;
                  const active = filters.color === def.id;
                  if (count === 0 && !active) return null;
                  const label = colorLabels[def.id] || def.defaultLabel;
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
                      className={`inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-0 px-2.5 py-1 text-xs rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'text-[#1C1917] border-[#1C1917] font-semibold'
                          : 'bg-white text-[#44403C] border-[#E6E0D6]'
                      }`}
                      style={
                        active ? { backgroundColor: def.surfaceHex } : undefined
                      }
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                        style={{ backgroundColor: def.swatchHex }}
                        aria-hidden="true"
                      />
                      <span>{label}</span>
                      <span className="font-mono tabular-nums text-[11px] text-[#78716C]">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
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
                  1プリントにつき2〜7つの流れに絞って確認できます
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
                    !activeTrickyTitle && filters.unit === item.unitLabel;
                  return (
                    <button
                      key={item.unitLabel}
                      type="button"
                      onClick={() => handleSelectUnit(item.unitLabel)}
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
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-[#E6E0D6]">
                <button
                  type="button"
                  onClick={() => handleSelectUnit('all')}
                  className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl sm:rounded-lg border text-sm font-medium transition-colors flex items-center justify-between ${
                    !activeTrickyTitle && filters.unit === 'all'
                      ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                      : 'bg-white text-[#44403C] border-[#D6CEBE] hover:border-[#1C1917]'
                  }`}
                >
                  <span>全範囲を通史で一覧表示する</span>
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
