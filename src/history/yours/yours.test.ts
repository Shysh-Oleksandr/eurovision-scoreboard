import { describe, expect, it } from 'vitest';

import {
  activeFilter,
  ALL_CONTESTS,
  applyFilter,
  byDecade,
  contestTitle,
  filterOptions,
  groupFilter,
  newestFirst,
  yearSpan,
} from './contests';
import { yoursRecords } from './records';
import { searchYours } from './search';
import { buildEntries } from './stats';

import type { MyContestResult } from '@/types/myResults';

let next = 0;

/** A finished contest: `final` best first, as `[code, points]`. */
const contest = (
  year: number | undefined,
  final: [string, number][],
  over: Partial<MyContestResult> = {},
): MyContestResult => {
  next += 1;

  return {
    id: `c${next}`,
    name: 'Nova',
    year,
    createdAt: new Date(Date.UTC(2026, 0, next)).toISOString(),
    hostingCountryCode: 'CH',
    isPublic: false,
    winnerCode: final[0][0],
    participantCodes: final.map(([code]) => code),
    gfResults: final.map(([code, points]) => ({
      code,
      points,
      jury: points,
      televote: 0,
    })),
    semiResults: [],
    ...over,
  };
};
const records = (list: MyContestResult[]) => yoursRecords(buildEntries(list));

describe('contests', () => {
  it('names a contest with its year once', () => {
    expect(contestTitle({ name: 'Afrivision', year: 2025 })).toBe(
      'Afrivision 2025',
    );
    expect(contestTitle({ name: 'Afrivision 2025', year: 2025 })).toBe(
      'Afrivision 2025',
    );
    // Another number that only contains it.
    expect(contestTitle({ name: 'Take 120251', year: 2025 })).toBe(
      'Take 120251 2025',
    );
    expect(contestTitle({ name: 'Nova', year: undefined })).toBe('Nova');
  });

  it('orders by year, then creation, and puts no year last', () => {
    const none = contest(undefined, [['SE', 1]]);
    const first = contest(2024, [['SE', 1]]);
    const second = contest(2024, [['SE', 1]]);
    const later = contest(2025, [['SE', 1]]);

    expect(newestFirst([none, first, later, second]).map((c) => c.id)).toEqual(
      [later, second, first, none].map((c) => c.id),
    );
    expect(byDecade(newestFirst([none, first])).map(([d]) => d)).toEqual([
      2020,
      null,
    ]);
    expect(yearSpan([none])).toBeNull();
    expect(yearSpan([none, later, first])).toEqual({ first: 2024, last: 2025 });
  });

  it('offers groups with contests, and series only when there are two', () => {
    const list = [
      contest(2024, [['SE', 1]], { groupId: 'g1', contestType: 'esc' }),
      contest(2025, [['SE', 1]]),
    ];
    const groups = [
      { _id: 'g2', name: 'Empty' },
      { _id: 'g1', name: 'Nova' },
    ];

    expect(filterOptions(list, groups).map((o) => o.value)).toEqual([
      'all',
      'group:g1',
    ]);

    const mixed = [
      ...list,
      contest(2024, [['SE', 1]], { contestType: 'jesc' }),
    ];
    const options = filterOptions(mixed, groups);

    expect(options.map((o) => [o.value, o.count])).toEqual([
      ['all', 3],
      ['group:g1', 1],
      ['type:esc', 2],
      ['type:jesc', 1],
    ]);
    expect(applyFilter(mixed, 'type:esc')).toHaveLength(2);
    expect(applyFilter(mixed, groupFilter('g1'))).toHaveLength(1);
    // A deleted group falls back to all contests.
    expect(activeFilter('group:gone', options)).toBe(ALL_CONTESTS);
    expect(applyFilter(mixed, ALL_CONTESTS)).toHaveLength(3);
  });
});

describe('records', () => {
  it('ranks scores by the share of the final’s points', () => {
    // 60 of 100 beats 300 of 1,000.
    const small = contest(2024, [
      ['SE', 60],
      ['NO', 40],
    ]);
    const big = contest(2025, [
      ['DK', 300],
      ['NO', 290],
      ['FI', 210],
      ['EE', 200],
    ]);
    const { highestWinning, lowestWinning, biggestMargin, smallestMargin } =
      records([small, big]);

    expect(highestWinning.map((r) => [r.code, r.points, r.share])).toEqual([
      ['SE', 60, 0.6],
      ['DK', 300, 0.3],
    ]);
    expect(lowestWinning[0].code).toBe('DK');
    expect(biggestMargin[0]).toMatchObject({
      code: 'SE',
      points: 20,
      over: 'NO',
    });
    expect(smallestMargin[0]).toMatchObject({ code: 'DK', points: 10 });
  });

  it('leaves out finals without points or with another winner', () => {
    const empty = contest(2024, [
      ['SE', 0],
      ['NO', 0],
    ]);
    const stale = contest(
      2025,
      [
        ['DK', 10],
        ['NO', 5],
      ],
      { winnerCode: 'NO' },
    );
    const result = records([empty, stale]);

    expect(result.highestWinning).toEqual([]);
    expect(result.bestWithoutWinning).toEqual([]);
    // Zeros still count as zeros, and wins follow the recorded winner.
    expect(result.nulPoints).toHaveLength(2);
    expect(result.mostWins.map((r) => r.code).sort()).toEqual(['NO', 'SE']);
  });

  it('counts the wait in contests held between two wins', () => {
    const list = [
      contest(2020, [
        ['SE', 2],
        ['NO', 1],
      ]),
      contest(2021, [
        ['NO', 2],
        ['SE', 1],
      ]),
      contest(2021, [
        ['DK', 2],
        ['NO', 1],
      ]),
      contest(2022, [
        ['SE', 2],
        ['NO', 1],
      ]),
      contest(2023, [
        ['SE', 2],
        ['NO', 1],
      ]),
    ];
    const { longestWait, winsInARow } = records(list);

    expect(
      longestWait.map((r) => [r.code, r.value, r.contests.map((c) => c.year)]),
    ).toEqual([['SE', 2, [2020, 2022]]]);
    expect(
      winsInARow.map((r) => [r.code, r.value, r.contests.map((c) => c.year)]),
    ).toEqual([['SE', 2, [2022, 2023]]]);
  });

  it('counts qualifying runs over semi-finals only', () => {
    const semi = (codes: string[]) => ({
      semiResults: [
        {
          stageId: 'sf',
          name: 'Semi',
          results: codes.map((code) => ({ code, points: 1 })),
        },
      ],
    });
    const list = [
      contest(
        2020,
        [
          ['SE', 2],
          ['FR', 1],
        ],
        semi(['SE']),
      ),
      // Straight to the final: neither extends nor breaks Sweden's run.
      contest(
        2021,
        [
          ['SE', 2],
          ['FR', 1],
        ],
        semi(['NO']),
      ),
      contest(
        2022,
        [
          ['SE', 2],
          ['FR', 1],
        ],
        semi(['SE']),
      ),
    ];

    expect(records(list).qualifiedInARow.map((r) => [r.code, r.value])).toEqual(
      [['SE', 2]],
    );
  });

  it('keeps ties past the tenth', () => {
    const list = Array.from({ length: 12 }, (_, i) =>
      contest(2000 + i, [
        [`X${i}`, 2],
        ['NO', 1],
      ]),
    );

    expect(records(list).mostWins).toHaveLength(12);
  });
});

describe('search', () => {
  it('finds countries, then contests by name and year', () => {
    const entries = buildEntries([
      contest(
        2024,
        [
          ['SE', 2],
          ['CZ', 1],
        ],
        { name: 'Été musical' },
      ),
      contest(2025, [
        ['SE', 2],
        ['NO', 1],
      ]),
    ]);
    const names: Record<string, string[]> = {
      SE: ['Sweden'],
      NO: ['Norway'],
      CZ: ['Czechia', 'Czech Republic'],
    };
    const find = (query: string) =>
      searchYours(entries, query, (code) => names[code]);

    expect(find('  ')).toBeNull();
    expect(find('republic')?.codes).toEqual(['CZ']);
    expect(find('ete 2024')?.contests.map((c) => c.year)).toEqual([2024]);
    expect(find('nova')?.contests).toHaveLength(1);
  });
});
