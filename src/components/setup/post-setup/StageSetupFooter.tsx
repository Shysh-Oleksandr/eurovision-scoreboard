'use client';
import { ArrowRight, ChevronDown, SkipForward } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef, useState } from 'react';

import { PlayIcon } from '@/assets/icons/PlayIcon';
import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import type { QuickResultScope } from '@/state/quickResultStore';

interface StageSetupFooterProps {
  stageName: string;
  entries: number;
  voters: number;
  votingModeLabel: string;
  onCancel: () => void;
  onStart: () => void;
  startDisabled: boolean;
  /** Predefined votes are on: the votes window comes before the show. */
  votesNext?: boolean;
  /** Quick result (seasons spec §5); absent where there is none. */
  onQuickResult?: (scope: QuickResultScope) => void;
  /** The stage after this one, when there is one: Quick result then offers a choice. */
  nextStageName?: string;
}

/**
 * The last look before the show: on the left the stage read back in one
 * line ("15 entries, 17 voters" and the voting mode), then a quiet Cancel,
 * Quick result and Start, the one filled button. Phones keep Quick result
 * as an icon and Start, under the thumb; × at the top closes.
 */
const StageSetupFooter: React.FC<StageSetupFooterProps> = ({
  stageName,
  entries,
  voters,
  votingModeLabel,
  onCancel,
  onStart,
  startDisabled,
  votesNext = false,
  onQuickResult,
  nextStageName,
}) => {
  const t = useTranslations('setup');
  const tCommon = useTranslations('common');
  const tQuick = useTranslations('quickResult');
  const quickRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // On the last stage there's nothing to choose: one tap.
  const hasChoice = !!nextStageName;
  const quickItems: AnchoredMenuEntry[] = onQuickResult
    ? [
        {
          label: tQuick('thisStage'),
          description: tQuick('freshHint'),
          icon: <SkipForward className="size-[18px]" />,
          onClick: () => onQuickResult('stage'),
        },
        {
          label: tQuick('wholeContest'),
          description: tQuick('wholeContestHint'),
          icon: <SkipForward className="size-[18px]" />,
          onClick: () => onQuickResult('contest'),
        },
      ]
    : [];

  return (
    <div className="dp-ss-foot flex flex-none items-center gap-2.5 px-3.5 pb-[calc(10px+var(--modal-safe-bottom,0px))] pt-2.5 2cols:px-5">
      <p className="hidden min-w-0 flex-1 truncate text-[13.5px] font-bold text-white/70 2cols:block">
        <span className="text-white">
          {t('stageSetup.recap', { entries, voters })}
        </span>
        <span aria-hidden="true" className="dp-ss-recap-sep" />
        {votingModeLabel}
      </p>
      <div className="hidden flex-none 2cols:block">
        <Button
          variant="surface"
          size="lg"
          className="dp-act--quiet px-4"
          onClick={onCancel}
        >
          {tCommon('cancel')}
        </Button>
      </div>
      {onQuickResult && (
        <div ref={quickRef} className="flex-none">
          <Button
            variant="surface"
            size="lg"
            title={tQuick('button')}
            aria-label={tQuick('button')}
            aria-haspopup={hasChoice ? 'menu' : undefined}
            aria-expanded={hasChoice ? menuOpen : undefined}
            className={`!w-[50px] justify-center !gap-0 !px-0 2cols:!w-auto 2cols:!gap-2 2cols:!px-4 ${
              menuOpen ? 'is-on' : ''
            }`}
            disabled={startDisabled}
            Icon={<SkipForward className="size-[18px]" />}
            onClick={() =>
              hasChoice ? setMenuOpen((open) => !open) : onQuickResult('stage')
            }
          >
            <span className="hidden items-center gap-1.5 2cols:flex">
              {tQuick('button')}
              {hasChoice && <ChevronDown className="size-4 text-white/70" />}
            </span>
          </Button>
          <AnchoredMenu
            open={menuOpen}
            anchor={
              (quickRef.current?.firstElementChild as HTMLElement) ?? null
            }
            onClose={() => setMenuOpen(false)}
            items={quickItems}
            placement="top-end"
            minWidth={300}
            ariaLabel={tQuick('button')}
          />
        </div>
      )}
      <Button
        variant="cta"
        size="lg"
        snowCap="stage-start"
        className="dp-ss-start min-w-0 flex-1 justify-center gap-2 !uppercase !font-bold 2cols:flex-[0_1_360px]"
        onClick={onStart}
        disabled={startDisabled}
        Icon={
          votesNext ? (
            <ArrowRight className="size-[18px] flex-none" />
          ) : (
            <PlayIcon className="size-4 flex-none" />
          )
        }
        shortcut="startStage"
      >
        <span className="truncate">
          {votesNext
            ? t('stageSetup.nextVotes')
            : t('eventStageModal.startStage', { stageName })}
        </span>
      </Button>
    </div>
  );
};

export default StageSetupFooter;
