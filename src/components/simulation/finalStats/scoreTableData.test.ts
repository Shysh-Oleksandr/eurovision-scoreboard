import { describe, expect, it } from 'vitest';

import { buildScoreTable } from './scoreTableData';

import { Country } from '@/models';
import type { Vote } from '@/state/scoreboard/types';

const country = (code: string, televote: number): Country => ({
  code,
  name: code.toUpperCase(),
  points: televote,
  juryPoints: 0,
  televotePoints: televote,
  lastReceivedPoints: null,
});

const ballot = (pairs: [string, number][]): Vote[] =>
  pairs.map(([countryCode, points], index) => ({
    countryCode,
    points,
    pointsId: index,
    showDouzePointsAnimation: false,
  }));

describe('buildScoreTable', () => {
  it('counts every score per entry, highest score first', () => {
    const ranked = [country('se', 22), country('no', 18), country('fi', 0)];
    const table = buildScoreTable({
      ranked,
      channel: 'televote',
      votes: {
        televote: {
          dk: ballot([
            ['se', 12],
            ['no', 10],
          ]),
          is: ballot([
            ['se', 10],
            ['no', 8],
          ]),
        },
      },
    })!;

    expect(table.values).toEqual([12, 10, 8]);
    expect(
      table.rows.map((row) => [row.country.code, row.place, row.counts]),
    ).toEqual([
      ['se', 1, [1, 1, 0]],
      ['no', 2, [0, 1, 1]],
      ['fi', 3, [0, 0, 0]],
    ]);
    expect(table.rows[0].voters).toBe(2);
    expect(table.maxCount).toBe(1);
    expect(table.deciders.size).toBe(0);
  });

  it('splits entries level on points by more countries first', () => {
    // NO: 12 from one country; SE: 6 + 6 from two. SE goes ahead.
    const ranked = [country('no', 12), country('se', 12)];
    const table = buildScoreTable({
      ranked,
      channel: 'televote',
      votes: {
        televote: {
          dk: ballot([
            ['no', 12],
            ['se', 6],
          ]),
          is: ballot([['se', 6]]),
        },
      },
    })!;

    expect(table.rows.map((row) => row.country.code)).toEqual(['se', 'no']);
    expect(table.deciders.get('se')).toBe('voters');
    expect(table.deciders.get('no')).toBe('voters');
  });

  it('then by more of the highest scores', () => {
    // Both 20 from two countries: NO has a 12, SE doesn't.
    const ranked = [country('se', 20), country('no', 20)];
    const table = buildScoreTable({
      ranked,
      channel: 'televote',
      votes: {
        televote: {
          dk: ballot([
            ['no', 12],
            ['se', 10],
          ]),
          is: ballot([
            ['se', 10],
            ['no', 8],
          ]),
        },
      },
    })!;

    expect(table.values).toEqual([12, 10, 8]);
    expect(table.rows.map((row) => row.country.code)).toEqual(['no', 'se']);
    expect(table.deciders.get('no')).toBe(0);
  });

  it('leaves a full tie in the final order, unmarked', () => {
    const ranked = [country('se', 12), country('no', 12)];
    const table = buildScoreTable({
      ranked,
      channel: 'televote',
      votes: {
        televote: {
          dk: ballot([['no', 12]]),
          is: ballot([['se', 12]]),
        },
      },
    })!;

    expect(table.rows.map((row) => row.country.code)).toEqual(['se', 'no']);
    expect(table.deciders.size).toBe(0);
  });

  it('is null when the ballots differ from the board', () => {
    expect(
      buildScoreTable({
        ranked: [country('se', 99)],
        channel: 'televote',
        votes: { televote: { dk: ballot([['se', 12]]) } },
      }),
    ).toBeNull();
    expect(
      buildScoreTable({ ranked: [], channel: 'jury', votes: null }),
    ).toBeNull();
  });
});
