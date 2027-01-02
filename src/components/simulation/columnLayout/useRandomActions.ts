import { useTranslations } from 'next-intl';
import { useCallback, useMemo } from 'react';

import { useShallow } from 'zustand/shallow';

import { useSimViewStore } from './simViewStore';
import { VoterInfo } from './useVoterInfo';

import {
  giveWholeVoteListFirst,
  skipLowerPointsList,
} from '@/lowerPoints/store';
import { giveWithResults, skipResults } from '@/resultsSoFar/store';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { openVoteIntro, skipVoteIntro } from '@/voteIntro/store';

/** A screen in the board's place goes on a press. True if one was up. */
const closeScreen = () =>
  skipVoteIntro() || skipLowerPointsList() || skipResults();

export interface RandomAction {
  id: 'next' | 'voter' | 'all';
  label: string;
  /** Second line under the label, e.g. "whole vote" under the voter's name. */
  detail?: string;
  run: () => void;
}

/**
 * The "At random" group: each action names what gets randomised instead of
 * the old Random / Vote randomly / Finish randomly trio. Jury: the next value,
 * the current voter's whole vote, every remaining jury. Televote: this
 * country's points, every remaining country.
 *
 * Running a jury scope (next value or whole vote) also makes it the one-tap
 * Random's scope (`useQuickRandomAction`).
 */
export const useRandomActions = (voter: VoterInfo): RandomAction[] => {
  const t = useTranslations('simulation.view');

  const juryPointsReveal = useGeneralStore(
    (state) => state.settings.juryPointsReveal,
  );
  const {
    finishJuryVotingRandomly,
    finishTelevoteVotingRandomly,
    giveRandomJuryPoints,
    givePredefinedJuryPoint,
    givePredefinedJuryPointsGrouped,
    givePredefinedTelevotePoints,
  } = useScoreboardStore(
    useShallow((state) => ({
      finishJuryVotingRandomly: state.finishJuryVotingRandomly,
      finishTelevoteVotingRandomly: state.finishTelevoteVotingRandomly,
      giveRandomJuryPoints: state.giveRandomJuryPoints,
      givePredefinedJuryPoint: state.givePredefinedJuryPoint,
      givePredefinedJuryPointsGrouped: state.givePredefinedJuryPointsGrouped,
      givePredefinedTelevotePoints: state.givePredefinedTelevotePoints,
    })),
  );

  const setQuickRandom = useSimViewStore((state) => state.setQuickRandom);
  const isJury = voter.phase === 'jury';

  const finishAll = useCallback(() => {
    if (isJury) finishJuryVotingRandomly();
    else finishTelevoteVotingRandomly();
  }, [isJury, finishJuryVotingRandomly, finishTelevoteVotingRandomly]);

  return useMemo(() => {
    // All at once (docs/jurors.md): every scope gives the whole jury.
    if (isJury && voter.together) {
      const together = () => finishJuryVotingRandomly({ together: true });
      const label = t('wholeJury');

      return [
        { id: 'next', label, run: together },
        { id: 'all', label, run: together },
      ];
    }

    if (isJury) {
      return [
        {
          id: 'next',
          label: t('pointsCount', { count: voter.points }),
          run: () => {
            setQuickRandom('next');
            // With a screen in the board's place, Random only closes it.
            if (closeScreen()) return;
            givePredefinedJuryPoint();
          },
        },
        {
          id: 'voter',
          label: voter.country?.name ?? t('thisVote'),
          detail: t('wholeVote'),
          run: () => {
            setQuickRandom('voter');

            if (closeScreen()) return;

            const giveVote = () => {
              if (juryPointsReveal === 'list') {
                giveWholeVoteListFirst();

                return;
              }
              giveWithResults(() => {
                if (juryPointsReveal === 'grouped') {
                  givePredefinedJuryPointsGrouped();
                } else giveRandomJuryPoints();
              });
            };

            // One press is one vote, its intro included.
            if (
              !openVoteIntro({
                stepMs: null,
                onEnd: (done) => done && giveVote(),
              })
            ) {
              giveVote();
            }
          },
        },
        {
          id: 'all',
          label: voter.isCombined
            ? t('allVoters')
            : voter.isTelevote
            ? t('allTelevotes')
            : t('allJuries'),
          run: finishAll,
        },
      ];
    }

    return [
      {
        id: 'next',
        label:
          voter.phase === 'reveal'
            ? t('pointsCount', { count: voter.points })
            : voter.country?.name ?? t('thisCountry'),
        run: () => {
          // Who can still win is up: Random only closes it.
          if (closeScreen()) return;
          givePredefinedTelevotePoints();
        },
      },
      { id: 'all', label: t('allCountries'), run: finishAll },
    ];
  }, [
    isJury,
    t,
    voter.points,
    voter.country?.name,
    voter.isCombined,
    voter.isTelevote,
    voter.phase,
    voter.together,
    finishJuryVotingRandomly,
    setQuickRandom,
    givePredefinedJuryPoint,
    juryPointsReveal,
    givePredefinedJuryPointsGrouped,
    giveRandomJuryPoints,
    givePredefinedTelevotePoints,
    finishAll,
  ]);
};

/**
 * The one-tap Random (the stripe's split button, the sheet's peek): in a jury
 * round the scope last picked, the next value by default; in the televote
 * this country's points. `isWholeVote` asks for the "whole vote" subtitle.
 */
export const useQuickRandomAction = (voter: VoterInfo) => {
  const actions = useRandomActions(voter);
  const quickRandom = useSimViewStore((state) => state.quickRandom);
  const isWholeVote = voter.phase === 'jury' && quickRandom === 'voter';
  const quick =
    actions.find((action) => action.id === (isWholeVote ? 'voter' : 'next')) ??
    actions[0];

  return { actions, quick, isWholeVote };
};
