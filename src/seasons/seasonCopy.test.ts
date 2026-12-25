import { describe, expect, it } from 'vitest';

import { planSeasonCopy, type CopySource } from './seasonCopy';
import type { ContestSeason } from './types';

import type { ContestSnapshot } from '@/types/contestSnapshot';

/*
 * Spec §4 (Phase 4) and §12: loading someone's public season makes a season
 * of your own, in the app. Start fresh (the default) keeps the countries,
 * lineups and formats with no results; Keep their results keeps them all.
 * Either way it's labelled "Based on <season> by <name>".
 */

const snapshot = (winner?: string): ContestSnapshot =>
  ({
    setup: {
      stages: [{ id: 'GF', name: 'Final', order: 0, participants: [] }],
    },
    customEntriesUsed: [],
    ...(winner
      ? {
          simulation: {
            stages: [],
            results: { currentStageId: 'GF', winnerCountryCode: winner },
            countriesStateByStage: {},
          },
        }
      : {}),
  } as unknown as ContestSnapshot);

const theirs: ContestSeason = {
  _id: 'their-season',
  userId: 'ingrid-id',
  creator: { _id: 'ingrid-id', username: 'ingrid' },
  name: 'Eurovision 2027 season',
  year: 2027,
  description: 'My picks',
  logoUrl: 'https://cdn.example/seasons/logos/ingrid/logo.png',
  isPublic: true,
  likes: 4,
  saves: 2,
  mainContestId: 'their-main',
  openContestId: 'their-mf',
  countries: {
    SE: {
      selection: 'national-final',
      contestId: 'their-mf',
      entry: { artist: 'Alva', song: 'Glasögon', sourceEntryCode: 'custom-1' },
      entrySource: 'season',
    },
    NO: {
      selection: 'internal',
      entry: { artist: 'Ingrid Vold', song: 'Fjell' },
      entrySource: 'season',
    },
    PL: { selection: 'withdrawn', entrySource: 'made-up' },
  },
  contests: [],
};

const source: CopySource = {
  season: theirs,
  contests: [
    {
      id: 'their-main',
      role: 'main',
      meta: {
        name: 'Eurovision',
        year: 2027,
        hostingCountryCode: 'AT',
        logoUrl: 'https://cdn.example/contests/logo.png',
      },
      snapshot: {
        ...snapshot('SE'),
        setup: {
          ...snapshot('SE').setup,
          entrySongs: {
            SE: { artist: 'Alva', song: 'Glasögon' },
            NO: { artist: 'Ingrid Vold', song: 'Fjell' },
          },
        },
      } as ContestSnapshot,
    },
    {
      id: 'their-mf',
      role: 'national-final',
      meta: { name: 'Melodifestivalen', year: 2027, hostingCountryCode: 'SE' },
      snapshot: snapshot('custom-1'),
    },
  ],
};

let counter = 0;
const newId = () => `local-${(counter += 1)}`;

const copy = (keepResults: boolean) =>
  planSeasonCopy(source, {
    keepResults,
    standIns: {
      SE: { entry: { artist: 'Made Up', song: 'Stand-in' }, source: 'made-up' },
    },
    newId,
    now: '2027-01-20T10:00:00.000Z',
  });

describe('planSeasonCopy', () => {
  it('is a new season of yours, based on theirs, private, with new ids', () => {
    const { season, contests } = copy(false);
    const ids = [season._id, ...contests.map((c) => c.id)];

    expect(season.basedOn).toEqual({
      seasonId: 'their-season',
      userId: 'ingrid-id',
      name: 'Eurovision 2027 season',
      username: 'ingrid',
    });
    expect(season.isPublic).toBe(false);
    expect(season.logoUrl).toBeUndefined();
    expect(ids.every((id) => id.startsWith('local-'))).toBe(true);
    expect(ids).not.toContain('their-main');
    expect(new Set(ids).size).toBe(ids.length);

    const main = contests.find((c) => c.role === 'main')!;
    const final = contests.find((c) => c.role === 'national-final')!;

    expect(season.mainContestId).toBe(main.id);
    expect(season.openContestId).toBe(main.id);
    expect(season.countries.SE.contestId).toBe(final.id);
    expect(main.meta.logoUrl).toBeUndefined();
    expect(contests.every((c) => c.seasonId === season._id && c.pending)).toBe(
      true,
    );
    expect(season.contests.map((c) => c._id).sort()).toEqual(
      [main.id, final.id].sort(),
    );
  });

  it('Start fresh: no results, and a national final’s winner goes back to a stand-in', () => {
    const { season, contests } = copy(false);

    expect(contests.every((c) => !c.snapshot.simulation)).toBe(true);
    expect(season.contests.every((c) => !c.winner)).toBe(true);
    expect(season.countries.SE).toEqual({
      selection: 'national-final',
      contestId: expect.any(String),
      entry: { artist: 'Made Up', song: 'Stand-in' },
      entrySource: 'made-up',
    });
    // Choices that aren't results stay: a typed-in song, a withdrawal.
    expect(season.countries.NO.entry).toEqual({
      artist: 'Ingrid Vold',
      song: 'Fjell',
    });
    expect(season.countries.PL.selection).toBe('withdrawn');
    // The main contest sings the stand-in too, not their winner.
    const main = contests.find((c) => c.role === 'main')!;

    expect(main.snapshot.setup.entrySongs).toEqual({
      SE: { artist: 'Made Up', song: 'Stand-in' },
      NO: { artist: 'Ingrid Vold', song: 'Fjell' },
    });
  });

  it('Keep their results: every result and entry as they left them', () => {
    const { season, contests } = copy(true);

    expect(contests.every((c) => !!c.snapshot.simulation)).toBe(true);
    expect(season.countries.SE.entry?.artist).toBe('Alva');
    expect(season.countries.SE.entrySource).toBe('season');
    expect(
      season.contests.find((c) => c.seasonRole === 'national-final')?.winner
        ?.code,
    ).toBe('custom-1');
  });
});
