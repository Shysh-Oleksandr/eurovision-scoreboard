import { describe, expect, it } from 'vitest';

import { buildTopPointsData } from './topPointsData';

import { Country, EventStage, StageVotingMode } from '@/models';
import type { StageVotes, Vote } from '@/state/scoreboard/types';

const country = (code: string, jury: number, televote: number): Country => ({
  code,
  name: code.toUpperCase(),
  points: jury + televote,
  juryPoints: jury,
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

// Jury: SE 12+12 = 24, NO 12+10 = 22, FI 10+10 = 20.
// Televote: SE 12+12+8 = 32, NO 8 = 8, FI 12 = 12.
const entries = [
  country('se', 24, 32),
  country('no', 22, 8),
  country('fi', 20, 12),
];

const stage = (overrides: Partial<EventStage> = {}): EventStage => ({
  id: 'gf',
  name: 'Grand Final',
  order: 1,
  votingMode: StageVotingMode.JURY_AND_TELEVOTE,
  countries: entries,
  isOver: true,
  isJuryVoting: false,
  isLastStage: true,
  ...overrides,
});

const votes: Partial<StageVotes> = {
  jury: {
    se: ballot([
      ['no', 12],
      ['fi', 10],
    ]),
    no: ballot([
      ['se', 12],
      ['fi', 10],
    ]),
    dk: ballot([
      ['se', 12],
      ['no', 10],
    ]),
  },
  televote: {
    se: ballot([
      ['fi', 12],
      ['no', 8],
    ]),
    no: ballot([['se', 12]]),
    dk: ballot([
      ['se', 12],
      ['se', 8],
    ]),
  },
};

const voters = [
  { code: 'se', name: 'Sweden' },
  { code: 'no', name: 'Norway' },
  { code: 'dk', name: 'Denmark' },
];

const build = (
  overrides: Partial<EventStage> = {},
  stageVotes: Partial<StageVotes> | null = votes,
) => {
  const built = stage(overrides);

  return buildTopPointsData({
    stage: built,
    ranked: built.countries,
    voters,
    votes: stageVotes,
  });
};

describe('buildTopPointsData', () => {
  it('lists who got the top score per channel, most first, givers by name', () => {
    const { lists, sharedTop } = build();

    expect(sharedTop).toBe(12);
    expect(lists.map((list) => list.channel)).toEqual(['jury', 'televote']);

    const [jury, televote] = lists;

    expect(jury.rows).toEqual([
      {
        code: 'se',
        count: 2,
        givers: [
          { code: 'dk', name: 'Denmark', times: 1 },
          { code: 'no', name: 'Norway', times: 1 },
        ],
      },
      {
        code: 'no',
        count: 1,
        givers: [{ code: 'se', name: 'Sweden', times: 1 }],
      },
    ]);
    expect(jury.without.map((entry) => entry.code)).toEqual(['fi']);
    expect(televote.rows.map((row) => [row.code, row.count])).toEqual([
      ['se', 2],
      ['fi', 1],
    ]);
    expect(televote.without.map((entry) => entry.code)).toEqual(['no']);
  });

  it('breaks a tie on the count by the final place', () => {
    const se = country('se', 12, 0);
    const no = country('no', 10, 0);
    const fi = country('fi', 22, 0);
    const ranked = [fi, se, no];
    const built = stage({ countries: ranked });
    const { lists } = buildTopPointsData({
      stage: built,
      ranked,
      voters,
      votes: {
        jury: {
          se: ballot([
            ['fi', 12],
            ['no', 10],
          ]),
          no: ballot([
            ['se', 12],
            ['fi', 10],
          ]),
        },
      },
    });

    expect(lists[0].rows.map((row) => row.code)).toEqual(['fi', 'se']);
  });

  it('reads the top score off the ballots, whatever the points system', () => {
    const { lists, sharedTop } = build(
      {
        countries: [
          country('se', 25, 0),
          country('no', 0, 0),
          country('fi', 18.5, 0),
        ],
      },
      {
        jury: {
          no: ballot([
            ['se', 25],
            ['fi', 18.5],
          ]),
        },
        televote: {},
      },
    );

    expect(lists[0].top).toBe(25);
    expect(lists[0].rows.map((row) => row.code)).toEqual(['se']);
    // No televote ballots at all: only the jury has a top.
    expect(lists[1].top).toBeNull();
    expect(sharedTop).toBe(25);
  });

  it('counts a voter giving one entry the top score twice', () => {
    const { lists } = build(
      {
        countries: [
          country('se', 24, 0),
          country('no', 0, 0),
          country('fi', 0, 0),
        ],
      },
      {
        jury: {
          dk: ballot([
            ['se', 12],
            ['se', 12],
          ]),
        },
      },
    );

    expect(lists[0].rows).toEqual([
      {
        code: 'se',
        count: 2,
        givers: [{ code: 'dk', name: 'Denmark', times: 2 }],
      },
    ]);
  });

  it('drops a channel whose ballots differ from the board', () => {
    // The televote typed in by hand: the board no longer matches.
    const { lists, sharedTop } = build({
      countries: [country('se', 24, 100), entries[1], entries[2]],
    });

    expect(lists[1].top).toBeNull();
    expect(lists[1].rows).toEqual([]);
    expect(sharedTop).toBe(12);
  });

  it('has one list for a single-channel stage', () => {
    const { lists } = build({
      votingMode: StageVotingMode.TELEVOTE_ONLY,
    });

    expect(lists.map((list) => list.channel)).toEqual(['televote']);
  });

  it('has no top without ballots', () => {
    const { lists, sharedTop } = build({}, null);

    expect(lists.every((list) => list.top === null)).toBe(true);
    expect(sharedTop).toBeNull();
  });

  it('gives each channel its own top when they differ', () => {
    const { lists, sharedTop } = build(
      {
        countries: [
          country('se', 12, 25),
          country('no', 0, 0),
          country('fi', 0, 0),
        ],
      },
      {
        jury: { dk: ballot([['se', 12]]) },
        televote: { dk: ballot([['se', 25]]) },
      },
    );

    expect(lists.map((list) => list.top)).toEqual([12, 25]);
    expect(sharedTop).toBeNull();
  });
});
