import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  GitCompareArrows,
  MapPin,
  X,
} from 'lucide-react';
import {
  EXAM_TRICKY_TOPICS,
  type ExamTrickyTopic,
} from '../data/examTrickyTopics';
import { RedSheetText } from './RedSheetText';

interface ExamTrickyFocusPanelProps {
  isOpen: boolean;
  onClose: () => void;
  activeTopicId: string | null;
  redSheetMode: boolean;
  revealedTermKeys: ReadonlySet<string>;
  onToggleRevealTerm: (termKey: string) => void;
  onFocusTopicOnTimeline: (topic: ExamTrickyTopic) => void;
  onJumpToFlashcardsUnit?: (unit: string) => void;
}

export function ExamTrickyFocusPanel({
  isOpen,
  onClose,
  activeTopicId,
  redSheetMode,
  revealedTermKeys,
  onToggleRevealTerm,
  onFocusTopicOnTimeline,
  onJumpToFlashcardsUnit,
}: ExamTrickyFocusPanelProps) {
  const [tab, setTab] = useState<'events' | 'places'>('events');

  if (!isOpen) return null;

  const eventTopics = EXAM_TRICKY_TOPICS.filter((t) => t.category === 'events');
  const placeTopics = EXAM_TRICKY_TOPICS.filter((t) => t.category === 'places');
  const visibleTopics = tab === 'events' ? eventTopics : placeTopics;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="定期テスト頻出のややこしい出来事・場所"
      data-testid="exam-tricky-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-3xl max-h-[90dvh] flex flex-col bg-[#FBF9F5] border border-[#D6CEBE] rounded-t-2xl sm:rounded-xl shadow-2xl overflow-hidden">
        {/* Drag handle on mobile */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[#F4F0E8]">
          <div className="w-10 h-1 bg-[#D6CEBE] rounded-full" />
        </div>

        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#F4F0E8] border-b border-[#E6E0D6] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-serif font-bold text-[#1C1917]">
              テスト頻出・ややこしい出来事と場所
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              取り違えやすい条約・会議・地域を比較し、年表を該当テーマだけに絞り込んで集中確認できます
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center -mr-2 -mt-1 text-[#57534E] hover:text-[#1C1917] hover:bg-black/5 rounded-lg shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="px-4 sm:px-6 py-2.5 bg-white border-b border-[#E6E0D6] grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTab('events')}
            aria-pressed={tab === 'events'}
            data-testid="tricky-tab-events"
            className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 border transition-colors ${
              tab === 'events'
                ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                : 'bg-[#FBF9F5] text-[#44403C] border-[#D6CEBE] hover:border-[#1C1917]'
            }`}
          >
            <GitCompareArrows className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>ややこしい出来事（{eventTopics.length}）</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('places')}
            aria-pressed={tab === 'places'}
            data-testid="tricky-tab-places"
            className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 border transition-colors ${
              tab === 'places'
                ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                : 'bg-[#FBF9F5] text-[#44403C] border-[#D6CEBE] hover:border-[#1C1917]'
            }`}
          >
            <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>狙われる重要場所（{placeTopics.length}）</span>
          </button>
        </div>

        {/* Scrollable Comparison Cards */}
        <div className="flex-1 overflow-y-auto archival-scroll p-4 sm:p-6 space-y-4 pb-safe">
          {visibleTopics.map((topic) => {
            const isActive = activeTopicId === topic.id;
            return (
              <section
                key={topic.id}
                data-testid={`tricky-card-${topic.id}`}
                className={`bg-white border rounded-lg overflow-hidden transition-colors ${
                  isActive
                    ? 'border-[#9A3412] ring-1 ring-[#9A3412]/50'
                    : 'border-[#E6E0D6]'
                }`}
              >
                <div className="px-4 py-3 bg-[#F4F0E8]/60 border-b border-[#E6E0D6]">
                  <h3 className="text-[15px] sm:text-base font-serif font-bold text-[#1C1917]">
                    {topic.title}
                  </h3>
                  <p className="text-xs text-[#57534E] mt-0.5">
                    {topic.subtitle}
                  </p>
                  <div className="mt-2 flex items-start gap-1.5 text-xs text-[#9A3412] bg-[#FFF5F2] border border-[#E5C2B8]/70 px-2.5 py-1.5 rounded-sm">
                    <AlertTriangle
                      className="w-3.5 h-3.5 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold">ひっかけ注意：</strong>
                      {topic.examTrap}
                    </span>
                  </div>
                </div>

                {/* Comparison Rows */}
                <div className="divide-y divide-[#E6E0D6]">
                  {topic.items.map((item, idx) => (
                    <div key={idx} className="px-4 py-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-serif font-semibold text-[#1C1917]">
                          <RedSheetText
                            text={item.label}
                            keyTerms={topic.keyTerms}
                            enabled={redSheetMode}
                            scopeKey={`tricky-${topic.id}-lbl-${idx}`}
                            revealedKeys={revealedTermKeys}
                            onToggleTerm={onToggleRevealTerm}
                          />
                        </span>
                        <span className="text-xs font-mono tabular-nums text-[#78716C]">
                          {item.date}
                        </span>
                      </div>
                      <div className="mt-1 text-xs sm:text-[13px] font-semibold text-[#9A3412]">
                        <RedSheetText
                          text={item.point}
                          keyTerms={topic.keyTerms}
                          enabled={redSheetMode}
                          scopeKey={`tricky-${topic.id}-pt-${idx}`}
                          revealedKeys={revealedTermKeys}
                          onToggleTerm={onToggleRevealTerm}
                        />
                      </div>
                      <p className="mt-1 text-xs sm:text-[13px] text-[#44403C] leading-relaxed">
                        <RedSheetText
                          text={item.detail}
                          keyTerms={topic.keyTerms}
                          enabled={redSheetMode}
                          scopeKey={`tricky-${topic.id}-dt-${idx}`}
                          revealedKeys={revealedTermKeys}
                          onToggleTerm={onToggleRevealTerm}
                        />
                      </p>
                    </div>
                  ))}
                </div>

                {/* Action Footer */}
                <div className="px-4 py-2.5 bg-[#FBF9F5] border-t border-[#E6E0D6] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onFocusTopicOnTimeline(topic);
                      onClose();
                    }}
                    data-testid={`tricky-focus-btn-${topic.id}`}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 text-xs sm:text-sm font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] rounded-lg sm:rounded-md transition-colors whitespace-nowrap"
                  >
                    <span>
                      年表で関連{topic.eventIds.length}件だけ集中表示
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  {topic.flashcardUnit && onJumpToFlashcardsUnit && (
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToFlashcardsUnit(topic.flashcardUnit!);
                        onClose();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#1C1917] bg-white border border-[#D6CEBE] hover:border-[#9A3412] hover:text-[#9A3412] rounded-lg sm:rounded-md transition-colors whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>一問一答で定着</span>
                    </button>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
