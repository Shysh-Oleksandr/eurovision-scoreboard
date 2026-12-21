import type { ContestSeason, SeasonContestMeta } from './types';

import { POINTS_ARRAY, SUPPORTED_YEARS } from '@/data/data';
import { loadSongPools, makeUpEntrySong } from '@/data/songGenerator/generator';
import { getFlagPath } from '@/helpers/getFlagPath';
import { officialLineupAsContest } from '@/helpers/officialLineup';
import { createRng } from '@/state/allocationDraw/rng';
import type { ContestSnapshot } from '@/types/contestSnapshot';
import type { OfficialLineup } from '@/types/lineupLibrary';

/*
 * A new national final's starting points (spec §4, + National final). The
 * full set (official formats, the four generic formats, a name field per
 * format) is Phase 3 (issue 22); these two are what Phase 2's countries
 * board and row need: the library's official lineup, and one final of
 * made-up entries with the default voters.
 */

/** Ten entries, as the generic "One final". */
const ONE_FINAL_SIZE = 10;
/** Jury-only countries from the main contest (never the country itself). */
const JURY_COUNT = 8;
/** The country's own televote is one ballot on a larger scale. */
const TELEVOTE_SCALE = 4;

/** A year the app has a lineup for (stored years may be strings). */
const editionYear = (year: number | string | undefined) => {
  const value = Number(year);

  return SUPPORTED_YEARS.includes(value) ? value : Math.max(...SUPPORTED_YEARS);
};

export interface NationalFinalStart {
  meta: SeasonContestMeta;
  snapshot: ContestSnapshot;
}

/** The library's official lineup, as the national final's own copy. */
export const fromOfficialLineup = (
  lineup: OfficialLineup,
  theme: Pick<SeasonContestMeta, 'standardThemeId' | 'themeId'>,
): NationalFinalStart => {
  const { contest, snapshot } = officialLineupAsContest(lineup);

  return {
    meta: {
      name: contest.name,
      year: lineup.year,
      hostingCountryCode: lineup.countryCode,
      kind: 'real',
      ...theme,
    },
    snapshot: {
      ...snapshot,
      setup: {
        ...snapshot.setup,
        baseYear: editionYear(snapshot.setup.baseYear ?? lineup.year),
      },
    } as ContestSnapshot,
  };
};

/**
 * One final of ten made-up entries from the country's name pools (seeded),
 * flagged with the country's flag; 8 jury-only countries from the main
 * contest and the country's own televote, its points × 4; the main
 * contest's theme and jury points.
 */
export const madeUpOneFinal = async ({
  countryCode,
  name,
  season,
  mainMeta,
  mainSnapshot,
  seed,
}: {
  countryCode: string;
  name: string;
  season: ContestSeason;
  mainMeta: SeasonContestMeta;
  mainSnapshot: ContestSnapshot | undefined;
  seed: string;
}): Promise<NationalFinalStart> => {
  const pools = await loadSongPools();
  const taken = new Set<string>();
  const codes = Array.from(
    { length: ONE_FINAL_SIZE },
    (_, i) => `custom-nf-${countryCode.toLowerCase()}-${seed}-${i + 1}`,
  );
  const songs = codes.map((_, i) =>
    makeUpEntrySong(
      pools,
      countryCode,
      createRng(`${seed}:${countryCode}:${i}`),
      taken,
    ),
  );

  const juries = Object.entries(season.countries)
    .filter(([code, c]) => code !== countryCode && c.selection !== 'withdrawn')
    .map(([code]) => code)
    .filter((code) => !code.startsWith('custom-'))
    .sort(
      (a, b) =>
        createRng(`${seed}:jury:${a}`)() - createRng(`${seed}:jury:${b}`)(),
    )
    .slice(0, JURY_COUNT);

  const juryPoints =
    mainSnapshot?.setup.pointsSystem ??
    POINTS_ARRAY.map((value, id) => ({
      id,
      value,
      ...(value === 12 ? { showDouzePoints: true } : {}),
    }));
  const televotePoints = juryPoints.map((p) => ({
    ...p,
    value: p.value * TELEVOTE_SCALE,
  }));

  const snapshot = {
    schemaVersion: 1,
    setup: {
      baseYear: editionYear(mainSnapshot?.setup.baseYear ?? season.year),
      ...(mainSnapshot?.setup.contestType
        ? { contestType: mainSnapshot.setup.contestType }
        : {}),
      ...(mainSnapshot?.setup.pointsSystem
        ? { pointsSystem: mainSnapshot.setup.pointsSystem }
        : {}),
      stages: [
        {
          id: 'GF',
          name: 'Final',
          order: 0,
          participants: codes,
          voters: [...juries, countryCode],
          voterChannels: {
            ...Object.fromEntries(juries.map((code) => [code, 'jury'])),
            [countryCode]: 'televote',
          },
          overrides: {
            pointsSystem: {
              pointsSystem: juryPoints,
              televotePointsSystem: televotePoints,
              splitPointsSystem: true,
            },
          },
        },
      ],
      // The artist is the row's name; the song its second line (ADR 0002).
      entrySongs: Object.fromEntries(
        codes.map((code, i) => [code, { song: songs[i].song }]),
      ),
    },
    customEntriesUsed: codes.map((code, i) => ({
      code,
      name: songs[i].artist,
      flag: getFlagPath(countryCode),
    })),
  } as unknown as ContestSnapshot;

  return {
    meta: {
      name,
      year: mainMeta.year ?? season.year,
      hostingCountryCode: countryCode,
      kind: 'fictional',
      ...(mainMeta.themeId
        ? { themeId: mainMeta.themeId }
        : mainMeta.standardThemeId
        ? { standardThemeId: mainMeta.standardThemeId }
        : {}),
    },
    snapshot,
  };
};
