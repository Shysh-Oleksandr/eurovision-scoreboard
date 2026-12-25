import { describe, expect, it } from 'vitest';

import { PointsItem, StageVotingMode } from '../../models';

import {
  awardRanking,
  combineBallot,
  combinedRanking,
  deriveCombined,
  fullRanking,
  hasHalves,
  isDirectCombined,
  normalizeCombinedVotes,
  restAfterEdit,
  withoutHalves,
} from './combinedBallot';
import { StageVotes } from './types';

// 12, 10, 8 … 1, ids 0–9 from 12 down.
const POINTS: PointsItem[] = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1].map(
  (value, id) => ({ value, id, showDouzePoints: value === 12 }),
);

const half = (ranking: string[], pointsSystem = POINTS) => {
  const ballot = awardRanking(ranking, pointsSystem);

  return { ballot, rest: ranking.slice(ballot.length) };
};

const others = Array.from({ length: 18 }, (_, i) => `X${i + 1}`);
const candidates = ['A', 'B', ...others];

describe('combinedRanking', () => {
  // Song A: 1st with the jury, last (20th) with the televote.
  // Song B: 6th with both.
  const jury = half(['A', 'X1', 'X2', 'X3', 'X4', 'B', ...others.slice(4)]);
  const televote = half([
    ...[...others].reverse().slice(0, 5),
    'B',
    ...[...others].reverse().slice(5),
    'A',
  ]);

  it('ranks added: B (6 + 6) beats A (1 + 20)', () => {
    const ranking = combinedRanking({
      combineBy: 'ranks',
      jury,
      televote,
      candidates,
    });

    expect(ranking.indexOf('B')).toBeLessThan(ranking.indexOf('A'));
  });

  it('points added: A (12 + 0) beats B (5 + 5)', () => {
    const ranking = combinedRanking({
      combineBy: 'points',
      jury,
      televote,
      candidates,
    });

    expect(ranking.indexOf('A')).toBeLessThan(ranking.indexOf('B'));
  });

  it('breaks a tie by the televote rank', () => {
    const four = ['P', 'Q', 'R', 'S'];
    const juryHalf = half(['P', 'Q', 'R', 'S']);
    const televoteHalf = half(['Q', 'P', 'R', 'S']);

    // Ranks: P 0 + 1, Q 1 + 0. Points: P 12 + 10, Q 10 + 12.
    (['ranks', 'points'] as const).forEach((combineBy) => {
      expect(
        combinedRanking({
          combineBy,
          jury: juryHalf,
          televote: televoteHalf,
          candidates: four,
        }).slice(0, 2),
      ).toEqual(['Q', 'P']);
    });
  });

  it('gives a song outside both top tens nothing with points added', () => {
    const juryHalf = half(candidates);
    const televoteHalf = half(candidates);
    const ballot = combineBallot({
      combineBy: 'points',
      jury: juryHalf,
      televote: televoteHalf,
      candidates,
      pointsSystem: POINTS,
    });

    expect(ballot.map((vote) => vote.countryCode)).toEqual(
      candidates.slice(0, 10),
    );
  });

  it('follows the one half a voter has', () => {
    const juryHalf = half(['B', 'A', ...others]);

    expect(
      combineBallot({
        combineBy: 'ranks',
        jury: juryHalf,
        candidates,
        pointsSystem: POINTS,
      }),
    ).toEqual(juryHalf.ballot);
  });
});

describe('fullRanking', () => {
  it('lists the ballot by points, then the rest, then anyone left', () => {
    expect(
      fullRanking(
        {
          ballot: awardRanking(['B', 'A'], POINTS.slice(0, 2)),
          rest: ['D', 'GONE', 'C'],
        },
        ['A', 'B', 'C', 'D', 'E'],
      ),
    ).toEqual(['B', 'A', 'D', 'C', 'E']);
  });
});

describe('restAfterEdit', () => {
  it('keeps the old place of a song pushed out of the top', () => {
    const previous = half(candidates);
    // X15 takes A's 12; A drops out of the ballot.
    const ballot = previous.ballot.map((vote) =>
      vote.countryCode === 'A' ? { ...vote, countryCode: 'X15' } : vote,
    );
    const rest = restAfterEdit(previous, ballot, candidates)!;

    expect(rest[0]).toBe('A');
    expect(rest).not.toContain('X15');
    expect(rest).toHaveLength(candidates.length - 10);
  });

  it('has nothing to keep when the half had no rest', () => {
    expect(restAfterEdit({ ballot: [] }, [], candidates)).toBeUndefined();
  });
});

describe('deriveCombined', () => {
  const stageCodes = ['V1', 'V2', ...candidates];
  const votingCountries = [{ code: 'V1' }, { code: 'V2' }];

  const votes = (): Partial<StageVotes> => {
    const juryHalf = half(['V2', ...candidates]);
    const televoteHalf = half([...candidates].reverse().concat('V2'));

    return {
      jury: {
        V1: juryHalf.ballot,
        // V2's jury is half typed: no combined ballot yet.
        V2: juryHalf.ballot.slice(0, 3).map((vote) => ({
          ...vote,
          countryCode: vote.countryCode === 'V2' ? 'V1' : vote.countryCode,
        })),
      },
      televote: { V1: televoteHalf.ballot, V2: televoteHalf.ballot },
    };
  };

  it('works out complete voters, draws a missing rest and keeps it', () => {
    const drawn: string[] = [];
    const result = deriveCombined({
      votes: votes(),
      stageCodes,
      votingCountries,
      pointsSystem: POINTS,
      halfPointsSystem: () => POINTS,
      drawRest: (voter, which, unpointed) => {
        drawn.push(`${voter}:${which}`);

        return [...unpointed].reverse();
      },
    });

    expect(result.fromHalves).toBe(true);
    expect(drawn).toEqual(['V1:jury', 'V1:televote']);
    expect(result.combined?.V2).toBeUndefined();
    expect(result.combined?.V1).toEqual(
      combineBallot({
        combineBy: 'ranks',
        jury: {
          ballot: result.jury!.V1,
          rest: result.rankingRest!.jury!.V1,
        },
        televote: {
          ballot: result.televote!.V1,
          rest: result.rankingRest!.televote!.V1,
        },
        candidates: stageCodes.filter((code) => code !== 'V1'),
        pointsSystem: POINTS,
      }),
    );
    expect(result.rankingRest!.jury!.V1).toHaveLength(
      stageCodes.length - 1 - 10,
    );
  });

  it('brings a stored rest in line with its ballot', () => {
    const start = votes();
    const result = deriveCombined({
      votes: {
        ...start,
        rankingRest: {
          jury: { V1: ['A', 'B', 'X1'] },
          televote: { V1: ['X1'] },
        },
      },
      stageCodes,
      votingCountries,
      pointsSystem: POINTS,
      halfPointsSystem: () => POINTS,
    });
    const juryRest = result.rankingRest!.jury!.V1;
    const inBallot = new Set(start.jury!.V1.map((vote) => vote.countryCode));

    expect(juryRest.some((code) => inBallot.has(code))).toBe(false);
    expect(juryRest.length + 10).toBe(stageCodes.length - 1);
  });
});

describe('states', () => {
  it('tells halves, direct and empty stages apart', () => {
    const combined = { V1: half(candidates).ballot };

    expect(hasHalves({ fromHalves: true }, StageVotingMode.COMBINED)).toBe(
      true,
    );
    expect(
      hasHalves({ fromHalves: true }, StageVotingMode.JURY_AND_TELEVOTE),
    ).toBe(false);
    expect(isDirectCombined({ combined })).toBe(true);
    expect(isDirectCombined({ combined, fromHalves: true })).toBe(false);
    expect(isDirectCombined({})).toBe(false);
    expect(withoutHalves({ combined, jury: {}, fromHalves: true })).toEqual({
      combined,
    });
  });

  it('drops the halves an old combined stage saved', () => {
    const combined = { V1: half(candidates).ballot };
    const old = { combined, jury: { V1: [] }, televote: { V1: [] } };

    expect(normalizeCombinedVotes(old, StageVotingMode.COMBINED)).toEqual({
      combined,
    });
    expect(normalizeCombinedVotes(old, StageVotingMode.JURY_AND_TELEVOTE)).toBe(
      old,
    );
    expect(
      normalizeCombinedVotes(
        { ...old, fromHalves: true },
        StageVotingMode.COMBINED,
      ),
    ).toEqual({ ...old, fromHalves: true });
  });
});
