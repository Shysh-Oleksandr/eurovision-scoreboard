import { useTranslations } from 'next-intl';
import React, { useRef } from 'react';

import { PlayIcon } from '@/assets/icons/PlayIcon';
import Button from '@/components/common/Button';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';

type Props = {
  stageName: string;
  /** Voters, how many gave everything they owe, and who didn't. */
  progress: { total: number; complete: number; missing: string[] };
  /** Whether there are any votes at all. */
  isEmpty: boolean;
  onFill: () => void;
  onClose: () => void;
  onStart: () => void;
};

/** How many voters are named before the rest are counted. */
const MAX_NAMES = 3;

const STEPS = [
  { foot: 'names' },
  { foot: 'short' },
  { foot: 'stacked' },
] as const;

/**
 * Where the votes stand, then Start: it stays off until every voter gave all
 * their points, and the line beside it says who is missing and offers to fill
 * the rest in.
 */
export const VotingFooter: React.FC<Props> = ({
  stageName,
  progress: { total, complete, missing },
  isEmpty,
  onFill,
  onClose,
  onStart,
}) => {
  const t = useTranslations('setup');
  const tVotes = useTranslations('setup.votingPredefinition');
  const tCommon = useTranslations('common');
  const ref = useRef<HTMLDivElement>(null);
  const step = useFitStep(ref, STEPS);
  const canStart = total > 0 && missing.length === 0;
  const names =
    missing.slice(0, MAX_NAMES).join(', ') +
    (missing.length > MAX_NAMES ? `, +${missing.length - MAX_NAMES}` : '');

  return (
    <div className="dp-ss-foot dp-vp-footbox">
      <div
        ref={ref}
        className="dp-vp-foot"
        data-ready={canStart}
        {...fitStepAttributes(STEPS[step])}
      >
        <p className="dp-vp-status">
          <span className="text-white">
            {isEmpty
              ? tVotes('statusEmpty')
              : tVotes('statusVotes', { complete, total })}
          </span>
          {!isEmpty && !canStart && (
            <>
              <span aria-hidden="true" className="dp-ss-recap-sep" />
              <span className="dp-vp-status-names" title={missing.join(', ')}>
                {tVotes('statusMissing', { voters: names })}
              </span>
              <button type="button" onClick={onFill} className="dp-ss-undo">
                {tVotes('randomizeFill')}
              </button>
            </>
          )}
        </p>
        <div className="hidden flex-none 2cols:block">
          <Button variant="quiet" size="lg" className="px-4" onClick={onClose}>
            {tCommon('close')}
          </Button>
        </div>
        <Button
          variant="cta"
          size="lg"
          snowCap="stage-start"
          className="dp-ss-start min-w-0 flex-1 justify-center gap-2 !uppercase !font-bold 2cols:flex-[0_1_360px]"
          onClick={onStart}
          disabled={!canStart}
          Icon={<PlayIcon className="size-4 flex-none" />}
          shortcut="startStage"
        >
          <span className="truncate">
            {t('eventStageModal.startStage', { stageName })}
          </span>
        </Button>
      </div>
    </div>
  );
};

export default VotingFooter;
