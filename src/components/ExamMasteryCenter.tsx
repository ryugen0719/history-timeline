import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarRange,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  RotateCcw,
  Target,
  XCircle,
} from 'lucide-react';
import { getPrintStoryForUnit } from '../data/printStories';
import type { HistoricalEvent } from '../types/timeline';
import {
  computeOverallMasterySnapshot,
  loadFlashcardStateFromStorage,
  type QuizSessionRecord,
} from '../utils/flashcardTimelineMatch';
import {
  generateMasteryQuiz,
  type MasteryQuizQuestion,
  type QuizModeId,
  type QuizScopeId,
} from '../utils/masteryQuizEngine';

interface ExamMasteryCenterProps {
  availableUnits: string[];
  timelineEvents: HistoricalEvent[];
  reviewedUnits: ReadonlySet<string>;
  quizHistory: QuizSessionRecord[];
  onToggleUnitReviewed: (unitLabel: string) => void;
  onRecordQuizSession: (record: QuizSessionRecord) => void;
  onJumpToTimelinePrint: (unitLabel: string) => void;
  onJumpToTimelineEvent: (eventId: string, returnView: 'mastery') => void;
  onJumpToFlashcardsUnit: (unitLabel: string) => void;
}

type MasterySubTab = 'dashboard' | 'quiz';

const SCOPE_OPTIONS: Array<{ id: QuizScopeId; label: string }> = [
  { id: 'all', label: '全15プリント (20〜34)' },
  { id: 'part1', label: '前半 20〜25' },
  { id: 'part2', label: '中盤 26〜31' },
  { id: 'part3', label: '後半 32〜34' },
  { id: 'weak', label: '苦手優先' },
];

const MODE_OPTIONS: Array<{ id: QuizModeId; label: string; desc: string }> = [
  { id: 'mixed', label: 'バランス出題', desc: '並べ替え・因果・同時代を総合演習' },
  { id: 'chronology', label: '年代並べ替え', desc: '4つの出来事を古い順に並べる' },
  { id: 'causality', label: '因果つながり', desc: '背景・原因と結果・影響を見極める' },
  {
    id: 'contemporaneous',
    label: '同時代比較',
    desc: '同じ時期に他地域で起きた出来事を問う',
  },
];

export function ExamMasteryCenter({
  availableUnits,
  timelineEvents,
  reviewedUnits,
  quizHistory,
  onToggleUnitReviewed,
  onRecordQuizSession,
  onJumpToTimelinePrint,
  onJumpToTimelineEvent,
  onJumpToFlashcardsUnit,
}: ExamMasteryCenterProps) {
  const [subTab, setSubTab] = useState<MasterySubTab>('dashboard');

  // Quiz setup state
  const [quizScope, setQuizScope] = useState<QuizScopeId>('all');
  const [quizMode, setQuizMode] = useState<QuizModeId>('mixed');
  const [quizCount, setQuizCount] = useState<5 | 10>(5);

  // Active quiz session state
  const [activeQuestions, setActiveQuestions] = useState<MasteryQuizQuestion[]>(
    []
  );
  const [qIndex, setQIndex] = useState(0);
  const [chronoSelection, setChronoSelection] = useState<string[]>([]);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [gradedResult, setGradedResult] = useState<'correct' | 'wrong' | null>(
    null
  );
  const [sessionAnswers, setSessionAnswers] = useState<
    Array<{
      question: MasteryQuizQuestion;
      isCorrect: boolean;
      primaryEventId: string;
    }>
  >([]);
  const [isQuizComplete, setIsQuizComplete] = useState(false);

  // Read live flashcard progress from localStorage each time dashboard renders
  const snapshot = useMemo(() => {
    const { cards, srsMap } = loadFlashcardStateFromStorage();
    return computeOverallMasterySnapshot({
      availableUnits,
      timelineEvents,
      reviewedUnits,
      cards,
      srsMap,
    });
  }, [availableUnits, timelineEvents, reviewedUnits]);

  const weakUnitNumbers = useMemo(() => {
    return snapshot.units
      .filter((u) => u.flashcardWeak > 0 || u.combinedMasteryPercent < 40)
      .slice(0, 5)
      .map((u) => u.unitNumber)
      .filter(Boolean);
  }, [snapshot.units]);

  const recentQuizAvg = useMemo(() => {
    if (quizHistory.length === 0) return null;
    const recent = quizHistory.slice(0, 5);
    const totalCorrect = recent.reduce((acc, r) => acc + r.correct, 0);
    const totalQ = recent.reduce((acc, r) => acc + r.total, 0);
    return totalQ > 0 ? Math.round((totalCorrect / totalQ) * 100) : null;
  }, [quizHistory]);

  const startQuiz = (
    overrideScope?: QuizScopeId,
    overrideMode?: QuizModeId,
    overrideCount?: 5 | 10
  ) => {
    const nextScope = overrideScope ?? quizScope;
    const nextMode = overrideMode ?? quizMode;
    const nextCount = overrideCount ?? quizCount;
    setQuizScope(nextScope);
    setQuizMode(nextMode);
    setQuizCount(nextCount);

    const generated = generateMasteryQuiz({
      allEvents: timelineEvents,
      scope: nextScope,
      mode: nextMode,
      count: nextCount,
      weakUnitNumbers,
    });
    setActiveQuestions(generated);
    setQIndex(0);
    setChronoSelection([]);
    setSelectedChoiceId(null);
    setGradedResult(null);
    setSessionAnswers([]);
    setIsQuizComplete(false);
    setSubTab('quiz');
  };

  const currentQuestion = activeQuestions[qIndex] ?? null;

  const handleToggleChronoItem = (eventId: string) => {
    if (gradedResult) return;
    setChronoSelection((prev) =>
      prev.includes(eventId)
        ? prev.filter((id) => id !== eventId)
        : [...prev, eventId]
    );
  };

  const handleGradeChronology = () => {
    if (!currentQuestion || currentQuestion.kind !== 'chronology') return;
    if (chronoSelection.length !== currentQuestion.correctOrderIds.length) {
      return;
    }
    const isCorrect = currentQuestion.correctOrderIds.every(
      (id, idx) => chronoSelection[idx] === id
    );
    setGradedResult(isCorrect ? 'correct' : 'wrong');
    setSessionAnswers((prev) => [
      ...prev,
      {
        question: currentQuestion,
        isCorrect,
        primaryEventId: currentQuestion.correctOrderIds[0],
      },
    ]);
  };

  const handleSelectChoice = (choiceId: string) => {
    if (!currentQuestion || currentQuestion.kind === 'chronology') return;
    if (gradedResult) return;
    const isCorrect = choiceId === currentQuestion.correctChoiceId;
    setSelectedChoiceId(choiceId);
    setGradedResult(isCorrect ? 'correct' : 'wrong');
    setSessionAnswers((prev) => [
      ...prev,
      {
        question: currentQuestion,
        isCorrect,
        primaryEventId: currentQuestion.targetEventId,
      },
    ]);
  };

  const handleNextQuestion = () => {
    if (qIndex + 1 >= activeQuestions.length) {
      const correctCount = sessionAnswers.filter((a) => a.isCorrect).length;
      const wrongEventIds = sessionAnswers
        .filter((a) => !a.isCorrect)
        .map((a) => a.primaryEventId);
      onRecordQuizSession({
        id: `quiz-${Date.now()}`,
        timestamp: Date.now(),
        scope: quizScope,
        mode: quizMode,
        correct: correctCount,
        total: activeQuestions.length,
        wrongEventIds,
      });
      setIsQuizComplete(true);
      return;
    }
    setQIndex((prev) => prev + 1);
    setChronoSelection([]);
    setSelectedChoiceId(null);
    setGradedResult(null);
  };

  const handleResetQuizToSetup = () => {
    setActiveQuestions([]);
    setQIndex(0);
    setChronoSelection([]);
    setSelectedChoiceId(null);
    setGradedResult(null);
    setSessionAnswers([]);
    setIsQuizComplete(false);
  };

  const correctSoFar = sessionAnswers.filter((a) => a.isCorrect).length;

  return (
    <div
      className="space-y-6 max-w-[1120px] mx-auto"
      data-testid="exam-mastery-center"
    >
      {/* Top Sub-Navigation Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E6E0D6]">
        <div>
          <p className="text-xs font-mono text-[#78716C]">
            第三回定期考査 · 全{snapshot.units.length}プリント（20〜34）
          </p>
          <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#1C1917] tracking-tight mt-0.5">
            テスト対策マスターセンター
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="テスト対策モード"
          className="inline-flex items-center p-1 bg-[#EFEAE0] rounded-lg border border-[#E6E0D6]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'dashboard'}
            data-testid="mastery-tab-dashboard"
            onClick={() => setSubTab('dashboard')}
            className={`inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              subTab === 'dashboard'
                ? 'bg-[#1C1917] text-[#FBF9F5]'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>総合マスター進捗</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'quiz'}
            data-testid="mastery-tab-quiz"
            onClick={() => setSubTab('quiz')}
            className={`inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              subTab === 'quiz'
                ? 'bg-[#1C1917] text-[#FBF9F5]'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Target className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>年代・因果ミニテスト</span>
          </button>
        </div>
      </div>

      {/* ================= TAB 1: OVERALL MASTERY DASHBOARD ================= */}
      {subTab === 'dashboard' && (
        <div className="space-y-6" data-testid="mastery-dashboard-view">
          {/* Calm 2-Column Focal Overview */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left: Overall Mastery Gauge */}
            <div className="lg:col-span-7 bg-white border border-[#E6E0D6] rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs text-[#78716C]">
                    テスト範囲 総合マスター度
                  </div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span
                      data-testid="overall-mastery-percent"
                      className="text-3xl sm:text-4xl font-mono tabular-nums font-bold text-[#1C1917]"
                    >
                      {snapshot.overallMasteryPercent}%
                    </span>
                    <span className="text-xs text-[#78716C]">
                      （年表理解 25% ＋ 一問一答定着 75%）
                    </span>
                  </div>
                </div>
                {recentQuizAvg !== null && (
                  <div className="text-right shrink-0">
                    <div className="text-[11px] text-[#78716C]">
                      直近ミニテスト正答率
                    </div>
                    <div className="font-mono tabular-nums text-lg font-bold text-[#1D4ED8]">
                      {recentQuizAvg}%
                    </div>
                  </div>
                )}
              </div>

              <div className="w-full h-2.5 bg-[#F0EAE0] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#9A3412] transition-all duration-300"
                  style={{ width: `${snapshot.overallMasteryPercent}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#57534E] pt-1 border-t border-[#F0EAE0]">
                <span>
                  年表チェック{' '}
                  <strong className="font-mono tabular-nums text-[#1C1917]">
                    {snapshot.reviewedUnitCount}/{snapshot.units.length}
                  </strong>{' '}
                  プリント
                </span>
                <span aria-hidden="true" className="text-[#D6CEBE]">
                  ·
                </span>
                <span>
                  一問一答 定着{' '}
                  <strong className="font-mono tabular-nums text-[#15803D]">
                    {snapshot.totalMasteredFlashcards}/{snapshot.totalFlashcards}
                  </strong>{' '}
                  問
                </span>
                <span aria-hidden="true" className="text-[#D6CEBE]">
                  ·
                </span>
                <span>
                  苦手・要復習{' '}
                  <strong className="font-mono tabular-nums text-[#9A3412]">
                    {snapshot.totalWeakFlashcards}
                  </strong>{' '}
                  問
                </span>
              </div>
            </div>

            {/* Right: Next Recommended Study Action */}
            <div className="lg:col-span-5 bg-[#F4F0E8]/75 border border-[#E6E0D6] rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A3412]">
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>次におすすめの一手</span>
                </div>
                {snapshot.recommendedUnit ? (
                  <>
                    <h2 className="text-base sm:text-lg font-serif font-bold text-[#1C1917] leading-snug">
                      プリント {snapshot.recommendedUnit.unitNumber}：
                      {snapshot.recommendedUnit.fullTitle}
                    </h2>
                    <p className="text-xs text-[#57534E] leading-relaxed">
                      {snapshot.recommendedUnit.flashcardWeak > 0
                        ? `このプリントに苦手カードが ${snapshot.recommendedUnit.flashcardWeak} 問あります。まず年表の30秒ストーリーで流れを掴んでから一問一答で固めましょう。`
                        : !snapshot.recommendedUnit.timelineReviewed
                          ? 'まずは年表の「30秒ストーリー」と主要イベントを確認して、理解チェックを付けましょう。'
                          : '一問一答と年代・因果ミニテストで定着を仕上げましょう。'}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-[#57534E]">
                    全プリントの復習とミニテストで総仕上げを行いましょう。
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {snapshot.recommendedUnit && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToTimelinePrint(
                          snapshot.recommendedUnit!.unitLabel
                        )
                      }
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] rounded-lg transition-colors whitespace-nowrap"
                    >
                      <CalendarRange className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>年表で流れを見る</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToFlashcardsUnit(
                          snapshot.recommendedUnit!.unitLabel
                        )
                      }
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-medium bg-white text-[#1C1917] border border-[#D6CEBE] hover:border-[#1C1917] rounded-lg transition-colors whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>一問一答を解く</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  data-testid="dashboard-quick-quiz-btn"
                  onClick={() => startQuiz('all', 'mixed', 5)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-medium text-[#1D4ED8] hover:underline underline-offset-4 whitespace-nowrap"
                >
                  <span>年代・因果テスト5問</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>

          {/* All 15 Prints Ledger */}
          <section className="bg-white border border-[#E6E0D6] rounded-xl overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 bg-[#F4F0E8]/70 border-b border-[#E6E0D6] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-serif font-bold text-[#1C1917]">
                プリント20〜34 習得チェック一覧
              </h2>
              <span className="text-xs text-[#78716C]">
                年表を読み終えたら「理解済」にチェックを入れて進捗を管理できます
              </span>
            </div>

            <div className="divide-y divide-[#F0EAE0]">
              {snapshot.units.map((u) => {
                const story = getPrintStoryForUnit(u.unitLabel);
                return (
                  <div
                    key={u.unitLabel}
                    data-testid={`mastery-unit-${u.unitNumber}`}
                    className="px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#FBF9F5] transition-colors"
                  >
                    {/* Left: Print title + 1-line story takeaway */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono tabular-nums text-xs font-bold text-[#9A3412]">
                          プリント {u.unitNumber}
                        </span>
                        <span className="text-sm font-serif font-semibold text-[#1C1917]">
                          {u.fullTitle}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-[#78716C]">
                          · 年表{u.timelineEventCount}件（核{u.coreEventCount}）
                        </span>
                      </div>
                      {story && (
                        <p className="text-xs text-[#57534E] line-clamp-1">
                          {story.headline}
                        </p>
                      )}
                    </div>

                    {/* Right: Progress + Understanding toggle + Jump actions */}
                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
                      {/* Flashcard progress meter */}
                      <div className="w-36 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                          <span className="text-[#57534E]">
                            暗記 {u.flashcardMastered}/{u.flashcardTotal}
                          </span>
                          {u.flashcardWeak > 0 ? (
                            <span className="text-[#9A3412] font-semibold">
                              苦手{u.flashcardWeak}
                            </span>
                          ) : (
                            <span className="text-[#78716C]">
                              {u.combinedMasteryPercent}%
                            </span>
                          )}
                        </div>
                        <div className="w-full h-1.5 bg-[#F0EAE0] rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              u.combinedMasteryPercent >= 80
                                ? 'bg-[#15803D]'
                                : 'bg-[#9A3412]'
                            }`}
                            style={{ width: `${u.combinedMasteryPercent}%` }}
                          />
                        </div>
                      </div>

                      {/* Timeline Understanding Check Toggle */}
                      <button
                        type="button"
                        onClick={() => onToggleUnitReviewed(u.unitLabel)}
                        aria-pressed={u.timelineReviewed}
                        data-testid={`toggle-reviewed-${u.unitNumber}`}
                        className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                          u.timelineReviewed
                            ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                            : 'bg-white text-[#57534E] border-[#D6CEBE] hover:border-[#1C1917] hover:text-[#1C1917]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{u.timelineReviewed ? '理解済' : '未チェック'}</span>
                      </button>

                      {/* Jump to Timeline & Flashcards */}
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onJumpToTimelinePrint(u.unitLabel)}
                          className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-[#1C1917] bg-[#FBF9F5] border border-[#D6CEBE] hover:border-[#9A3412] hover:text-[#9A3412] rounded-md transition-colors whitespace-nowrap"
                        >
                          年表
                        </button>
                        <button
                          type="button"
                          onClick={() => onJumpToFlashcardsUnit(u.unitLabel)}
                          className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-[#1C1917] bg-white border border-[#D6CEBE] hover:border-[#1C1917] rounded-md transition-colors whitespace-nowrap"
                        >
                          一問一答
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ================= TAB 2: CHRONOLOGY & CAUSALITY MINI-QUIZ ================= */}
      {subTab === 'quiz' && (
        <div className="space-y-5" data-testid="mastery-quiz-view">
          {activeQuestions.length === 0 ? (
            /* Quiz Setup Screen */
            <section className="bg-white border border-[#E6E0D6] rounded-xl p-5 sm:p-6 space-y-6">
              <div>
                <h2 className="text-lg sm:text-xl font-serif font-bold text-[#1C1917]">
                  年代並べ替え・因果つながり確認ミニテスト
                </h2>
                <p className="text-xs sm:text-sm text-[#57534E] mt-1 leading-relaxed">
                  定期テストで差がつく「正しい時系列の並び替え」「なぜ起きたか・どう変わったかの因果」「同じ時期に別地域で起きた出来事」を短時間で演習できます。
                </p>
              </div>

              {/* Scope Picker */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#44403C]">
                  出題範囲
                </div>
                <div className="flex flex-wrap gap-2">
                  {SCOPE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setQuizScope(opt.id)}
                      aria-pressed={quizScope === opt.id}
                      data-testid={`quiz-scope-${opt.id}`}
                      className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        quizScope === opt.id
                          ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                          : 'bg-[#FBF9F5] text-[#44403C] border-[#D6CEBE] hover:border-[#9A3412]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mode Picker */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#44403C]">
                  出題形式
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {MODE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setQuizMode(opt.id)}
                      aria-pressed={quizMode === opt.id}
                      data-testid={`quiz-mode-${opt.id}`}
                      className={`text-left p-3.5 rounded-lg border transition-colors ${
                        quizMode === opt.id
                          ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                          : 'bg-[#FBF9F5] text-[#1C1917] border-[#E6E0D6] hover:border-[#9A3412]'
                      }`}
                    >
                      <div className="text-sm font-semibold">{opt.label}</div>
                      <div
                        className={`text-[11px] mt-1 leading-snug ${
                          quizMode === opt.id
                            ? 'text-[#D6CEBE]'
                            : 'text-[#78716C]'
                        }`}
                      >
                        {opt.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Question Count + Start CTA */}
              <div className="pt-3 border-t border-[#F0EAE0] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#57534E]">問題数:</span>
                  {([5, 10] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setQuizCount(cnt)}
                      aria-pressed={quizCount === cnt}
                      className={`min-h-[36px] px-3 py-1 text-xs font-mono tabular-nums font-medium rounded-md border transition-colors ${
                        quizCount === cnt
                          ? 'bg-[#1C1917] text-[#FBF9F5] border-[#1C1917]'
                          : 'bg-white text-[#57534E] border-[#D6CEBE] hover:border-[#1C1917]'
                      }`}
                    >
                      {cnt}問
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  data-testid="start-mastery-quiz-btn"
                  onClick={() => startQuiz()}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold bg-[#9A3412] text-white hover:bg-[#7C2D12] rounded-lg transition-colors whitespace-nowrap"
                >
                  <span>ミニテストを始める</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </section>
          ) : isQuizComplete ? (
            /* Quiz Completion Summary */
            <section
              data-testid="quiz-summary-panel"
              className="bg-white border border-[#E6E0D6] rounded-xl p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E6E0D6]">
                <div>
                  <div className="text-xs text-[#78716C]">演習完了</div>
                  <h2 className="text-2xl font-serif font-bold text-[#1C1917] mt-0.5">
                    <span className="font-mono tabular-nums text-[#9A3412]">
                      {correctSoFar} / {activeQuestions.length}
                    </span>{' '}
                    問正解（
                    <span className="font-mono tabular-nums">
                      {Math.round((correctSoFar / activeQuestions.length) * 100)}
                      %
                    </span>
                    ）
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startQuiz()}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] rounded-lg transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>同じ条件でもう一度</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetQuizToSetup}
                    className="min-h-[40px] px-3.5 py-2 text-xs font-medium bg-white text-[#57534E] border border-[#D6CEBE] hover:text-[#1C1917] rounded-lg transition-colors"
                  >
                    条件を変える
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#1C1917]">
                  問題ごとの振り返り
                </h3>
                {sessionAnswers.map((ans, idx) => (
                  <div
                    key={ans.question.id}
                    className="p-3.5 rounded-lg border border-[#E6E0D6] bg-[#FBF9F5]/60 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono tabular-nums text-[#78716C]">
                          Q{idx + 1}
                        </span>
                        {ans.isCorrect ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            正解
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#9A3412]">
                            <XCircle className="w-3.5 h-3.5" />
                            要復習
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToTimelineEvent(ans.primaryEventId, 'mastery')
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline underline-offset-2 whitespace-nowrap"
                      >
                        <span>年表で確認</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-xs font-medium text-[#1C1917]">
                      {ans.question.prompt}
                    </p>
                    <p className="text-xs text-[#57534E] whitespace-pre-line leading-relaxed">
                      {ans.question.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ) : currentQuestion ? (
            /* Active Quiz Stage */
            <section
              data-testid="quiz-active-stage"
              className="bg-white border border-[#E6E0D6] rounded-xl p-5 sm:p-6 space-y-5"
            >
              {/* Stage Header */}
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#F0EAE0] text-xs">
                <div className="flex items-center gap-2 text-[#57534E]">
                  <span className="font-mono tabular-nums font-bold text-[#9A3412]">
                    Q{qIndex + 1} / {activeQuestions.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {currentQuestion.kind === 'chronology'
                      ? '年代並べ替え'
                      : currentQuestion.kind === 'contemporaneous'
                        ? '同時代クロス比較'
                        : currentQuestion.subkind === 'cause'
                          ? '背景・原因'
                          : '結果・影響'}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums text-[#57534E]">
                    正解 {correctSoFar}
                  </span>
                  <button
                    type="button"
                    onClick={handleResetQuizToSetup}
                    className="text-[#78716C] hover:text-[#1C1917] underline underline-offset-2"
                  >
                    終了
                  </button>
                </div>
              </div>

              {/* Prompt */}
              <h2 className="text-base sm:text-lg font-serif font-bold text-[#1C1917] leading-relaxed">
                {currentQuestion.prompt}
              </h2>

              {/* Chronology Tap-to-Order UI */}
              {currentQuestion.kind === 'chronology' ? (
                <div className="space-y-4">
                  <p className="text-xs text-[#78716C]">
                    古いと思う順に4つタップしてください（もう一度タップすると選択を取り消せます）
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {currentQuestion.items.map((item) => {
                      const pickedRank = chronoSelection.indexOf(item.eventId);
                      const isPicked = pickedRank !== -1;
                      const correctRank = currentQuestion.correctOrderIds.indexOf(
                        item.eventId
                      );
                      const isSlotCorrect =
                        gradedResult !== null && pickedRank === correctRank;

                      return (
                        <button
                          key={item.eventId}
                          type="button"
                          disabled={gradedResult !== null}
                          onClick={() => handleToggleChronoItem(item.eventId)}
                          data-testid={`chrono-item-${item.eventId}`}
                          className={`text-left p-3.5 rounded-lg border transition-colors flex items-start gap-3 ${
                            gradedResult !== null
                              ? isSlotCorrect
                                ? 'bg-[#F0FDF4] border-[#86EFAC]'
                                : 'bg-[#FEF2F2] border-[#FECACA]'
                              : isPicked
                                ? 'bg-[#F5F8FF] border-[#1D4ED8]'
                                : 'bg-[#FBF9F5] border-[#E6E0D6] hover:border-[#9A3412]'
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded-md font-mono tabular-nums text-xs font-bold flex items-center justify-center shrink-0 ${
                              gradedResult !== null
                                ? isSlotCorrect
                                  ? 'bg-[#15803D] text-white'
                                  : 'bg-[#9A3412] text-white'
                                : isPicked
                                  ? 'bg-[#1D4ED8] text-white'
                                  : 'bg-white text-[#78716C] border border-[#D6CEBE]'
                            }`}
                          >
                            {isPicked ? pickedRank + 1 : '—'}
                          </span>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-[11px] font-mono text-[#78716C]">
                              プリント{item.unitNumber} · {item.unitShort}
                              {gradedResult !== null && (
                                <span className="ml-2 font-bold text-[#9A3412]">
                                  {item.date}（正順: {correctRank + 1}番目）
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-medium text-[#1C1917] leading-snug">
                              {item.title}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {gradedResult === null && (
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => setChronoSelection([])}
                        disabled={chronoSelection.length === 0}
                        className="text-xs text-[#78716C] hover:text-[#1C1917] disabled:opacity-40"
                      >
                        選択をクリア
                      </button>
                      <button
                        type="button"
                        data-testid="grade-chrono-btn"
                        disabled={chronoSelection.length !== 4}
                        onClick={handleGradeChronology}
                        className="min-h-[42px] px-5 py-2 text-xs sm:text-sm font-semibold bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] disabled:opacity-40 rounded-lg transition-colors"
                      >
                        この順番で答え合わせ（{chronoSelection.length}/4）
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                /* 4-Choice Causality / Contemporaneous UI */
                <div className="space-y-2.5">
                  {currentQuestion.choices.map((choice, cIdx) => {
                    const isPicked = selectedChoiceId === choice.id;
                    const isRight = choice.id === currentQuestion.correctChoiceId;
                    let cardStyle =
                      'bg-[#FBF9F5] border-[#E6E0D6] hover:border-[#9A3412]';
                    if (gradedResult !== null) {
                      if (isRight) {
                        cardStyle = 'bg-[#F0FDF4] border-[#15803D]';
                      } else if (isPicked) {
                        cardStyle = 'bg-[#FEF2F2] border-[#DC2626]';
                      } else {
                        cardStyle = 'bg-white border-[#E6E0D6] opacity-65';
                      }
                    }
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        disabled={gradedResult !== null}
                        onClick={() => handleSelectChoice(choice.id)}
                        data-testid={`quiz-choice-${cIdx}`}
                        className={`w-full text-left p-3.5 rounded-lg border transition-colors flex items-start gap-3 ${cardStyle}`}
                      >
                        <span className="font-mono tabular-nums text-xs font-bold text-[#78716C] w-5 shrink-0 pt-0.5">
                          {cIdx + 1}.
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm text-[#1C1917] leading-relaxed">
                            {choice.text}
                          </div>
                          {choice.meta && (
                            <div className="text-[11px] text-[#78716C] mt-0.5">
                              {choice.meta}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Instant Explanation + Jump to Timeline */}
              {gradedResult !== null && (
                <div
                  data-testid="quiz-feedback-box"
                  className={`p-4 rounded-lg border space-y-3 ${
                    gradedResult === 'correct'
                      ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                      : 'bg-[#FEF2F2] border-[#FECACA]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                        gradedResult === 'correct'
                          ? 'text-[#15803D]'
                          : 'text-[#9A3412]'
                      }`}
                    >
                      {gradedResult === 'correct' ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          <span>正解！</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4" aria-hidden="true" />
                          <span>惜しい！正しい流れを確認しよう</span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      data-testid="quiz-jump-timeline-btn"
                      onClick={() =>
                        onJumpToTimelineEvent(
                          currentQuestion.kind === 'chronology'
                            ? currentQuestion.correctOrderIds[0]
                            : currentQuestion.targetEventId,
                          'mastery'
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline underline-offset-2 whitespace-nowrap"
                    >
                      <span>年表でこの出来事を見る</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <p className="text-xs sm:text-sm text-[#1C1917] whitespace-pre-line leading-relaxed">
                    {currentQuestion.explanation}
                  </p>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      data-testid="quiz-next-btn"
                      onClick={handleNextQuestion}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold bg-[#1C1917] text-[#FBF9F5] hover:bg-[#9A3412] rounded-lg transition-colors"
                    >
                      <span>
                        {qIndex + 1 >= activeQuestions.length
                          ? '結果を見る'
                          : '次の問題へ'}
                      </span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
