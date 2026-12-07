import {
  Handshake,
  Landmark,
  ScrollText,
  Swords,
} from 'lucide-react';
import type {
  AllianceSummary,
  ConferenceSummary,
  EventNotationKind,
  TreatySummary,
  WarMatchup,
} from '../types/timeline';
import { NOTATION_META } from '../utils/eventNotation';
import { RedSheetText } from './RedSheetText';

interface RedSheetSharedProps {
  keyTerms: string[];
  redSheetMode: boolean;
  revealedTermKeys: ReadonlySet<string>;
  onToggleRevealTerm: (termKey: string) => void;
}

/**
 * Quiet editorial event-type label (unboxed typography, zero visual clutter)
 */
export function NotationStamp({
  kind,
  size = 'sm',
}: {
  kind: EventNotationKind;
  size?: 'xs' | 'sm';
}) {
  const meta = NOTATION_META[kind];
  return (
    <span
      className={`inline-flex items-center font-semibold tracking-wide leading-none whitespace-nowrap shrink-0 ${
        size === 'xs' ? 'text-[11px]' : 'text-xs'
      } ${meta.accentTextClass}`}
    >
      {meta.label}
    </span>
  );
}

/**
 * Clean unboxed flow chain line: e.g. 戦争 → 同盟 → 戦争 → 会議 → 条約
 */
export function FlowKindRibbon({ kinds }: { kinds: EventNotationKind[] }) {
  if (kinds.length < 2) return null;
  return (
    <div
      aria-label="出来事の種別の流れ"
      className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[11px] leading-snug"
    >
      {kinds.map((kind, idx) => {
        const meta = NOTATION_META[kind];
        return (
          <span
            key={`${kind}-${idx}`}
            className="inline-flex items-center gap-1"
          >
            <span className={`font-medium ${meta.accentTextClass}`}>
              {meta.label}
            </span>
            {idx < kinds.length - 1 && (
              <span className="text-[#A8A29E]" aria-hidden="true">
                →
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

/**
 * War Matchup Line: clearly shows Side A vs Side B and who won without heavy nested boxes
 */
export function WarMatchupBlock({
  war,
  scopePrefix,
  compact = false,
  keyTerms,
  redSheetMode,
  revealedTermKeys,
  onToggleRevealTerm,
}: {
  war: WarMatchup;
  scopePrefix: string;
  compact?: boolean;
} & RedSheetSharedProps) {
  return (
    <div
      data-notation-block="war"
      className={
        compact
          ? 'mt-1 text-xs leading-snug text-[#44403C]'
          : 'mt-2 py-1.5 px-2.5 text-xs sm:text-[13px] bg-[#FAF5F3] rounded-md'
      }
    >
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <Swords
          className="w-3.5 h-3.5 text-[#9A3412] shrink-0"
          aria-hidden="true"
        />
        <span className="inline-flex items-center gap-1 font-semibold text-[#1C1917]">
          <RedSheetText
            text={war.sideA}
            keyTerms={keyTerms}
            enabled={redSheetMode}
            scopeKey={`${scopePrefix}-war-a`}
            revealedKeys={revealedTermKeys}
            onToggleTerm={onToggleRevealTerm}
          />
          {war.winner === 'A' && (
            <span className="inline-block px-1 py-0.5 text-[10px] font-bold leading-none bg-[#9A3412] text-[#FBF9F5] rounded-[2px]">
              勝
            </span>
          )}
        </span>

        <span className="font-mono text-[11px] font-semibold text-[#9A3412]/70">
          vs
        </span>

        <span className="inline-flex items-center gap-1 font-medium text-[#57534E]">
          <RedSheetText
            text={war.sideB}
            keyTerms={keyTerms}
            enabled={redSheetMode}
            scopeKey={`${scopePrefix}-war-b`}
            revealedKeys={revealedTermKeys}
            onToggleTerm={onToggleRevealTerm}
          />
          {war.winner === 'B' && (
            <span className="inline-block px-1 py-0.5 text-[10px] font-bold leading-none bg-[#9A3412] text-[#FBF9F5] rounded-[2px]">
              勝
            </span>
          )}
        </span>

        {war.winner === 'draw' && (
          <span className="text-[11px] text-[#78716C]">（講和）</span>
        )}
      </div>

      {war.resultNote && !compact && (
        <div className="mt-0.5 pl-5 text-xs text-[#57534E] leading-snug">
          <RedSheetText
            text={war.resultNote}
            keyTerms={keyTerms}
            enabled={redSheetMode}
            scopeKey={`${scopePrefix}-war-res`}
            revealedKeys={revealedTermKeys}
            onToggleTerm={onToggleRevealTerm}
          />
        </div>
      )}
    </div>
  );
}

/**
 * Alliance Bond Line: A ━━ B ━━ C + purpose
 */
export function AllianceBlock({
  alliance,
  scopePrefix,
  compact = false,
  keyTerms,
  redSheetMode,
  revealedTermKeys,
  onToggleRevealTerm,
}: {
  alliance: AllianceSummary;
  scopePrefix: string;
  compact?: boolean;
} & RedSheetSharedProps) {
  return (
    <div
      data-notation-block="alliance"
      className={
        compact
          ? 'mt-1 text-xs leading-snug text-[#44403C]'
          : 'mt-2 py-1.5 px-2.5 text-xs sm:text-[13px] bg-[#F3F6FA] rounded-md'
      }
    >
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <Handshake
          className="w-3.5 h-3.5 text-[#1E3A8A] shrink-0"
          aria-hidden="true"
        />
        {alliance.members.map((member, idx) => (
          <span
            key={`${member}-${idx}`}
            className="inline-flex items-center gap-1.5"
          >
            <span className="font-semibold text-[#1E3A8A]">
              <RedSheetText
                text={member}
                keyTerms={keyTerms}
                enabled={redSheetMode}
                scopeKey={`${scopePrefix}-ally-m-${idx}`}
                revealedKeys={revealedTermKeys}
                onToggleTerm={onToggleRevealTerm}
              />
            </span>
            {idx < alliance.members.length - 1 && (
              <span
                className="text-[#1E3A8A]/45 font-mono text-[10px] tracking-tighter select-none"
                aria-hidden="true"
              >
                ━━
              </span>
            )}
          </span>
        ))}
        {alliance.purpose && (
          <span className="text-xs text-[#57534E]">
            （
            <RedSheetText
              text={alliance.purpose}
              keyTerms={keyTerms}
              enabled={redSheetMode}
              scopeKey={`${scopePrefix}-ally-p`}
              revealedKeys={revealedTermKeys}
              onToggleTerm={onToggleRevealTerm}
            />
            ）
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Treaty Summary Line: Parties + Key Terms
 */
export function TreatyBlock({
  treaty,
  scopePrefix,
  compact = false,
  keyTerms,
  redSheetMode,
  revealedTermKeys,
  onToggleRevealTerm,
}: {
  treaty: TreatySummary;
  scopePrefix: string;
  compact?: boolean;
} & RedSheetSharedProps) {
  return (
    <div
      data-notation-block="treaty"
      className={
        compact
          ? 'mt-1 text-xs leading-snug text-[#44403C]'
          : 'mt-2 py-1.5 px-2.5 text-xs sm:text-[13px] bg-[#FAF6EC] rounded-md'
      }
    >
      <div className="flex items-start gap-1.5">
        <ScrollText
          className="w-3.5 h-3.5 text-[#92400E] shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 leading-snug">
          {treaty.parties && (
            <span className="font-semibold text-[#92400E] mr-2">
              <RedSheetText
                text={treaty.parties}
                keyTerms={keyTerms}
                enabled={redSheetMode}
                scopeKey={`${scopePrefix}-tr-p`}
                revealedKeys={revealedTermKeys}
                onToggleTerm={onToggleRevealTerm}
              />
            </span>
          )}
          {treaty.terms && (
            <span className="text-[#44403C]">
              <RedSheetText
                text={treaty.terms}
                keyTerms={keyTerms}
                enabled={redSheetMode}
                scopeKey={`${scopePrefix}-tr-t`}
                revealedKeys={revealedTermKeys}
                onToggleTerm={onToggleRevealTerm}
              />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Conference Summary Line: Venue + Outcome
 */
export function ConferenceBlock({
  conference,
  scopePrefix,
  compact = false,
  keyTerms,
  redSheetMode,
  revealedTermKeys,
  onToggleRevealTerm,
}: {
  conference: ConferenceSummary;
  scopePrefix: string;
  compact?: boolean;
} & RedSheetSharedProps) {
  return (
    <div
      data-notation-block="conference"
      className={
        compact
          ? 'mt-1 text-xs leading-snug text-[#44403C]'
          : 'mt-2 py-1.5 px-2.5 text-xs sm:text-[13px] bg-[#F5F2EB] rounded-md'
      }
    >
      <div className="flex items-start gap-1.5">
        <Landmark
          className="w-3.5 h-3.5 text-[#78593A] shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 leading-snug">
          {conference.venue && (
            <span className="font-semibold text-[#78593A] mr-1.5">
              {conference.venue}：
            </span>
          )}
          <span className="text-[#44403C]">
            <RedSheetText
              text={conference.outcome}
              keyTerms={keyTerms}
              enabled={redSheetMode}
              scopeKey={`${scopePrefix}-conf-o`}
              revealedKeys={revealedTermKeys}
              onToggleTerm={onToggleRevealTerm}
            />
          </span>
        </div>
      </div>
    </div>
  );
}
