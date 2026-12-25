import { describe, expect, it } from 'vitest';

import { createCountriesComparator, getWinnerCountry } from './helpers';
import { buildStageTiebreak } from './tiebreak';
import type { StageVotes, Vote } from './types';

import { Country, StageVotingMode } from '@/models';

const entry = (
  code: string,
  juryPoints: number,
  televotePoints: number,
): Country =>
  ({
    code,
    name: code,
    juryPoints,
    televotePoints,
    points: juryPoints + televotePoints,
    lastReceivedPoints: null,
  } as Country);

/** Ballots from `[voter, recipient, points]` rows. */
const ballots = (rows: [string, string, number][]) => {
  const byVoter: Record<string, Vote[]> = {};

  rows.forEach(([voter, countryCode, points], index) => {
    (byVoter[voter] ??= []).push({
      countryCode,
      points,
      pointsId: index,
      showDouzePointsAnimation: points === 12,
    });
  });

  return byVoter;
};

const rank = (
  countries: Country[],
  votes: Partial<StageVotes>,
  votingMode = StageVotingMode.JURY_AND_TELEVOTE,
  runningOrder = countries.map((c) => c.code),
) =>
  [...countries]
    .sort(
      createCountriesComparator(
        runningOrder,
        buildStageTiebreak(votingMode, votes),
      ),
    )
    .map((c) => c.code);

describe('the ballot tie-break', () => {
  it('puts points from more countries first, before any countback', () => {
    // Both on 50 with 20 televote points. AA has a 12, BB more countries
    // (the Rest of the World counts as one).
    const televote = ballots([
      ['X1', 'AA', 12],
      ['X2', 'AA', 6],
      ['X3', 'AA', 2],
      ['X1', 'BB', 8],
      ['X2', 'BB', 6],
      ['X3', 'BB', 4],
      ['WW', 'BB', 2],
    ]);

    expect(
      rank([entry('AA', 30, 20), entry('BB', 30, 20)], { televote }),
    ).toEqual(['BB', 'AA']);
  });

  it('counts each juror as one voter, and a juror’s 12s in the countback', () => {
    // A national final judged by jurors (docs/jurors.md) on a jury-only
    // stage: AA has points from three jurors, BB from two.
    const jury = ballots([
      ['juror-1', 'AA', 6],
      ['juror-2', 'AA', 6],
      ['juror-3', 'AA', 6],
      ['juror-1', 'BB', 12],
      ['juror-2', 'BB', 6],
      ['juror-1', 'CC', 10],
      ['juror-2', 'CC', 8],
      ['juror-3', 'DD', 12],
      ['juror-2', 'DD', 6],
    ]);

    expect(
      rank(
        [entry('AA', 18, 0), entry('BB', 18, 0)],
        { jury },
        StageVotingMode.JURY_ONLY,
      ),
    ).toEqual(['AA', 'BB']);
    // Two jurors each: the 12 decides.
    expect(
      rank(
        [entry('CC', 18, 0), entry('DD', 18, 0)],
        { jury },
        StageVotingMode.JURY_ONLY,
      ),
    ).toEqual(['DD', 'CC']);
  });

  it('then counts back from the 12s', () => {
    const televote = ballots([
      ['X1', 'AA', 10],
      ['X2', 'AA', 10],
      ['X1', 'BB', 12],
      ['X2', 'BB', 8],
      // Level on 12s and 10s: the 8s decide.
      ['X1', 'CC', 10],
      ['X2', 'CC', 6],
      ['X3', 'CC', 4],
      ['X1', 'DD', 10],
      ['X2', 'DD', 8],
      ['X3', 'DD', 2],
    ]);

    expect(
      rank([entry('AA', 0, 20), entry('BB', 0, 20)], { televote }),
    ).toEqual(['BB', 'AA']);
    expect(
      rank([entry('CC', 0, 20), entry('DD', 0, 20)], { televote }),
    ).toEqual(['DD', 'CC']);
  });

  it('still breaks on total points and televote first', () => {
    const televote = ballots([
      ['X1', 'AA', 12],
      ['X1', 'BB', 1],
      ['X2', 'BB', 1],
    ]);

    // BB came from more countries, but AA has more televote points.
    expect(
      rank([entry('BB', 12, 2), entry('AA', 2, 12)], { televote }),
    ).toEqual(['AA', 'BB']);
  });

  it('goes to the running order when the ballots are level', () => {
    const televote = ballots([
      ['X1', 'AA', 12],
      ['X2', 'BB', 12],
    ]);

    expect(
      rank([entry('AA', 0, 12), entry('BB', 0, 12)], { televote }, undefined, [
        'BB',
        'AA',
      ]),
    ).toEqual(['BB', 'AA']);
  });

  it('counts a country that gave several scores to one entry once', () => {
    // `allowMultiplePointsToSameEntry`: X1 gives AA 12 and 10.
    const televote = ballots([
      ['X1', 'AA', 12],
      ['X1', 'AA', 10],
      ['X1', 'BB', 12],
      ['X2', 'BB', 10],
    ]);

    expect(
      rank([entry('AA', 0, 22), entry('BB', 0, 22)], { televote }),
    ).toEqual(['BB', 'AA']);
  });

  it('ignores a televote that is not on the board yet', () => {
    // During the jury vote both still show 0 televote points: BB's ballots
    // would put it first, but they are not revealed.
    const televote = ballots([
      ['X1', 'AA', 12],
      ['X1', 'BB', 8],
      ['X2', 'BB', 4],
    ]);

    expect(
      rank([entry('AA', 30, 0), entry('BB', 30, 0)], { televote }),
    ).toEqual(['AA', 'BB']);
  });

  it('ignores ballots that do not match televote points typed by hand', () => {
    const televote = ballots([
      ['X1', 'AA', 12],
      ['X2', 'AA', 3],
      ['X1', 'BB', 8],
      ['X2', 'BB', 4],
    ]);

    // BB shows 15 televote points, its ballots hold 12: the ballots (AA's
    // 12) don't decide, the running order does.
    expect(
      rank([entry('AA', 0, 15), entry('BB', 0, 15)], { televote }, undefined, [
        'BB',
        'AA',
      ]),
    ).toEqual(['BB', 'AA']);
  });

  it('uses the jury on a jury-only stage and the combined vote on a combined one', () => {
    const jury = ballots([
      ['X1', 'AA', 12],
      ['X1', 'BB', 8],
      ['X2', 'BB', 4],
    ]);
    const juryOnly = (code: string, points: number) =>
      ({ ...entry(code, points, 0) } as Country);

    expect(
      rank(
        [juryOnly('AA', 12), juryOnly('BB', 12)],
        { jury },
        StageVotingMode.JURY_ONLY,
      ),
    ).toEqual(['BB', 'AA']);

    const combinedOnly = (code: string, points: number) =>
      ({ ...entry(code, 0, 0), points } as Country);

    expect(
      rank(
        [combinedOnly('AA', 12), combinedOnly('BB', 12)],
        { combined: jury },
        StageVotingMode.COMBINED,
      ),
    ).toEqual(['BB', 'AA']);
  });

  it('decides the winner', () => {
    const televote = ballots([
      ['X1', 'AA', 12],
      ['X1', 'BB', 8],
      ['X2', 'BB', 4],
    ]);
    const stage = {
      runningOrder: ['AA', 'BB'],
      votingMode: StageVotingMode.JURY_AND_TELEVOTE,
    };

    expect(
      getWinnerCountry([entry('AA', 100, 12), entry('BB', 100, 12)], stage, {
        televote,
      })?.code,
    ).toBe('BB');
    // Without the ballots the running order decides, as before.
    expect(
      getWinnerCountry(
        [entry('AA', 100, 12), entry('BB', 100, 12)],
        stage,
        undefined,
      )?.code,
    ).toBe('AA');
  });
});
