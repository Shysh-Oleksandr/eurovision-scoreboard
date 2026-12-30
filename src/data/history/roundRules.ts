import { CombineBy, LineupVoter, StageId, StageVotingMode } from '../../models';

import type { HistoryRound } from './editionHistory';

/*
 * How the app runs a real round: its voting mode, how its halves combine
 * and who votes in which order. The replay (`realShowSnapshot.ts`) and the
 * lineup files' real setup (`src/realSetup/buildRealSetup.ts`) share them.
 * Relative imports only: `yarn import:real-setups` runs this in Node.
 */

/** Everyone with a ballot in the round. */
export const roundVoters = (round: HistoryRound) =>
  new Set(
    Object.values(round.ballots).flatMap((byVoter) =>
      Object.keys(byVoter ?? {}),
    ),
  );

/**
 * How the app shows a round. The 2004–2008 finals had no juries, but each
 * country still read out one 12-point ballot, which the app shows as
 * COMBINED with every voter on the televote: one ballot per country,
 * spokesperson by spokesperson, all televote (`isTelevoteByBallot`).
 */
export const replayVotingMode = (round: HistoryRound): StageVotingMode =>
  round.stage === StageId.GF &&
  round.votingMode === StageVotingMode.TELEVOTE_ONLY
    ? StageVotingMode.COMBINED
    : round.votingMode;

/**
 * A final shown as COMBINED that only had a televote (2004–2008): each
 * country's televote is its whole ballot (docs/combined-voting.md).
 */
export const isTelevoteByBallot = (
  round: HistoryRound,
  votingMode: StageVotingMode,
) =>
  votingMode === StageVotingMode.COMBINED &&
  !!round.ballots.televote &&
  !round.ballots.jury;

/**
 * How a real combined round joined each country's jury and televote: points
 * added up to 2012, ranks added from 2013 (docs/combined-voting.md). Only
 * points added is stored; a missing `combineBy` means ranks added.
 */
export const replayCombineBy = (
  year: number,
  round: HistoryRound,
  votingMode: StageVotingMode,
): { combineBy?: Extract<CombineBy, 'points'> } =>
  votingMode === StageVotingMode.COMBINED &&
  round.votingMode === StageVotingMode.COMBINED &&
  year <= 2012
    ? { combineBy: 'points' }
    : {};

/**
 * The round's voters in the app's order: the final's by the lineup's
 * spokesperson order, a semi-final's in lineup order, the Rest of the World
 * last (`getInitialVotingCountries`).
 */
export const replayVoters = (
  round: HistoryRound,
  lineup: readonly LineupVoter[],
) => {
  const voters = roundVoters(round);
  const ordered =
    round.stage === StageId.GF
      ? [...lineup].sort(
          (a, b) => (a.spokespersonOrder ?? 0) - (b.spokespersonOrder ?? 0),
        )
      : lineup;
  const codes = ordered
    .map((country) => country.code)
    .filter((code) => voters.has(code));
  const others = [...voters].filter((code) => !codes.includes(code)).sort();

  return [...codes, ...others];
};
