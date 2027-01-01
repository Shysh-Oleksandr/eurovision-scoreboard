'use client';
import { ListChecks, Play, Undo2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef } from 'react';

import { useShallow } from 'zustand/shallow';

import { PresentRow } from './controls';
import {
  getQualifierChoice,
  isStageUntouched,
  switchQualifierChoice,
} from './qualifierChoice';
import { useSimViewStore } from './simViewStore';

import Button from '@/components/common/Button';
import { useFlagParadeStore } from '@/flagParade/store';
import { getTotalQualifiersAmount } from '@/helpers/qualifierTargetResolution';
import { useTouchDevice } from '@/hooks/useTouchDevice';
import { useLowerPointsListStore } from '@/lowerPoints/store';
import { useResultsStore } from '@/resultsSoFar/store';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { useVoteIntroStore } from '@/voteIntro/store';

/** The button (46px) and the gap to Present under it. */
export const CHOICE_SLOT_HEIGHT = 60;

/** Which way the stage can switch right now; null while the vote is busy. */
export const useQualifierChoice = () => {
  const general = useGeneralStore(
    useShallow((state) => ({
      settings: state.settings,
      pointsSystem: state.pointsSystem,
      televotePointsSystem: state.televotePointsSystem,
    })),
  );
  const choice = useScoreboardStore((state) =>
    getQualifierChoice(state, general),
  );
  // A vote has begun, though none of its points are on the board yet.
  const isListOpen = useLowerPointsListStore((state) => state.list !== null);
  const isResultsOpen = useResultsStore((state) => state.open !== null);
  const isIntroOpen = useVoteIntroStore((state) => state.intro !== null);
  const isParade = useFlagParadeStore((state) => state.parade !== null);

  return isListOpen || isResultsOpen || isIntroOpen || isParade ? null : choice;
};

// A press replaces the whole column or sheet: the button that takes this
// one's place gets the focus it had.
let movesFocus = false;

const ChoiceButton = ({
  choice,
  className = '',
  keepsFocus = false,
  onPress,
}: {
  choice: 'pick' | 'give';
  className?: string;
  /** The other way's button comes in the same place. */
  keepsFocus?: boolean;
  onPress?: () => void;
}) => {
  const t = useTranslations('simulation.qualifierChoice');
  const count = useScoreboardStore((state) =>
    getTotalQualifiersAmount(state.getCurrentStage()?.qualifiesTo),
  );
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!keepsFocus || !movesFocus) return;

    movesFocus = false;
    ref.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [keepsFocus]);

  const Icon = choice === 'pick' ? ListChecks : Undo2;

  return (
    <div ref={ref} className={`flex ${className}`}>
      <Button
        variant="surface"
        size="lg"
        className="min-w-0 flex-1 justify-center !px-2.5 !leading-[1.15]"
        Icon={<Icon className="size-[18px] shrink-0" />}
        onClick={() => {
          movesFocus = keepsFocus;
          onPress?.();
          switchQualifierChoice(choice);
        }}
      >
        {choice === 'pick' ? t('pick', { count }) : t('give')}
      </Button>
    </div>
  );
};

/**
 * The column: above Present. Once the button goes, its place stays empty for
 * the rest of the stage, as far as the screen has room (`useColumnFit` sets
 * `--sim-hold`), so Present doesn't jump at the first point.
 */
const QualifierChoiceSlot = ({
  gap,
}: {
  /** Present follows. */
  gap: boolean;
}) => {
  const choice = useQualifierChoice();
  const stageId = useScoreboardStore((state) => state.currentStageId);
  const offeredStage = useRef<string | null>(null);

  useEffect(() => {
    if (choice) offeredStage.current = stageId;
  }, [choice, stageId]);

  if (choice) {
    return (
      <div
        data-col-slot="button"
        style={{ height: gap ? CHOICE_SLOT_HEIGHT : undefined }}
      >
        <ChoiceButton choice={choice} keepsFocus />
      </div>
    );
  }

  return offeredStage.current && offeredStage.current === stageId ? (
    <div
      data-col-slot="held"
      aria-hidden="true"
      style={{ height: 'var(--sim-hold, 0px)' }}
    />
  ) : null;
};

/** The columns' footer while voting by hand: the choice, then Present. */
export const ChoiceAndPresent = ({
  withChoice = true,
  withPresent,
}: {
  withChoice?: boolean;
  withPresent: boolean;
}) => (
  <>
    <div className="h-px bg-hair" />
    <div>
      {withChoice && <QualifierChoiceSlot gap={withPresent} />}
      {withPresent && <PresentRow />}
    </div>
  </>
);

/**
 * Phones: whether the closed sheet has the button. Only until one semi-final
 * has started with it there: the row takes the board's space, and the rows
 * grow back at the first point.
 */
export const useChoiceInPeek = (isPresenting: boolean) => {
  const choice = useQualifierChoice();
  const wasSeen = useSimViewStore((state) => state.qualifierChoiceSeen);
  const hideVotingHints = useGeneralStore(
    (state) => state.settings.hideVotingHints,
  );
  const hasStarted = useScoreboardStore((state) => {
    const stage = state.getCurrentStage();

    return !!stage && !isStageUntouched(stage, state);
  });
  const inPeek = !!choice && !wasSeen && !hideVotingHints && !isPresenting;
  const wasInPeek = useRef(false);

  useEffect(() => {
    if (inPeek) wasInPeek.current = true;
    else if (wasInPeek.current && (hasStarted || isPresenting)) {
      useSimViewStore.getState().setQualifierChoiceSeen();
    }
  }, [inPeek, hasStarted, isPresenting]);

  return inPeek;
};

/** The closed sheet's row: what a tap does, then the two other ways on. */
export const QualifierChoicePeek = ({
  points,
  onPresent,
}: {
  /** The points a tapped row gets; none where rows aren't tapped for points. */
  points?: number;
  onPresent?: () => void;
}) => {
  const t = useTranslations('simulation');
  const isTouch = useTouchDevice();
  const choice = useQualifierChoice();
  const boardTapped = useSimViewStore((state) => state.boardTapped);

  if (!choice) return null;

  let line: string | null = null;

  if (!boardTapped) {
    if (choice === 'give') line = t('chooseCountryToQualify');
    else if (points) {
      line = t(`qualifierChoice.${isTouch ? 'orTap' : 'orClick'}`, { points });
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {line && (
        <p className="text-[14px] font-bold leading-[1.35] text-white">
          {line}
        </p>
      )}
      <div className="flex gap-2">
        <ChoiceButton choice={choice} className="min-w-0 flex-1" keepsFocus />
        {onPresent && (
          <Button
            variant="surface"
            size="lg"
            className="flex-none"
            Icon={<Play className="size-4" fill="currentColor" />}
            onClick={onPresent}
          >
            {t('view.present')}
          </Button>
        )}
      </div>
    </div>
  );
};

/** The pulled-up sheet, above Present, once the closed one doesn't have it. */
export const QualifierChoiceInSheet = ({
  hidden,
  onPress,
}: {
  hidden: boolean;
  onPress: () => void;
}) => {
  const choice = useQualifierChoice();

  return choice && !hidden ? (
    <ChoiceButton choice={choice} onPress={onPress} />
  ) : null;
};

/**
 * A phone on its side, picking: under the hint. Above Present it would be
 * past the end of the short column, which scrolls.
 */
export const QualifierChoiceInline = () => {
  const choice = useQualifierChoice();

  return choice ? <ChoiceButton choice={choice} keepsFocus /> : null;
};
