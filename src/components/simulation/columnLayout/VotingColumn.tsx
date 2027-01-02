'use client';
import { Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import {
  AtRandomGroup,
  ContinueToTelevoteButton,
  EdgeProgress,
  JuryTogetherButton,
  PresentRow,
  RandomSplitButton,
  SkipParadeButton,
  SpeedSlider,
} from './controls';
import {
  ChoiceAndPresent,
  useQualifierChoice,
} from './QualifierChoiceControls';
import { useSimViewStore } from './simViewStore';
import TelevoteEntry from './TelevoteEntry';
import { useRoundProgress } from './useRoundProgress';
import { useVoterInfo, VoterInfo } from './useVoterInfo';
import VoterWindow from './VoterWindow';
import { VoterLine } from './VotingSheet';

import Button from '@/components/common/Button';
import VotingPointsInfo from '@/components/controlsPanel/VotingPointsInfo';
import { useIsFirstShow } from '@/firstVisit/useFirstShow';
import { useTouchDevice } from '@/hooks/useTouchDevice';
import { useLowerPointsListStore } from '@/lowerPoints/store';
import { useResultsStore } from '@/resultsSoFar/store';
import { useGeneralStore } from '@/state/generalStore';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

/**
 * "Choose a country to give 7 points": the one thing on screen that says the
 * board's rows are what you tap. Only until points were first given that
 * way on this device (`boardTapped`), and never in the televote, where the
 * window names the country and the field says what to type.
 */
export const VotingHint = ({
  voter,
  className = '',
  keepsLine = false,
  onPresent,
}: {
  voter: VoterInfo;
  className?: string;
  /**
   * Phones: a screen in the board's place hides the words but keeps their
   * line. The sheet's height is the board's space, so a sheet that shrank
   * with every list had the board fitted again twice per vote.
   */
  keepsLine?: boolean;
  /** Where Present isn't on screen (the sheet): the first hint brings it. */
  onPresent?: () => void;
}) => {
  const tFirst = useTranslations('firstVisit');
  const isTouch = useTouchDevice();
  const isFirstShow = useIsFirstShow();
  const t = useTranslations('simulation');
  const hideVotingHints = useGeneralStore(
    (state) => state.settings.hideVotingHints,
  );
  const boardTapped = useSimViewStore((state) => state.boardTapped);
  // Nothing to choose while a screen has the board's place.
  const isListOpen = useLowerPointsListStore((state) => state.list !== null);
  const isResultsOpen = useResultsStore((state) => state.open !== null);

  const isAway = isListOpen || isResultsOpen;
  // `invisible` also takes it from screen readers.
  const awayClass = isAway ? 'invisible' : '';

  if (
    hideVotingHints ||
    boardTapped ||
    (isAway && !keepsLine) ||
    voter.phase === 'televote'
  ) {
    return null;
  }

  // A new fan's first show says the other way to go on too
  // (docs/first-visit.md §5).
  if (isFirstShow) {
    const hint = tFirst(isTouch ? 'hintTap' : 'hintClick', {
      points: voter.points ?? 1,
      present: t('view.present'),
    });

    return onPresent ? (
      <div className={`flex items-center gap-3 ${awayClass}`}>
        <p className="min-w-0 flex-1 text-[14px] font-bold leading-[1.35] text-white">
          {hint}
        </p>
        <Button
          variant="surface"
          size="md"
          className="flex-none"
          Icon={<Play className="size-4" fill="currentColor" />}
          onClick={onPresent}
        >
          {t('view.present')}
        </Button>
      </div>
    ) : (
      <p
        className={`text-[15px] font-semibold leading-snug text-white ${awayClass}`}
      >
        {hint}
      </p>
    );
  }

  return (
    <p
      className={`text-[15px] font-semibold leading-snug text-white ${className} ${awayClass}`}
    >
      {t('chooseCountryToGivePoints', { count: voter.points })}
    </p>
  );
};

/** The theme's own jury points strip (`VotingPointsInfo`), unchanged. */
export const ThemePointsStrip = ({ activeIndex }: { activeIndex?: number }) => {
  const { isJuryPointsPanelRounded, juryActivePointsUnderline } =
    useThemeSpecifics();

  return (
    <div className="[&>div]:!mt-0">
      <VotingPointsInfo
        activeIndex={activeIndex}
        juryActivePointsUnderline={juryActivePointsUnderline}
        isRounded={isJuryPointsPanelRounded}
      />
    </div>
  );
};

/**
 * The window shows the flag in a flag's own shape (3:2), as wide as the
 * column. When the column is held to the board's height or the screen it
 * gives way first, down to 2:1 (the flag cropped a little), so the controls
 * never scroll. `useColumnFit` counts on that minimum, and takes `--sim-give`
 * more on a short screen while "Just pick the 10 qualifiers" is there.
 */
export const WINDOW_FRAME_CLASS = 'min-h-0 shrink';
export const WINDOW_CLASS =
  'aspect-[3/2] min-h-[calc(var(--sim-col-w,360px)/2-var(--sim-give,0px))] shrink';

/** Marks the column's fixed-height parts for `useColumnFit`. */
export const COLUMN_PART = { 'data-col-part': '' };

/**
 * Desktop: the spokesperson column next to the board. The voter's window on
 * top, the controls under it, Present (Pause while presenting) pinned at the
 * bottom; the space between takes whatever height the column has to spare.
 *
 * Compact (a phone on its side): the window gives way to the sheet's voter
 * line and the round's progress runs along the top edge, so the controls fit
 * the short column; whatever still doesn't fit scrolls.
 */
const VotingColumn = ({
  isPresenting,
  compact = false,
}: {
  isPresenting: boolean;
  compact?: boolean;
}) => {
  const voter = useVoterInfo();
  const progress = useRoundProgress(voter);
  const presentationModeEnabled = useGeneralStore(
    (state) => state.settings.presentationModeEnabled,
  );
  const animateTelevotePoints = useGeneralStore(
    (state) => state.settings.animateTelevotePoints,
  );

  const hasChoice = useQualifierChoice() !== null;

  let controls: React.ReactNode = null;
  let footer: React.ReactNode = null;

  if (voter.phase === 'parade') {
    // Nobody votes yet (docs/flag-parade.md).
    controls = <SkipParadeButton />;
    footer = (isPresenting || presentationModeEnabled) && (
      <>
        {isPresenting && <SpeedSlider />}
        <div className="h-px bg-hair" />
        <PresentRow isPresenting={isPresenting} />
      </>
    );
  } else if (isPresenting) {
    // Read-only during a presentation: which value is next.
    controls = voter.atStop ? (
      <ContinueToTelevoteButton quiet className="w-full" />
    ) : (
      voter.phase === 'jury' && !voter.together && <ThemePointsStrip />
    );
    footer = (
      <>
        <SpeedSlider />
        <div className="h-px bg-hair" />
        <PresentRow
          isPresenting
          withOptions={voter.phase === 'jury' || animateTelevotePoints}
        />
      </>
    );
  } else if (voter.atStop) {
    // Every jury has voted: the televote waits for this.
    footer = <ContinueToTelevoteButton className="w-full" />;
  } else if (voter.together) {
    // All at once (docs/jurors.md): the whole jury is one button.
    controls = <JuryTogetherButton className="w-full" />;
    footer = (presentationModeEnabled || hasChoice) && (
      <ChoiceAndPresent withPresent={presentationModeEnabled} />
    );
  } else {
    controls = (
      <>
        <VotingHint
          voter={voter}
          className={compact ? '!text-[13px] -mb-1 text-white/80' : ''}
        />
        {voter.phase === 'jury' ? (
          <ThemePointsStrip />
        ) : (
          <TelevoteEntry autoFocus={!compact} stacked={compact} />
        )}
        {compact ? (
          // The narrow column: one-tap Random, every scope on its chevron
          // (as in the stripe).
          <RandomSplitButton voter={voter} stretch />
        ) : (
          <AtRandomGroup voter={voter} />
        )}
      </>
    );
    footer = (presentationModeEnabled || hasChoice) && (
      <ChoiceAndPresent withPresent={presentationModeEnabled} />
    );
  }

  if (compact) {
    return (
      <aside
        aria-label={voter.country?.name}
        className="dp-sim-panel relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-[16px]"
      >
        <EdgeProgress progress={progress} inset={16} />
        <div className="flex flex-none flex-col gap-2.5 px-3 pb-3 pt-3">
          <VoterLine voter={voter} />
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
      aria-label={voter.country?.name}
      className="dp-sim-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-[16px]"
    >
      <VoterWindow
        voter={voter}
        className={WINDOW_FRAME_CLASS}
        windowClassName={WINDOW_CLASS}
      />
      {controls && (
        <div {...COLUMN_PART} className="flex flex-none flex-col gap-3.5 p-4">
          {controls}
        </div>
      )}
      <div className="min-h-4 flex-1" />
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

export default VotingColumn;
