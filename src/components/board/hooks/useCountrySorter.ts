import { useMemo } from 'react';

import { useShallow } from 'zustand/shallow';

import { Country, EventStage } from '../../../models';
import { useScoreboardStore } from '../../../state/scoreboardStore';

import { SENTINEL } from '@/data/data';
import { createStageComparator } from '@/state/scoreboard/helpers';

type SortedStage = Pick<EventStage, 'id' | 'runningOrder' | 'votingMode'>;

/**
 * The rows in the board's order. They come from `stage`, which defaults to
 * the viewed stage like `useCountryDisplay`'s: its running order and ballots
 * break the ties.
 */
export const useCountrySorter = (
  countriesToDisplay: Country[],
  stage?: SortedStage,
) => {
  const winnerCountry = useScoreboardStore((state) => state.winnerCountry);
  const showAllParticipants = useScoreboardStore(
    (state) => state.showAllParticipants,
  );
  const getCountryInSemiFinal = useScoreboardStore(
    (state) => state.getCountryInSemiFinal,
  );
  // Only the fields the order reads, so an award doesn't re-render through
  // here twice.
  const viewedStage = useScoreboardStore(
    useShallow((state) => {
      const viewed =
        state.eventStages.find((s) => s.id === state.viewedStageId) ||
        state.getCurrentStage();

      return {
        id: viewed?.id ?? '',
        runningOrder: viewed?.runningOrder,
        votingMode: viewed?.votingMode,
      } as SortedStage;
    }),
  );
  const rankedStage = stage ?? viewedStage;
  const stageVotes = useScoreboardStore(
    (state) => state.predefinedVotes[rankedStage.id],
  );

  const sortedCountries = useMemo(() => {
    const countriesToSort = [...countriesToDisplay];
    const { runningOrder } = rankedStage;
    const orderComparator = createStageComparator(rankedStage, stageVotes);
    const orderMap =
      runningOrder && runningOrder.length > 0
        ? new Map(runningOrder.map((code, idx) => [code, idx]))
        : null;

    if (showAllParticipants && winnerCountry) {
      return countriesToSort.sort((a, b) => {
        // Both countries are qualified (not non-qualified sentinel)
        if (a.points !== SENTINEL && b.points !== SENTINEL) {
          return orderComparator(a, b);
        }

        // One is qualified, one is non-qualified
        if (a.points !== SENTINEL && b.points === SENTINEL) {
          return -1; // a (qualified) comes first
        }
        if (a.points === SENTINEL && b.points !== SENTINEL) {
          return 1; // b (qualified) comes first
        }

        // Both are non-qualified (sentinel), sort by semi-final points
        const aSemiPoints = getCountryInSemiFinal(a.code)?.points ?? 0;
        const bSemiPoints = getCountryInSemiFinal(b.code)?.points ?? 0;
        const pointsComparison = bSemiPoints - aSemiPoints;

        if (pointsComparison === 0) {
          const televoteComparison = b.televotePoints - a.televotePoints;

          if (televoteComparison === 0) {
            if (orderMap) {
              const aIdx = orderMap.get(a.code);
              const bIdx = orderMap.get(b.code);

              if (aIdx !== undefined && bIdx !== undefined && aIdx !== bIdx) {
                return aIdx - bIdx;
              }
            }

            return a.name.localeCompare(b.name);
          }

          return televoteComparison;
        }

        return pointsComparison;
      });
    }

    return countriesToSort.sort(orderComparator);
  }, [
    countriesToDisplay,
    showAllParticipants,
    winnerCountry,
    getCountryInSemiFinal,
    rankedStage,
    stageVotes,
  ]);

  return sortedCountries;
};
