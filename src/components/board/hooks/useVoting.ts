import { useCallback, useMemo } from 'react';

import { useCountriesStore } from '../../../state/countriesStore';
import { useScoreboardStore } from '../../../state/scoreboardStore';

import { useResultsStore } from '@/resultsSoFar/store';
import { useGeneralStore } from '@/state/generalStore';
import {
  useBallotChannel,
  useBallotPointsSystem,
} from '@/state/scoreboard/ballotRound';
import { useHoldsNextCountry } from '@/televoteAnimation/store';

export const useVoting = () => {
  const giveJuryPoints = useScoreboardStore((state) => state.giveJuryPoints);
  const giveTelevotePoints = useScoreboardStore(
    (state) => state.giveTelevotePoints,
  );
  const giveManualTelevotePointsInRevealMode = useScoreboardStore(
    (state) => state.giveManualTelevotePointsInRevealMode,
  );
  const getVotingCountry = useCountriesStore((state) => state.getVotingCountry);
  const currentRevealTelevotePoints = useScoreboardStore(
    (state) => state.currentRevealTelevotePoints,
  );
  // Whoever gives points now gives them by a tap on a row.
  const isBallotRound = useBallotChannel() !== null;
  const { length: MAX_COUNTRY_WITH_POINTS } = useBallotPointsSystem();
  const revealTelevoteLowestToHighest = useGeneralStore(
    (state) => state.settings.revealTelevoteLowestToHighest,
  );
  const globalAllowMultiple = useGeneralStore(
    (state) => state.settings.allowMultiplePointsToSameEntry,
  );
  const stagePointsOverride = useScoreboardStore(
    (state) => state.getCurrentStage()?.overrides?.pointsSystem ?? null,
  );

  const allowMultiplePointsToSameEntry =
    stagePointsOverride?.allowMultiplePointsToSameEntry ?? globalAllowMultiple;

  // Reactive narrow reads: the countries array reference changes only when an
  // award actually lands, so voting state stays fresh without a board-wide
  // `eventStages` subscription. `votingCountryIndex` is subscribed explicitly
  // because `getVotingCountry()` below reads it imperatively — without this,
  // its freshness would silently depend on every index write also changing
  // the countries array reference.
  const countries = useScoreboardStore(
    (state) => state.getCurrentStage()?.countries,
  );

  useScoreboardStore((state) => state.votingCountryIndex);
  useScoreboardStore((state) => state.televotingProgress);
  // The televote waits after the last jury: nobody's turn yet.
  const isStop = useResultsStore((state) => state.phase === 'stop');
  // Or a presentation is still on the country before.
  const holdsNext = useHoldsNextCountry();

  const { countriesWithPointsLength, wasTheFirstPointsAwarded } =
    useMemo(() => {
      let length = 0;
      let hasPoints = false;

      for (const country of countries ?? []) {
        if (country.lastReceivedPoints !== null) {
          length += 1;
        }
        if (country.points > 0) {
          hasPoints = true;
        }
      }

      return {
        countriesWithPointsLength: length,
        wasTheFirstPointsAwarded: hasPoints,
      };
    }, [countries]);

  const hasCountryFinishedVoting = useMemo(
    () =>
      !allowMultiplePointsToSameEntry &&
      countriesWithPointsLength === MAX_COUNTRY_WITH_POINTS &&
      isBallotRound,
    [
      allowMultiplePointsToSameEntry,
      MAX_COUNTRY_WITH_POINTS,
      countriesWithPointsLength,
      isBallotRound,
    ],
  );

  const onClick = useCallback(
    (countryCode: string) => {
      if (revealTelevoteLowestToHighest && !isBallotRound) {
        // In reveal mode, route through action that also swaps predefined votes if needed
        giveManualTelevotePointsInRevealMode(countryCode);
      } else {
        // The voter's next value: a jury's or a country's televote
        giveJuryPoints(countryCode);
      }
    },
    [
      revealTelevoteLowestToHighest,
      isBallotRound,
      currentRevealTelevotePoints,
      giveManualTelevotePointsInRevealMode,
      giveTelevotePoints,
      giveJuryPoints,
    ],
  );

  return {
    votingCountry: isStop || holdsNext ? undefined : getVotingCountry(),
    wasTheFirstPointsAwarded,
    hasCountryFinishedVoting,
    onClick,
  };
};
