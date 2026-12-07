import {
  CalendarRange,
  ClipboardCheck,
  Globe2,
  Layers,
  Users,
} from 'lucide-react';
import type { ViewMode } from '../types/timeline';

interface HeaderProps {
  activeView: ViewMode;
  onChangeView: (view: ViewMode) => void;
  onOpenImport: () => void;
}

const NAV_ITEMS: Array<{
  id: ViewMode;
  label: string;
  mobileLabel?: string;
  Icon: typeof CalendarRange;
}> = [
  { id: 'timeline', label: '年表', Icon: CalendarRange },
  { id: 'places', label: '地域別', Icon: Globe2 },
  { id: 'people', label: '人物', Icon: Users },
  { id: 'flashcards', label: '一問一答', Icon: Layers },
  { id: 'mastery', label: 'テスト対策', mobileLabel: 'テスト', Icon: ClipboardCheck },
];

export function Header({
  activeView,
  onChangeView,
  onOpenImport,
}: HeaderProps) {
  return (
    <>
      <header className="md:sticky md:top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E6E0D6]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-12 md:h-14 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => onChangeView('timeline')}
            className="text-lg md:text-xl font-serif font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9A3412]"
          >
            ChronoNote
          </button>

          {/* Zone 2 (Desktop): 5 clean single-line navigation tabs */}
          <nav
            aria-label="表示モード"
            className="hidden md:flex items-center gap-7"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeView(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  data-testid={`nav-tab-${item.id}`}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A3412] ${
                    isActive
                      ? 'text-[#1C1917]'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-[#9A3412]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Quiet secondary action for loading data */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={onOpenImport}
              className="min-h-[36px] sm:min-h-[34px] px-3 py-1.5 text-xs sm:text-sm font-medium text-[#1C1917] bg-white border border-[#D6CEBE] hover:border-[#1C1917] rounded-lg sm:rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A3412]"
            >
              データ読込
            </button>
          </div>
        </div>
      </header>

      {/* Mobile thumb-zone Bottom Navigation Bar (44px+ comfortable touch targets) */}
      <nav
        aria-label="モバイル表示モード"
        data-testid="mobile-bottom-nav"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-md border-t border-[#D6CEBE] grid grid-cols-5 pb-safe shadow-[0_-2px_10px_rgba(28,25,23,0.06)]"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          const NavIcon = item.Icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              data-testid={`mobile-nav-${item.id}`}
              className={`relative min-h-[54px] flex flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                isActive ? 'text-[#9A3412] font-semibold' : 'text-[#57534E]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-3 top-0 h-0.5 bg-[#9A3412]"
                />
              )}
              <NavIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.mobileLabel ?? item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
