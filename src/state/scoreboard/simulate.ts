import { Country, EventStage, StageVotingMode } from '../../models';

import { handleStageEnd } from './helpers';
import { distributeQualifiers } from './qualification';
import { TypedTelevote, TypedTelevoteByStage } from './typedTelevote';
import { StageVotes, Vote } from './types';
import {
  filterVotersByChannel,
  getEffectiveVoterChannels,
  VoteChannel,
} from './voterChannels';

/*
 * The vote engine without the board (seasons spec §5, Quick result): runs a
 * contest's stages from one that hasn't started to the winner, with the same
 * totals, tie-breaks and qualifiers the board would reach giving the same
 * votes one by one. The golden tests (`simulate.golden.test.ts`) hold the
 * two to that.
 */

/** Draws a stage's votes, for the stage as it stands when it starts. */
export type VotesForStage = (stage: EventStage) => Partial<StageVotes>;

/**
 * What the stage setup would settle as a stage starts (its voters, when it
 * has none yet), with its qualifiers already in.
 */
export type PrepareStage = (stage: EventStage) => EventStage;

export type SimulationResult = {
  stages: EventStage[];
  /** Every stage's votes: the ones given, plus the ones drawn. */
  predefinedVotes: Record<string, Partial<StageVotes>>;
  /** The last stage's winner. */
  winner: Country | null;
};

type Ballots = Record<string, Vote[]> | undefined;

/** What every voter of `channel` gave each entry, by entry code. */
const sumBallots = (
  stage: EventStage,
  ballots: Ballots,
  channel: VoteChannel,
): Record<string, number> => {
  const totals: Record<string, number> = {};
  const channelVoters = filterVotersByChannel(
    stage.votingCountries ?? [],
    channel,
    getEffectiveVoterChannels(stage),
  );

  for (const voter of channelVoters) {
    for (const vote of ballots?.[voter.code] ?? []) {
      totals[vote.countryCode] = (totals[vote.countryCode] ?? 0) + vote.points;
    }
  }

  return totals;
};

/** The stage's entries with every vote counted. */
const countVotes = (
  stage: EventStage,
  votes: Partial<StageVotes>,
  typedTelevote?: TypedTelevote,
): Country[] => {
  const mode = stage.votingMode;
  const jury =
    mode === StageVotingMode.COMBINED
      ? sumBallots(stage, votes.combined, 'combined')
      : mode === StageVotingMode.TELEVOTE_ONLY
      ? {}
      : sumBallots(stage, votes.jury, 'jury');
  const televote =
    mode === StageVotingMode.JURY_AND_TELEVOTE ||
    mode === StageVotingMode.TELEVOTE_ONLY
      ? sumBallots(stage, votes.televote, 'televote')
      : {};
  const hasTelevote =
    mode !== StageVotingMode.JURY_ONLY && mode !== StageVotingMode.COMBINED;

  return stage.countries.map((country) => {
    const juryPoints = country.juryPoints + (jury[country.code] ?? 0);
    const televotePoints =
      country.televotePoints +
      (typedTelevote?.[country.code] ?? televote[country.code] ?? 0);

    return {
      ...country,
      juryPoints,
      televotePoints,
      points: juryPoints + televotePoints,
      lastReceivedPoints: null,
      showDouzePointsAnimation: false,
      ...(hasTelevote ? { isVotingFinished: true } : {}),
    };
  });
};

/**
 * Runs `stages` (in show order) from `fromStageId`, which must not have
 * started, to the end. A stage's votes come from `predefinedVotes` when it
 * has some (hand-made, or drawn earlier), else from `votesFor`. Stages
 * before `fromStageId` are returned as they are.
 */
export const simulateStages = (
  stages: EventStage[],
  predefinedVotes: Record<string, Partial<StageVotes>>,
  {
    fromStageId,
    votesFor,
    prepareStage = (stage) => stage,
    typedTelevote = {},
  }: {
    fromStageId: string;
    votesFor: VotesForStage;
    prepareStage?: PrepareStage;
    /** A replay's televotes given as totals, not by ballots. */
    typedTelevote?: TypedTelevoteByStage;
  },
): SimulationResult => {
  let current = stages;
  const votesByStage = { ...predefinedVotes };
  let winner: Country | null = null;
  const start = stages.findIndex((s) => s.id === fromStageId);

  if (start === -1) {
    return { stages, predefinedVotes: votesByStage, winner };
  }

  for (let index = start; index < current.length; index += 1) {
    const stage = prepareStage({
      ...current[index],
      isLastStage: index === current.length - 1,
    });
    const votes = votesByStage[stage.id] ?? votesFor(stage);

    votesByStage[stage.id] = votes;

    const ended = handleStageEnd(
      countVotes(stage, votes, typedTelevote[stage.id]),
      stage,
      votes,
    );

    winner = ended.winnerCountry;
    current = current.map((s, i) =>
      i === index
        ? {
            ...stage,
            countries: ended.countries,
            isOver: true,
            isJuryVoting: false,
          }
        : s,
    );

    if (!stage.isLastStage) {
      current = distributeQualifiers(current, stage.id, votes).map((s, i) =>
        i === index + 1 ? { ...s, isPreparedForNextStage: true } : s,
      );
    }
  }

  return { stages: current, predefinedVotes: votesByStage, winner };
};
