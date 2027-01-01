'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import { EdgeProgress, PresentRow, SpeedSlider } from '../controls';
import {
  ChoiceAndPresent,
  useQualifierChoice,
} from '../QualifierChoiceControls';
import { COLUMN_PART, WINDOW_CLASS, WINDOW_FRAME_CLASS } from '../VotingColumn';

import {
  ScaleFinishButton,
  ScaleFinishNote,
  ScaleHint,
  ScaleLeaders,
  ScaleLine,
  ScalePointsStrip,
  ScaleRandomGroup,
  ScaleRandomSplitButton,
  ScaleWindow,
  useScaleProgress,
} from './ScaleParts';
import { useScaleReveal } from './ScaleRevealContext';

import { useGeneralStore } from '@/state/generalStore';

/**
 * Desktop, the scale countdown: the spokesperson column with the value in the
 * window while every jury gives it, and the leaders in the free space between
 * the controls and Present. After the last 12 the filled button moves the
 * show on. Compact (a phone on its side): one line for the window, no list.
 */
const ScaleColumn = ({
  isPresenting,
  compact,
}: {
  isPresenting: boolean;
  compact: boolean;
}) => {
  const t = useTranslations('simulation.view');
  const { isAwaitingFinish } = useScaleReveal();
  const progress = useScaleProgress();
  const hasChoice = useQualifierChoice() !== null;
  const presentationModeEnabled = useGeneralStore(
    (state) => state.settings.presentationModeEnabled,
  );

  let controls: React.ReactNode;
  let footer: React.ReactNode = null;

  if (isAwaitingFinish) controls = <ScaleFinishNote />;
  else if (isPresenting) controls = <ScalePointsStrip />;
  else {
    controls = (
      <>
        <ScaleHint compact={compact} />
        <ScalePointsStrip />
        {compact ? <ScaleRandomSplitButton stretch /> : <ScaleRandomGroup />}
      </>
    );
  }

  if (isPresenting) {
    footer = (
      <>
        <SpeedSlider />
        <div className="h-px bg-hair" />
        <PresentRow isPresenting />
      </>
    );
  } else if (isAwaitingFinish) {
    footer = (
      <>
        <div className="h-px bg-hair" />
        <ScaleFinishButton className="w-full" />
      </>
    );
  } else if (presentationModeEnabled || hasChoice) {
    footer = <ChoiceAndPresent withPresent={presentationModeEnabled} />;
  }

  if (compact) {
    return (
      <aside
        aria-label={t('votingControls')}
        className="dp-sim-panel relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-[16px]"
      >
        <EdgeProgress progress={progress} inset={16} />
        <div className="flex flex-none flex-col gap-2.5 px-3 pb-3 pt-3">
          <ScaleLine />
          {controls}
        </div>
        <div className="min-h-1 flex-1" />
        {footer && (
          <div className="flex flex-none flex-col gap-2.5 px-3 pb-3">
            {footer}
          </div>
        )}
      </aside>
    );
  }

  return (
    <aside
      aria-label={t('votingControls')}
      className="dp-sim-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-[16px]"
    >
      <ScaleWindow
        className={WINDOW_FRAME_CLASS}
        windowClassName={WINDOW_CLASS}
      />
      <div {...COLUMN_PART} className="flex flex-none flex-col gap-3.5 p-4">
        {controls}
      </div>
      <ScaleLeaders className="mx-4 mb-3 min-h-1 flex-1" />
      {footer && (
        <div
          {...COLUMN_PART}
          className="flex flex-none flex-col gap-3.5 px-4 pb-4"
        >
          {footer}
        </div>
      )}
    </aside>
  );
};

export default ScaleColumn;
