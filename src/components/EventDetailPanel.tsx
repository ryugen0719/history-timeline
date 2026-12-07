import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  ImagePlus,
  Pencil,
  Star,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import { useState } from 'react';
import {
  CATEGORY_LABELS,
  COLOR_PALETTE,
  type ColorLabelsMap,
  type EventColorsMap,
  type EventImageItem,
  type HistoricalEvent,
  type PersonProfilesMap,
} from '../types/timeline';
import {
  buildFlowKindChain,
  resolveEventNotationKind,
  resolveStepNotationKind,
} from '../utils/eventNotation';
import {
  getCanonicalEventId,
  resolveEventColorId,
} from '../utils/stepDecomposition';
import { extractEventUnit, findConnectedEvents } from '../utils/timelineParser';
import {
  AllianceBlock,
  ConferenceBlock,
  FlowKindRibbon,
  NotationStamp,
  TreatyBlock,
  WarMatchupBlock,
} from './NotationBlocks';
import { PersonAvatar } from './PersonAvatar';
import { getEventKeyTerms, RedSheetText } from './RedSheetText';

const EMPTY_SET: ReadonlySet<string> = new Set();
const NOOP_TOGGLE = () => {};

interface EventDetailPanelProps {
  event: HistoricalEvent | null;
  allEvents: HistoricalEvent[];
  eventColors: EventColorsMap;
  colorLabels: ColorLabelsMap;
  personProfiles: PersonProfilesMap;
  eventImages?: EventImageItem[];
  redSheetMode?: boolean;
  revealedTermKeys?: ReadonlySet<string>;
  onToggleRevealTerm?: (termKey: string) => void;
  onJumpToFlashcardsUnit?: (unit: string) => void;
  prevEventTitle?: string | null;
  nextEventTitle?: string | null;
  onSelectPrevEvent?: () => void;
  onSelectNextEvent?: () => void;
  onSelectStep?: (parentEventId: string, stepIndex: number) => void;
  onEditPersonPhoto: (personName: string) => void;
  onOpenAddImage?: (eventId: string) => void;
  onEditImage?: (eventId: string, image: EventImageItem) => void;
  onRemoveImage?: (eventId: string, imageId: string) => void;
  onPreviewImage?: (eventTitle: string, image: EventImageItem) => void;
  onSelectEvent: (eventId: string) => void;
  onCloseMobile?: () => void;
  onClose?: () => void;
}

export function EventDetailPanel({
  event,
  allEvents,
  eventColors,
  colorLabels,
  personProfiles,
  eventImages = [],
  redSheetMode = false,
  revealedTermKeys = EMPTY_SET,
  onToggleRevealTerm = NOOP_TOGGLE,
  onJumpToFlashcardsUnit,
  prevEventTitle,
  nextEventTitle,
  onSelectPrevEvent,
  onSelectNextEvent,
  onSelectStep,
  onEditPersonPhoto,
  onOpenAddImage,
  onEditImage,
  onRemoveImage,
  onPreviewImage,
  onSelectEvent,
  onCloseMobile,
  onClose,
}: EventDetailPanelProps) {
  const [failedImageIds, setFailedImageIds] = useState<Record<string, boolean>>(
    {}
  );

  if (!event) {
    return (
      <div className="bg-white border border-[#E6E0D6] rounded-lg p-8 text-center text-[#57534E]">
        <p className="font-serif text-base text-[#1C1917] mb-1.5">
          出来事を選択してください
        </p>
        <p className="text-xs leading-relaxed">
          左の出来事を選ぶと、流れ・原因・結果・関係人物がここに表示されます。
        </p>
        <p className="text-[11px] text-[#78716C] mt-2">
          選択中は ↑↓ キーで移動、再クリックまたは Esc キーで解除できます。
        </p>
      </div>
    );
  }

  const { explicitRelated, reverseRelated } = findConnectedEvents(
    event,
    allEvents
  );
  const allRelated = [...explicitRelated, ...reverseRelated];
  const stepMeta = event.step_meta;
  const canonicalEventId = getCanonicalEventId(event);
  const currentColor = resolveEventColorId(event, eventColors);
  const activeColorDef = currentColor
    ? COLOR_PALETTE.find((c) => c.id === currentColor)
    : undefined;

  const eventKind = resolveEventNotationKind(event);
  const unitLabel = extractEventUnit(event);
  const keyTerms = getEventKeyTerms(event);
  const flowSteps = event.flow_steps ?? [];
  const flowKindChain = buildFlowKindChain(flowSteps);
  const prevStep =
    stepMeta && stepMeta.stepIndex > 0
      ? flowSteps[stepMeta.stepIndex - 1] ?? null
      : null;
  const nextStep =
    stepMeta && stepMeta.stepIndex < stepMeta.stepTotal - 1
      ? flowSteps[stepMeta.stepIndex + 1] ?? null
      : null;

  const metaParts: string[] = [event.date];
  if (unitLabel) {
    metaParts.push(unitLabel);
  }
  if (event.places.length > 0) {
    metaParts.push(event.places.join('・'));
  }
  if (event.category.length > 0) {
    metaParts.push(event.category.map((c) => CATEGORY_LABELS[c]).join(' / '));
  }

  return (
    <article
      aria-label={`${event.title} の詳細`}
      className="bg-white border border-[#E6E0D6] rounded-lg overflow-hidden"
    >
      {/* Focused Reading Header */}
      <div
        className="px-4 sm:px-5 py-4 border-b border-[#E6E0D6] bg-[#F4F0E8]/50 transition-colors"
        style={
          activeColorDef
            ? { backgroundColor: activeColorDef.surfaceHex }
            : undefined
        }
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#57534E] mb-1.5">
              <NotationStamp kind={eventKind} size="xs" />
              <span className="font-mono tabular-nums font-medium text-[#1C1917]">
                {metaParts[0]}
              </span>
              {metaParts.slice(1).map((part, i) => (
                <span key={i} className="inline-flex items-center gap-2">
                  <span aria-hidden="true">·</span>
                  <span>{part}</span>
                </span>
              ))}
              {event.importance === 3 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    title="最重要（時代の転換点）"
                    aria-label="最重要"
                    className="inline-flex items-center text-[#9A3412]"
                  >
                    <Star
                      className="w-3.5 h-3.5 fill-[#9A3412]"
                      aria-hidden="true"
                    />
                  </span>
                </>
              )}
              {activeColorDef && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#1C1917]">
                    <span
                      className="w-2 h-2 rounded-[2px] shrink-0"
                      style={{ backgroundColor: activeColorDef.swatchHex }}
                      aria-hidden="true"
                    />
                    <span>
                      {colorLabels[activeColorDef.id] ||
                        activeColorDef.defaultLabel}
                    </span>
                  </span>
                </>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-serif font-bold text-[#1C1917] leading-snug">
              <RedSheetText
                text={event.title}
                keyTerms={keyTerms}
                enabled={redSheetMode}
                scopeKey={`detail-${event.id}-title`}
                revealedKeys={revealedTermKeys}
                onToggleTerm={onToggleRevealTerm}
              />
            </h2>
            {!stepMeta && <FlowKindRibbon kinds={flowKindChain} />}
          </div>

          {(onClose || onCloseMobile) && (
            <button
              type="button"
              onClick={onClose ?? onCloseMobile}
              data-testid="detail-close-btn"
              aria-label="選択を解除して詳細パネルを閉じる"
              title="選択解除 (Esc)"
              className={`min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] flex items-center justify-center -mr-2 -mt-1 text-[#57534E] hover:text-[#1C1917] hover:bg-black/5 rounded-lg shrink-0 transition-colors ${
                onClose ? '' : 'lg:hidden'
              }`}
            >
              <X className="w-4.5 h-4.5 sm:w-4 sm:h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Study Reading Body */}
      <div className="p-4 sm:p-5 space-y-5">
        {/* Step Position Header & Interactive Flow Rail (shows exact step N/M within parent flow) */}
        {stepMeta && stepMeta.stepTotal >= 2 && (
          <section
            aria-label="ステップ内の現在地"
            data-testid="step-position-header"
            className="bg-[#FBF9F5] border border-[#E6E0D6] rounded-lg p-3.5 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#78716C]">
                  この出来事の位置づけ
                </div>
                <div className="text-xs sm:text-[13px] font-serif font-semibold text-[#1C1917] leading-snug mt-0.5">
                  {stepMeta.parentTitle}
                </div>
              </div>
              <span
                data-testid="step-position-counter"
                className="font-mono tabular-nums text-xs font-bold text-[#9A3412] whitespace-nowrap shrink-0 pt-0.5"
              >
                ステップ {stepMeta.stepIndex + 1} / {stepMeta.stepTotal}
              </span>
            </div>

            {/* Interactive Horizontal Progress Rail */}
            <ol
              aria-label="ステップ現在地"
              data-testid="step-progress-rail"
              className="flex items-center w-full"
            >
              {flowSteps.map((step, idx) => {
                const isCurrent = idx === stepMeta.stepIndex;
                const isBefore = idx < stepMeta.stepIndex;
                const isLast = idx === flowSteps.length - 1;
                return (
                  <li
                    key={`${stepMeta.parentEventId}-rail-${idx}`}
                    className={`flex items-center ${isLast ? 'shrink-0' : 'flex-1 min-w-0'}`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        !isCurrent &&
                        onSelectStep?.(stepMeta.parentEventId, idx)
                      }
                      aria-current={isCurrent ? 'step' : undefined}
                      aria-label={`ステップ ${idx + 1}: ${step.date} ${step.title}`}
                      title={`ステップ ${idx + 1}: ${step.date} ${step.title}`}
                      data-testid={`step-rail-node-${idx}`}
                      className={`w-7 h-7 sm:w-6 sm:h-6 rounded-full font-mono tabular-nums text-[11px] flex items-center justify-center shrink-0 transition-all border ${
                        isCurrent
                          ? 'bg-[#9A3412] border-[#9A3412] text-[#FBF9F5] font-bold ring-4 ring-[#9A3412]/15 cursor-default'
                          : isBefore
                            ? 'bg-[#F4F0E8] border-[#9A3412]/45 text-[#9A3412] font-semibold hover:bg-[#9A3412] hover:text-[#FBF9F5] cursor-pointer'
                            : 'bg-white border-[#D6CEBE] text-[#57534E] font-medium hover:border-[#9A3412] hover:text-[#9A3412] cursor-pointer'
                      }`}
                    >
                      {idx + 1}
                    </button>
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className={`h-[2px] flex-1 mx-1 rounded-full ${
                          idx < stepMeta.stepIndex
                            ? 'bg-[#9A3412]/50'
                            : 'bg-[#E6E0D6]'
                        }`}
                      />
                    )}
                  </li>
                );
              })}
            </ol>

            {/* Same-Flow Prev / Next Step Controls */}
            {onSelectStep && (
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#EFEAE0]">
                <button
                  type="button"
                  disabled={!prevStep}
                  onClick={() =>
                    prevStep &&
                    onSelectStep(stepMeta.parentEventId, stepMeta.stepIndex - 1)
                  }
                  data-testid="step-prev-btn"
                  className="min-h-[40px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg sm:rounded-md border border-[#E6E0D6] bg-white hover:border-[#9A3412] disabled:opacity-40 disabled:pointer-events-none text-left flex items-center gap-1.5 transition-colors"
                >
                  <ArrowLeft
                    className="w-3.5 h-3.5 text-[#9A3412] shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] text-[#78716C]">
                      前のステップ
                    </div>
                    <div className="text-xs font-medium text-[#1C1917] truncate">
                      {prevStep ? prevStep.title : '最初のステップ'}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  disabled={!nextStep}
                  onClick={() =>
                    nextStep &&
                    onSelectStep(stepMeta.parentEventId, stepMeta.stepIndex + 1)
                  }
                  data-testid="step-next-btn"
                  className="min-h-[40px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg sm:rounded-md border border-[#E6E0D6] bg-white hover:border-[#9A3412] disabled:opacity-40 disabled:pointer-events-none text-right flex items-center justify-end gap-1.5 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] text-[#78716C]">
                      次のステップ
                    </div>
                    <div className="text-xs font-medium text-[#1C1917] truncate">
                      {nextStep ? nextStep.title : '最後のステップ'}
                    </div>
                  </div>
                  <ArrowRight
                    className="w-3.5 h-3.5 text-[#9A3412] shrink-0"
                    aria-hidden="true"
                  />
                </button>
              </div>
            )}
          </section>
        )}

        {/* Structured Notation Card (War / Alliance / Treaty / Conference) */}
        {event.war && (
          <WarMatchupBlock
            war={event.war}
            scopePrefix={`detail-${event.id}`}
            keyTerms={keyTerms}
            redSheetMode={redSheetMode}
            revealedTermKeys={revealedTermKeys}
            onToggleRevealTerm={onToggleRevealTerm}
          />
        )}
        {event.alliance && (
          <AllianceBlock
            alliance={event.alliance}
            scopePrefix={`detail-${event.id}`}
            keyTerms={keyTerms}
            redSheetMode={redSheetMode}
            revealedTermKeys={revealedTermKeys}
            onToggleRevealTerm={onToggleRevealTerm}
          />
        )}
        {event.treaty && (
          <TreatyBlock
            treaty={event.treaty}
            scopePrefix={`detail-${event.id}`}
            keyTerms={keyTerms}
            redSheetMode={redSheetMode}
            revealedTermKeys={revealedTermKeys}
            onToggleRevealTerm={onToggleRevealTerm}
          />
        )}
        {event.conference && (
          <ConferenceBlock
            conference={event.conference}
            scopePrefix={`detail-${event.id}`}
            keyTerms={keyTerms}
            redSheetMode={redSheetMode}
            revealedTermKeys={revealedTermKeys}
            onToggleRevealTerm={onToggleRevealTerm}
          />
        )}

        {/* Direct Jump to Matching Flashcard Unit */}
        {unitLabel && onJumpToFlashcardsUnit && (
          <button
            type="button"
            onClick={() => onJumpToFlashcardsUnit(unitLabel)}
            data-testid="detail-jump-flashcards"
            className="w-full min-h-[42px] sm:min-h-[38px] px-3.5 py-2 rounded-xl sm:rounded-md bg-[#FBF9F5] text-[#1C1917] border border-[#D6CEBE] hover:border-[#9A3412] hover:text-[#9A3412] transition-colors flex items-center justify-between gap-2 text-xs sm:text-sm font-medium"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <BookOpen
                className="w-4 h-4 text-[#9A3412] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">
                「{unitLabel}」の一問一答を解く
              </span>
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        )}

        {/* 1. Overview */}
        <p className="text-[15px] sm:text-sm leading-relaxed text-[#1C1917]">
          <RedSheetText
            text={event.description || '説明の記載はありません。'}
            keyTerms={keyTerms}
            enabled={redSheetMode}
            scopeKey={`detail-${event.id}-desc`}
            revealedKeys={revealedTermKeys}
            onToggleTerm={onToggleRevealTerm}
          />
        </p>

        {/* 1.2 Chronological Flow Steps */}
        {flowSteps.length > 0 && (
          <div className="pt-4 border-t border-[#E6E0D6]">
            <div className="flex items-baseline justify-between gap-2 mb-3">
              <h3 className="text-xs font-semibold text-[#78716C]">
                {stepMeta
                  ? `全体の流れ（全${flowSteps.length}ステップ）`
                  : `出来事の流れ（${flowSteps.length}ステップ）`}
              </h3>
              {onSelectStep && flowSteps.length >= 2 && (
                <span className="text-[11px] text-[#78716C]">
                  クリックで各ステップへ移動
                </span>
              )}
            </div>
            <ol className="relative space-y-2.5">
              {flowSteps.map((step, idx) => {
                const isLastStep = idx === flowSteps.length - 1;
                const stepKind = resolveStepNotationKind(step);
                const isActiveStep = Boolean(
                  stepMeta && idx === stepMeta.stepIndex
                );
                const canJumpToStep = Boolean(
                  onSelectStep &&
                    !isActiveStep &&
                    (stepMeta || flowSteps.length >= 2)
                );
                return (
                  <li
                    key={`${event.id}-detail-step-${idx}`}
                    data-testid={
                      isActiveStep
                        ? 'active-flow-step'
                        : `flow-step-item-${idx}`
                    }
                    aria-current={isActiveStep ? 'step' : undefined}
                    onClick={() => {
                      if (canJumpToStep && onSelectStep) {
                        onSelectStep(canonicalEventId, idx);
                      }
                    }}
                    className={`relative flex items-start gap-3 rounded-lg transition-colors ${
                      isActiveStep
                        ? 'bg-[#FFF7ED] border border-[#FDBA74]/85 px-2.5 py-2.5 -mx-1.5'
                        : canJumpToStep
                          ? 'px-1.5 py-1.5 -mx-1.5 hover:bg-[#FBF9F5] cursor-pointer'
                          : 'py-0.5'
                    }`}
                  >
                    <div
                      className="relative flex flex-col items-center shrink-0 w-5 pt-0.5"
                      aria-hidden="true"
                    >
                      {!isLastStep && !isActiveStep && (
                        <div className="absolute top-6 bottom-[-0.95rem] w-px bg-[#D6CEBE]" />
                      )}
                      <span
                        className={`relative z-10 w-5 h-5 rounded-full text-[10px] font-mono tabular-nums font-semibold flex items-center justify-center ${
                          isActiveStep
                            ? 'bg-[#9A3412] text-[#FBF9F5] border border-[#9A3412]'
                            : 'bg-[#F4F0E8] border border-[#D6CEBE] text-[#9A3412]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 pb-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                          <NotationStamp kind={stepKind} size="xs" />
                          <span className="text-xs font-mono tabular-nums font-medium text-[#9A3412]">
                            {step.date}
                          </span>
                          <span
                            className={`text-sm font-semibold ${
                              isActiveStep
                                ? 'text-[#9A3412]'
                                : 'text-[#1C1917]'
                            }`}
                          >
                            <RedSheetText
                              text={step.title}
                              keyTerms={keyTerms}
                              enabled={redSheetMode}
                              scopeKey={`detail-${event.id}-step-title-${idx}`}
                              revealedKeys={revealedTermKeys}
                              onToggleTerm={onToggleRevealTerm}
                            />
                          </span>
                        </div>
                        {isActiveStep && (
                          <span className="text-[11px] font-semibold text-[#9A3412] whitespace-nowrap shrink-0">
                            現在ここ
                          </span>
                        )}
                      </div>

                      {step.war && (
                        <WarMatchupBlock
                          war={step.war}
                          scopePrefix={`detail-${event.id}-s${idx}`}
                          compact
                          keyTerms={keyTerms}
                          redSheetMode={redSheetMode}
                          revealedTermKeys={revealedTermKeys}
                          onToggleRevealTerm={onToggleRevealTerm}
                        />
                      )}
                      {step.alliance && (
                        <AllianceBlock
                          alliance={step.alliance}
                          scopePrefix={`detail-${event.id}-s${idx}`}
                          compact
                          keyTerms={keyTerms}
                          redSheetMode={redSheetMode}
                          revealedTermKeys={revealedTermKeys}
                          onToggleRevealTerm={onToggleRevealTerm}
                        />
                      )}
                      {step.treaty && (
                        <TreatyBlock
                          treaty={step.treaty}
                          scopePrefix={`detail-${event.id}-s${idx}`}
                          compact
                          keyTerms={keyTerms}
                          redSheetMode={redSheetMode}
                          revealedTermKeys={revealedTermKeys}
                          onToggleRevealTerm={onToggleRevealTerm}
                        />
                      )}
                      {step.conference && (
                        <ConferenceBlock
                          conference={step.conference}
                          scopePrefix={`detail-${event.id}-s${idx}`}
                          compact
                          keyTerms={keyTerms}
                          redSheetMode={redSheetMode}
                          revealedTermKeys={revealedTermKeys}
                          onToggleRevealTerm={onToggleRevealTerm}
                        />
                      )}

                      {step.detail && (
                        <p className="mt-1 text-xs sm:text-[13px] text-[#44403C] leading-relaxed">
                          <RedSheetText
                            text={step.detail}
                            keyTerms={keyTerms}
                            enabled={redSheetMode}
                            scopeKey={`detail-${event.id}-step-detail-${idx}`}
                            revealedKeys={revealedTermKeys}
                            onToggleTerm={onToggleRevealTerm}
                          />
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* 1.5 Event Images / Historical Materials (full block only when images exist; quiet link when empty) */}
        {eventImages.length > 0 ? (
          <div
            className="pt-4 border-t border-[#E6E0D6]"
            data-testid="event-detail-images-section"
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="text-xs font-semibold text-[#78716C]">
                資料・画像（{eventImages.length}件）
              </h3>
              {onOpenAddImage && (
                <button
                  type="button"
                  onClick={() => onOpenAddImage(canonicalEventId)}
                  className="inline-flex items-center gap-1 min-h-[34px] sm:min-h-0 px-2.5 py-1 text-xs font-medium text-[#1C1917] bg-[#F4F0E8] hover:bg-[#E6E0D6] rounded-md transition-colors"
                >
                  <ImagePlus
                    className="w-3.5 h-3.5 text-[#9A3412]"
                    aria-hidden="true"
                  />
                  追加
                </button>
              )}
            </div>

            <div className="space-y-3">
              {eventImages.map((img) => {
                const hasFailed = Boolean(failedImageIds[img.id]);
                return (
                  <figure
                    key={img.id}
                    className="border border-[#E6E0D6] rounded-md overflow-hidden bg-[#FBF9F5]"
                  >
                    {!hasFailed ? (
                      <button
                        type="button"
                        onClick={() => onPreviewImage?.(event.title, img)}
                        className="group relative block w-full bg-[#F4F0E8]/40 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1C1917]"
                        aria-label={`${img.caption || event.title} の画像を拡大表示`}
                      >
                        <img
                          src={img.url}
                          alt={img.caption || `${event.title} の資料画像`}
                          onError={() =>
                            setFailedImageIds((prev) => ({
                              ...prev,
                              [img.id]: true,
                            }))
                          }
                          className="w-full max-h-52 object-cover"
                        />
                        {onPreviewImage && (
                          <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1C1917]/75 text-[#FBF9F5] text-[11px] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                            <ZoomIn className="w-3 h-3" aria-hidden="true" />
                            拡大
                          </span>
                        )}
                      </button>
                    ) : (
                      <div className="py-6 px-3 text-center text-xs text-[#78716C] bg-[#F4F0E8]/40">
                        画像を読み込めませんでした
                      </div>
                    )}

                    <div className="px-3 py-2 bg-white border-t border-[#E6E0D6] flex items-center justify-between gap-2">
                      <figcaption className="text-xs text-[#44403C] min-w-0 truncate">
                        {img.caption || '資料画像'}
                      </figcaption>
                      <div className="flex items-center gap-1 shrink-0">
                        {onEditImage && (
                          <button
                            type="button"
                            onClick={() => onEditImage(canonicalEventId, img)}
                            aria-label="画像を編集"
                            title="画像を編集"
                            className="p-1 text-[#78716C] hover:text-[#1C1917] hover:bg-[#F4F0E8] rounded transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                        {onRemoveImage && (
                          <button
                            type="button"
                            onClick={() =>
                              onRemoveImage(canonicalEventId, img.id)
                            }
                            aria-label="画像を削除"
                            title="画像を削除"
                            className="p-1 text-[#78716C] hover:text-[#991B1B] hover:bg-[#FEF2F2] rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </figure>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* 2. Causes & Consequences */}
        {(event.causes.length > 0 || event.consequences.length > 0) && (
          <div className="space-y-4 pt-4 border-t border-[#E6E0D6]">
            {event.causes.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-[#78716C] mb-1.5">
                  なぜ起きたか（原因・背景）
                </h3>
                <ul className="space-y-1.5 text-sm text-[#1C1917] leading-relaxed list-disc pl-4 marker:text-[#9A3412]">
                  {event.causes.map((cause, idx) => (
                    <li key={idx}>
                      <RedSheetText
                        text={cause}
                        keyTerms={keyTerms}
                        enabled={redSheetMode}
                        scopeKey={`detail-${event.id}-cause-${idx}`}
                        revealedKeys={revealedTermKeys}
                        onToggleTerm={onToggleRevealTerm}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {event.consequences.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-[#78716C] mb-1.5">
                  どうなったか（結果・影響）
                </h3>
                <ul className="space-y-1.5 text-sm text-[#1C1917] leading-relaxed list-disc pl-4 marker:text-[#1E3A8A]">
                  {event.consequences.map((consequence, idx) => (
                    <li key={idx}>
                      <RedSheetText
                        text={consequence}
                        keyTerms={keyTerms}
                        enabled={redSheetMode}
                        scopeKey={`detail-${event.id}-cons-${idx}`}
                        revealedKeys={revealedTermKeys}
                        onToggleTerm={onToggleRevealTerm}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* 3. Connected Events */}
        {allRelated.length > 0 && (
          <div className="pt-4 border-t border-[#E6E0D6]">
            <h3 className="text-xs font-semibold text-[#78716C] mb-2">
              つながりのある出来事
            </h3>
            <ul className="space-y-2">
              {allRelated.map((rel) => (
                <li key={rel.id}>
                  <button
                    type="button"
                    onClick={() => onSelectEvent(rel.id)}
                    className="w-full min-h-[44px] text-left px-3.5 py-2.5 rounded-xl sm:rounded-md border border-[#E6E0D6] hover:border-[#9A3412] hover:bg-[#FBF9F5] transition-colors flex items-center justify-between gap-2 group"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-mono tabular-nums text-[#78716C] mr-2">
                        {rel.date}
                      </span>
                      <span className="text-sm font-medium text-[#1C1917] group-hover:text-[#9A3412] transition-colors">
                        {rel.title}
                      </span>
                    </div>
                    <ArrowRight
                      className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#78716C] group-hover:text-[#9A3412] shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 4. People with Portraits */}
        {event.people.length > 0 && (
          <div className="pt-4 border-t border-[#E6E0D6]">
            <h3 className="text-xs font-semibold text-[#78716C] mb-2">
              関係人物
            </h3>
            <ul className="space-y-2">
              {event.people.map((person, pIdx) => {
                const profile = personProfiles[person];
                return (
                  <li
                    key={person}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PersonAvatar
                        name={person}
                        photoUrl={profile?.photoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#1C1917] truncate">
                          <RedSheetText
                            text={person}
                            keyTerms={keyTerms}
                            enabled={redSheetMode}
                            scopeKey={`detail-${event.id}-person-${pIdx}`}
                            revealedKeys={revealedTermKeys}
                            onToggleTerm={onToggleRevealTerm}
                          />
                        </div>
                        {profile?.note && (
                          <div className="text-[11px] text-[#78716C] truncate">
                            {profile.note}
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEditPersonPhoto(person)}
                      aria-label={`${person} の顔写真を登録・変更`}
                      title="顔写真を登録・変更"
                      className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1.5 text-[#78716C] hover:text-[#1C1917] hover:bg-[#F4F0E8] rounded-lg sm:rounded transition-colors shrink-0"
                    >
                      <Camera
                        className="w-4 h-4 sm:w-3.5 sm:h-3.5"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* 5. Prev / Next Stepping Footer (great for sequential studying on mobile & desktop!) */}
        {(onSelectPrevEvent || onSelectNextEvent) && (
          <div className="pt-4 border-t border-[#E6E0D6] grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onSelectPrevEvent}
              disabled={!onSelectPrevEvent}
              data-testid="detail-prev-event"
              className="min-h-[44px] px-3 py-2 rounded-xl sm:rounded-md border border-[#D6CEBE] bg-[#FBF9F5] hover:border-[#1C1917] disabled:opacity-35 disabled:pointer-events-none text-left flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft
                className="w-4 h-4 text-[#57534E] shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-[10px] text-[#78716C]">
                  {stepMeta ? '年表の前の出来事' : '前の出来事'}
                </div>
                <div className="text-xs font-medium text-[#1C1917] truncate">
                  {prevEventTitle || 'なし'}
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={onSelectNextEvent}
              disabled={!onSelectNextEvent}
              data-testid="detail-next-event"
              className="min-h-[44px] px-3 py-2 rounded-xl sm:rounded-md border border-[#D6CEBE] bg-[#FBF9F5] hover:border-[#1C1917] disabled:opacity-35 disabled:pointer-events-none text-right flex items-center justify-end gap-1.5 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-[10px] text-[#78716C]">
                  {stepMeta ? '年表の次の出来事' : '次の出来事'}
                </div>
                <div className="text-xs font-medium text-[#1C1917] truncate">
                  {nextEventTitle || 'なし'}
                </div>
              </div>
              <ArrowRight
                className="w-4 h-4 text-[#57534E] shrink-0"
                aria-hidden="true"
              />
            </button>
          </div>
        )}

        {/* 6. Quiet Source & Optional Image Action Footer */}
        {(event.source || (eventImages.length === 0 && onOpenAddImage)) && (
          <div className="pt-3 border-t border-[#E6E0D6] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#78716C]">
            <span>{event.source ? `出典: ${event.source}` : ''}</span>
            {eventImages.length === 0 && onOpenAddImage && (
              <button
                type="button"
                onClick={() => onOpenAddImage(canonicalEventId)}
                className="inline-flex items-center gap-1 text-[#57534E] hover:text-[#1C1917] transition-colors"
              >
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>資料画像を追加</span>
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
