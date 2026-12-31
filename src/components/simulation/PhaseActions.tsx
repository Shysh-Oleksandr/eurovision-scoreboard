'use client';
import { ArrowRightIcon, ChartBar, SlidersHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import dynamic from 'next/dynamic';

import { useNextEventName } from '../../hooks/useNextEventName';
import { useScoreboardStore } from '../../state/scoreboardStore';
import Button from '../common/Button';
import Select from '../common/Select';

import { useContinueToNextPhase } from './hooks/useContinueToNextPhase';

import { useShortcut } from '@/shortcuts/registry';

const FinalStatsModal = dynamic(() => import('./finalStats/FinalStatsModal'), {
  ssr: false,
});

interface PhaseActionsProps {
  /**
   * While the final reveal is still on screen: back to the board. Picking a
   * stage or the non-qualifiers calls it too, so the board shows the change.
   */
  onBackToScoreboard?: () => void;
}

export const PhaseActions = ({ onBackToScoreboard }: PhaseActionsProps) => {
  const t = useTranslations('simulation.phaseActions');
  const winnerCountry = useScoreboardStore((state) => state.winnerCountry);
  const showAllParticipants = useScoreboardStore(
    (state) => state.showAllParticipants,
  );
  const getCurrentStage = useScoreboardStore((state) => state.getCurrentStage);
  const toggleShowAllParticipants = useScoreboardStore(
    (state) => state.toggleShowAllParticipants,
  );
  const eventStages = useScoreboardStore((state) => state.eventStages);
  const viewedStageId = useScoreboardStore((state) => state.viewedStageId);
  const setViewedStageId = useScoreboardStore(
    (state) => state.setViewedStageId,
  );

  const [showFinalStatsModal, setShowFinalStatsModal] = useState(false);
  const [isFinalStatsModalLoaded, setIsFinalStatsModalLoaded] = useState(false);

  const { nextPhase } = useNextEventName();

  const {
    isOver: isVotingOver,
    isLastStage,
    id: currentStageId,
  } = getCurrentStage() || {};

  const viewedStage =
    eventStages.find((s) => s.id === viewedStageId) || getCurrentStage();

  const isAnotherStageDisplayed = viewedStageId !== currentStageId;

  const hasWinner = !!winnerCountry;

  const isSFAndGFEventOver =
    eventStages.length > 1 && isVotingOver && isLastStage && hasWinner;

  useEffect(() => {
    if (isSFAndGFEventOver && !viewedStageId) {
      setViewedStageId(getCurrentStage()?.id ?? '');
    }
  }, [isSFAndGFEventOver, getCurrentStage, setViewedStageId, viewedStageId]);

  const { handleContinue, openStageSetup } = useContinueToNextPhase();
  const isRealShow = useScoreboardStore((state) => state.realShow !== null);
  const tFirst = useTranslations('firstVisit');

  useShortcut('stats', () => setShowFinalStatsModal(true), !!isVotingOver);
  useShortcut(
    'continue',
    () => (onBackToScoreboard ? onBackToScoreboard() : handleContinue()),
    !!onBackToScoreboard || (!!isVotingOver && !isLastStage),
  );

  if (!isVotingOver && !isSFAndGFEventOver) {
    return null;
  }

  return (
    <>
      {(showFinalStatsModal || isFinalStatsModalLoaded) && (
        <FinalStatsModal
          isOpen={showFinalStatsModal}
          onClose={() => setShowFinalStatsModal(false)}
          onLoaded={() => setIsFinalStatsModalLoaded(true)}
        />
      )}

      <div className="flex gap-2 lg:mb-3 md:mb-2 pt-1 sm:pt-0 md:mt-0 min-h-12 whitespace-nowrap w-full overflow-x-auto sm:overflow-x-visible">
        {isVotingOver && (
          <Button
            variant="tertiary"
            onClick={() => setShowFinalStatsModal(true)}
            className="ml-auto xs:!px-4"
            Icon={<ChartBar className="w-5 h-5" />}
          >
            {t('viewStats')}
          </Button>
        )}

        {isSFAndGFEventOver && !isAnotherStageDisplayed && (
          <Button
            variant="primary"
            onClick={() => {
              toggleShowAllParticipants();
              onBackToScoreboard?.();
            }}
          >
            {showAllParticipants ? (
              t('finalistsOnly')
            ) : (
              <>
                {t('showNQs', { nonQualifiersLabel: '' })}{' '}
                <span className="normal-case">NQs</span>
              </>
            )}
          </Button>
        )}
        {isSFAndGFEventOver && (
          <Select
            id="eventStage"
            value={viewedStage?.id ?? ''}
            onChange={(e) => {
              if (showAllParticipants) {
                toggleShowAllParticipants();
              }
              setViewedStageId(
                eventStages.find((stage) => stage.id === e.target.value)!.id,
              );
              onBackToScoreboard?.();
            }}
            aria-label={t('selectEventStage')}
            options={eventStages.map((stage) => ({
              value: stage.id,
              label: stage.name,
            }))}
            className="py-2.5 sm:px-4 px-3 sm:min-w-[150px] font-medium bg-primary-800 bg-gradient-to-bl from-[20%] from-primary-900 to-primary-800/60 lg:text-base text-sm hover:bg-primary-700"
            arrowClassName="!w-6 !h-6"
          >
            <span className="flex-1">{viewedStage?.name ?? ''}</span>
          </Select>
        )}
        {isVotingOver && !isLastStage && !isRealShow && (
          <Button
            variant="tertiary"
            title={tFirst('setUpFirst', { stage: nextPhase ?? '' })}
            Icon={<SlidersHorizontal className="w-5 h-5" />}
            onClick={openStageSetup}
          />
        )}
        {isVotingOver && !isLastStage && (
          <Button
            variant="primary"
            onClick={handleContinue}
            snowCap="classic-continue"
            animatedBorder
            className="!flex flex-row-reverse"
            Icon={<ArrowRightIcon className="w-5 h-5" />}
          >
            {t('continueTo', { nextPhase: nextPhase ?? '' })}
          </Button>
        )}
      </div>
    </>
  );
};
