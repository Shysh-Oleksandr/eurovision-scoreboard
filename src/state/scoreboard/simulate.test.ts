import { describe, expect, it, vi } from 'vitest';

import {
  Country,
  EventStage,
  StageVotingMode,
  VotingCountry,
} from '../../models';

import { simulateStages, VotesForStage } from './simulate';
import { StageVotes, Vote } from './types';

const entry = (code: string): Country => ({
  code,
  name: code,
  juryPoints: 0,
  televotePoints: 0,
  points: 0,
  lastReceivedPoints: null,
});

const voters = (...codes: string[]): VotingCountry[] =>
  codes.map((code) => ({ code, name: code, flag: '' } as VotingCountry));

const ballot = (first: string, second: string): Vote[] => [
  {
    countryCode: first,
    points: 12,
    pointsId: 0,
    showDouzePointsAnimation: true,
  },
  {
    countryCode: second,
    points: 10,
    pointsId: 1,
    showDouzePointsAnimation: false,
  },
];

const stage = (
  id: string,
  codes: string[],
  extra: Partial<EventStage> = {},
): EventStage => ({
  id,
  name: id,
  order: 0,
  votingMode: StageVotingMode.JURY_AND_TELEVOTE,
  countries: codes.map(entry),
  votingCountries: voters('V1', 'V2'),
  isOver: false,
  isJuryVoting: true,
  runningOrder: codes,
  ...extra,
});

const points = (s: EventStage | undefined) =>
  Object.fromEntries(
    (s?.countries ?? []).map((c) => [
      c.code,
      [c.juryPoints, c.televotePoints, c.points],
    ]),
  );

describe('simulateStages', () => {
  const semi = stage('SF1', ['AA', 'BB', 'CC'], {
    order: 0,
    qualifiesTo: [{ targetStageId: 'GF', amount: 2 }],
  });
  const final = stage('GF', ['FR'], { order: 1 });

  const semiVotes: Partial<StageVotes> = {
    jury: { V1: ballot('AA', 'BB'), V2: ballot('BB', 'AA') },
    televote: { V1: ballot('CC', 'AA'), V2: ballot('CC', 'BB') },
  };
  const finalVotes: Partial<StageVotes> = {
    jury: { V1: ballot('FR', 'AA'), V2: ballot('FR', 'CC') },
    televote: { V1: ballot('AA', 'FR'), V2: ballot('AA', 'CC') },
  };

  it('runs every stage to the winner: totals, qualifiers and the next lineup', () => {
    const result = simulateStages(
      [semi, final],
      { SF1: semiVotes, GF: finalVotes },
      { fromStageId: 'SF1', votesFor: () => ({}) },
    );

    const sf1 = result.stages.find((s) => s.id === 'SF1');
    const gf = result.stages.find((s) => s.id === 'GF');

    // AA 22 + 10, BB 22 + 10, CC 0 + 24.
    expect(points(sf1)).toEqual({
      AA: [22, 10, 32],
      BB: [22, 10, 32],
      CC: [0, 24, 24],
    });
    expect(sf1).toMatchObject({ isOver: true, isJuryVoting: false });
    // AA and BB tie on everything; AA performed first.
    expect(gf?.runningOrder).toEqual(['FR', 'AA', 'BB']);
    expect(
      sf1?.countries
        .filter((c) => c.qualifiedFromStageIds?.includes('SF1'))
        .map((c) => c.code),
    ).toEqual(['AA', 'BB']);
    // FR 24 + 10 = 34, AA 10 + 24 = 34: AA wins on the televote.
    expect(points(gf)).toMatchObject({ FR: [24, 10, 34], AA: [10, 24, 34] });
    expect(gf?.isOver).toBe(true);
    expect(result.winner?.code).toBe('AA');
  });

  it('draws the votes a stage has none of, for the stage as it stands then', () => {
    const votesFor = vi.fn((s: EventStage) =>
      s.id === 'GF' ? finalVotes : semiVotes,
    );

    const result = simulateStages(
      [semi, final],
      { SF1: semiVotes },
      { fromStageId: 'SF1', votesFor },
    );

    expect(votesFor).toHaveBeenCalledTimes(1);
    // The final is drawn with its qualifiers already in it.
    expect(votesFor.mock.calls[0][0].countries.map((c) => c.code)).toEqual([
      'FR',
      'AA',
      'BB',
    ]);
    expect(result.predefinedVotes.GF).toBe(finalVotes);
    expect(result.winner?.code).toBe('AA');
  });

  it('counts only the voters of each channel', () => {
    const final = stage('GF', ['AA', 'BB'], {
      votingCountries: voters('V1', 'V2'),
      // V2 only votes in the televote.
      voterChannels: { V2: 'televote' },
    });

    const result = simulateStages(
      [final],
      {
        GF: {
          jury: { V1: ballot('AA', 'BB'), V2: ballot('BB', 'AA') },
          televote: { V2: ballot('BB', 'AA') },
        },
      },
      { fromStageId: 'GF', votesFor: () => ({}) },
    );

    expect(points(result.stages[0])).toEqual({
      AA: [12, 10, 22],
      BB: [10, 12, 22],
    });
  });

  it('starts from the given stage and leaves the stages before it alone', () => {
    const playedSemi = { ...semi, isOver: true };
    const result = simulateStages(
      [playedSemi, { ...final, countries: ['FR', 'AA', 'BB'].map(entry) }],
      { GF: finalVotes },
      { fromStageId: 'GF', votesFor: () => ({}) },
    );

    expect(result.stages[0]).toBe(playedSemi);
    expect(result.winner?.code).toBe('AA');
  });

  it('gives a stage its voters as it starts, before drawing and counting', () => {
    const noVoters = stage('GF', ['AA', 'BB'], { votingCountries: undefined });
    const votesFor = vi.fn<VotesForStage>(() => ({
      jury: { V1: ballot('BB', 'AA') },
      televote: { V1: ballot('BB', 'AA') },
    }));

    const result = simulateStages(
      [noVoters],
      {},
      {
        fromStageId: 'GF',
        votesFor,
        prepareStage: (s) => ({ ...s, votingCountries: voters('V1') }),
      },
    );

    expect(votesFor.mock.calls[0][0].votingCountries).toEqual(voters('V1'));
    expect(result.stages[0].votingCountries).toEqual(voters('V1'));
    expect(result.winner?.code).toBe('BB');
  });
});
