import { describe, expect, it } from 'vitest';

import { availableLibraryFinals, nextUnfinishedFinal } from './seasonFacts';
import type { ContestSeason, SeasonContestSummary } from './types';

import type { LineupSummary } from '@/types/lineupLibrary';

/*
 * Mock 02 §5: a national final's end offers "Next: <the next unfinished
 * national final>", in the row's order; with none left, Back to the main
 * contest is the one filled button.
 */

const contest = (
  _id: string,
  name: string,
  extra: Partial<SeasonContestSummary> = {},
): SeasonContestSummary => ({
  _id,
  name,
  seasonRole: 'national-final',
  hostingCountryCode: 'XX',
  stageNames: ['Final'],
  isSimulationStarted: false,
  ...extra,
});

const season = (
  countries: ContestSeason['countries'],
  contests: SeasonContestSummary[],
) =>
  ({
    _id: 's',
    name: 'Eurovision 2027 season',
    year: 2027,
    mainContestId: 'main',
    countries,
    contests: [
      contest('main', 'Eurovision', { seasonRole: 'main' }),
      ...contests,
    ],
  } as unknown as ContestSeason);

const nf = (contestId?: string) => ({
  selection: 'national-final' as const,
  entrySource: 'made-up' as const,
  ...(contestId ? { contestId } : {}),
});

describe('nextUnfinishedFinal', () => {
  it('names the next unfinished final in the row, never the open one', () => {
    const s = season(
      { SE: nf('mf'), NO: nf('mgp'), UA: nf('vidbir'), PL: nf() },
      [
        contest('mf', 'Melodifestivalen', {
          winner: { code: 'x', name: 'Alva' } as SeasonContestSummary['winner'],
        }),
        contest('mgp', 'Melodi Grand Prix', { currentStageIndex: 0 }),
        contest('vidbir', 'Vidbir'),
      ],
    );

    // In progress first, then not started, alphabetically: MGP, Vidbir.
    expect(nextUnfinishedFinal(s, 'mf')?._id).toBe('mgp');
    expect(nextUnfinishedFinal(s, 'mgp')?._id).toBe('vidbir');
  });

  it('skips withdrawn countries and finals not set up', () => {
    const s = season(
      {
        SE: nf('mf'),
        NO: {
          selection: 'withdrawn',
          entrySource: 'made-up',
          contestId: 'mgp',
        },
        PL: nf(),
      },
      [contest('mf', 'Melodifestivalen'), contest('mgp', 'Melodi Grand Prix')],
    );

    expect(nextUnfinishedFinal(s, 'mf')).toBeUndefined();
  });
});

describe('availableLibraryFinals', () => {
  const lineup = (_id: string, countryCode: string) =>
    ({ _id, countryCode } as LineupSummary);

  it('offers one lineup per country that can take a national final', () => {
    const s = season(
      {
        SE: nf('mf'),
        NO: { selection: 'internal', entrySource: 'edition' },
        PL: nf(),
        UA: { selection: 'withdrawn', entrySource: 'made-up' },
      },
      [contest('mf', 'Melodifestivalen')],
    );
    const lineups = [
      lineup('mf', 'SE'), // has its final already
      lineup('mgp', 'NO'),
      lineup('mgp-2', 'NO'), // a second show of the same country
      lineup('pl', 'PL'), // chosen, not set up
      lineup('vidbir', 'UA'), // withdrawn
      lineup('dora', 'HR'), // not in the main contest
    ];

    expect(availableLibraryFinals(s, lineups).map((l) => l._id)).toEqual([
      'mgp',
      'pl',
    ]);
  });
});
