import type { ContestSeason, SeasonContestMeta } from './types';

import { POINTS_ARRAY, SUPPORTED_YEARS } from '@/data/data';
import { loadSongPools, makeUpEntrySong } from '@/data/songGenerator/generator';
import { getFlagPath } from '@/helpers/getFlagPath';
import { lineupNameWithoutYear } from '@/helpers/lineupNames';
import { officialLineupAsContest } from '@/helpers/officialLineup';
import type { QualifierTarget } from '@/models';
import { createRng } from '@/state/allocationDraw/rng';
import type { ContestSnapshot } from '@/types/contestSnapshot';
import type { OfficialLineup } from '@/types/lineupLibrary';

/*
 * A new national final's starting points (spec §4, + National final, in the
 * dialog's order): the library's official lineup, last year's official
 * format with made-up entries, the four generic formats, and one empty
 * final; the last two with the default voters (docs/seasons.md §7).
 */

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
 * `count` made-up entries of a country (ADR 0002: the contest's own), from
 * its name pools, seeded, each with the country's flag: their
 * `customEntriesUsed` and their songs by code.
 */
const madeUpEntries = async (country: string, count: number, seed: string) => {
  const pools = count > 0 ? await loadSongPools() : null;
  const taken = new Set<string>();
  const entries: ContestSnapshot['customEntriesUsed'] = [];
  const songs: Record<string, { song: string }> = {};

  for (let i = 0; pools && i < count; i += 1) {
    const code = `custom-nf-${country.toLowerCase()}-${seed}-${i + 1}`;
    const made = makeUpEntrySong(
      pools,
      country,
      createRng(`${seed}:${country}:${i}`),
      taken,
    );

    entries.push({ code, name: made.artist, flag: getFlagPath(country) });
    songs[code] = { song: made.song };
  }

  return { entries, songs };
};

/** Every string equal to an old code (values and keys) becomes its new one. */
const remapCodes = <T>(value: T, codes: Map<string, string>): T => {
  if (typeof value === 'string')
    return (codes.get(value) ?? value) as unknown as T;
  if (Array.isArray(value))
    return value.map((item) => remapCodes(item, codes)) as unknown as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        codes.get(key) ?? key,
        remapCodes(item, codes),
      ]),
    ) as T;
  }

  return value;
};

/**
 * The official format with made-up entries (spec §4): last year's official
 * lineup of the country keeps its stages, qualification, voters and points,
 * and every entry becomes a made-up one from the country's name pools
 * (seeded), with the country's flag.
 */
export const officialFormatWithMadeUpEntries = async (
  lineup: OfficialLineup,
  {
    year,
    seed,
    theme,
  }: {
    year: number;
    seed: string;
    theme: Pick<SeasonContestMeta, 'standardThemeId' | 'themeId'>;
  },
): Promise<NationalFinalStart> => {
  const country = lineup.countryCode;
  const { entries, songs } = await madeUpEntries(
    country,
    lineup.customEntriesUsed.length,
    seed,
  );
  const codes = new Map(
    lineup.customEntriesUsed.map((entry, i) => [entry.code, entries[i].code]),
  );

  // Its own names for standard countries stay; its entries' songs go.
  const { entrySongs, ...setup } = lineup.setup;
  const keptSongs = Object.fromEntries(
    Object.entries(entrySongs ?? {}).filter(([code]) => !codes.has(code)),
  );

  return {
    meta: {
      name: lineupNameWithoutYear(lineup.name),
      year,
      hostingCountryCode: country,
      kind: 'fictional',
      ...theme,
    },
    snapshot: {
      schemaVersion: 1,
      setup: {
        ...remapCodes(setup, codes),
        baseYear: editionYear(year),
        entrySongs: { ...keptSongs, ...songs },
      },
      customEntriesUsed: entries,
    } as unknown as ContestSnapshot,
  };
};

/** The four generic formats (spec §4); every number is editable afterwards. */
export type GenericFormat = 'one-final' | 'semis' | 'heats' | 'second-chance';
/** A generic format, or one empty final to build ("From scratch"). */
export type StartFormat = GenericFormat | 'scratch';

export type FormatStageKind = 'final' | 'semi' | 'heat' | 'second-chance';

interface FormatStage {
  id: string;
  kind: FormatStageKind;
  /** Semi-final 2, Heat 3. */
  number?: number;
  /** Made-up entries it starts with (a final fed by qualifiers has none). */
  entries: number;
  qualifiesTo?: QualifierTarget[];
}

const FINAL = 'F';
const SECOND_CHANCE = 'SC';

const numbered = (
  kind: 'semi' | 'heat',
  count: number,
  entries: number,
  qualifiesTo: QualifierTarget[],
): FormatStage[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `${kind === 'semi' ? 'SF' : 'H'}${i + 1}`,
    kind,
    number: i + 1,
    entries,
    qualifiesTo,
  }));

export const FORMATS: Record<StartFormat, FormatStage[]> = {
  'one-final': [{ id: FINAL, kind: 'final', entries: 10 }],
  semis: [
    ...numbered('semi', 2, 8, [{ targetStageId: FINAL, amount: 5 }]),
    { id: FINAL, kind: 'final', entries: 0 },
  ],
  heats: [
    ...numbered('heat', 3, 8, [{ targetStageId: FINAL, amount: 3 }]),
    { id: FINAL, kind: 'final', entries: 0 },
  ],
  'second-chance': [
    ...numbered('heat', 5, 6, [
      { targetStageId: FINAL, amount: 0, minRank: 1, maxRank: 2 },
      { targetStageId: SECOND_CHANCE, amount: 0, minRank: 3, maxRank: 4 },
    ]),
    {
      id: SECOND_CHANCE,
      kind: 'second-chance',
      entries: 0,
      qualifiesTo: [{ targetStageId: FINAL, amount: 4 }],
    },
    { id: FINAL, kind: 'final', entries: 0 },
  ],
  scratch: [{ id: FINAL, kind: 'final', entries: 0 }],
};

const qualifierCount = (targets: QualifierTarget[] | undefined, id: string) =>
  (targets ?? [])
    .filter((target) => target.targetStageId === id)
    .reduce(
      (sum, target) =>
        sum +
        (target.minRank && target.maxRank
          ? target.maxRank - target.minRank + 1
          : target.amount),
      0,
    );

/** How many entries a format's stage has once its qualifiers are in. */
const stageSize = (stages: FormatStage[], id: string) =>
  (stages.find((s) => s.id === id)?.entries ?? 0) +
  stages.reduce((sum, s) => sum + qualifierCount(s.qualifiesTo, id), 0);

type PointsItem = { id: number; value: number; showDouzePoints?: boolean };

/**
 * A stage of `size` entries gives at most `size - 1` marks (the stage
 * setup warns otherwise): the highest ones, 12 points first.
 */
const pointsFor = (points: PointsItem[], size: number): PointsItem[] => {
  if (size <= 0 || points.length < size) return points;

  return [...points]
    .sort((a, b) => a.value - b.value)
    .slice(points.length - (size - 1))
    .map((item, id) => ({ ...item, id }));
};

/** What the dialog says about a format: its first stages and the final's size. */
export const formatShape = (format: GenericFormat) => {
  const stages = FORMATS[format];
  const size = (id: string) => stageSize(stages, id);
  const first = stages.filter((s) => s.kind === 'semi' || s.kind === 'heat');

  return {
    /** Semi-finals or heats before the final. */
    stages: first.length,
    /** Entries in each of them. */
    each: first[0]?.entries ?? 0,
    final: size(FINAL),
  };
};

/** English stage names; the dialog passes the fan's language. */
export type StageNamer = (kind: FormatStageKind, number?: number) => string;

const ENGLISH_NAMES: StageNamer = (kind, number) =>
  kind === 'final'
    ? 'Final'
    : kind === 'second-chance'
    ? 'Second chance'
    : `${kind === 'semi' ? 'Semi-final' : 'Heat'} ${number}`;

/** The default voters, chosen from the main contest's countries (spec §4). */
export const defaultNationalFinalVoters = (
  season: ContestSeason,
  countryCode: string,
  seed: string,
): { voters: string[]; voterChannels: Record<string, 'jury' | 'televote'> } => {
  const juries = Object.entries(season.countries)
    .filter(([code, c]) => code !== countryCode && c.selection !== 'withdrawn')
    .map(([code]) => code)
    .filter((code) => !code.startsWith('custom-'))
    .sort(
      (a, b) =>
        createRng(`${seed}:jury:${a}`)() - createRng(`${seed}:jury:${b}`)(),
    )
    .slice(0, JURY_COUNT);

  return {
    voters: [...juries, countryCode],
    voterChannels: {
      ...Object.fromEntries(juries.map((code) => [code, 'jury' as const])),
      [countryCode]: 'televote',
    },
  };
};

/**
 * A new national final in a generic format (or one empty final): made-up
 * entries from the country's name pools (seeded), flagged with the
 * country's flag; 8 jury-only countries from the main contest and the
 * country's own televote, its points × 4; the main contest's theme and
 * jury points.
 */
export const nationalFinalFromFormat = async ({
  format,
  countryCode,
  name,
  season,
  mainMeta,
  mainSnapshot,
  seed,
  stageName = ENGLISH_NAMES,
}: {
  format: StartFormat;
  countryCode: string;
  name: string;
  season: ContestSeason;
  mainMeta: SeasonContestMeta;
  mainSnapshot: ContestSnapshot | undefined;
  seed: string;
  stageName?: StageNamer;
}): Promise<NationalFinalStart> => {
  const stages = FORMATS[format];
  const total = stages.reduce((sum, stage) => sum + stage.entries, 0);
  const { entries, songs } = await madeUpEntries(countryCode, total, seed);
  const codes = entries.map((entry) => entry.code);
  const { voters, voterChannels } = defaultNationalFinalVoters(
    season,
    countryCode,
    seed,
  );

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

  let next = 0;
  const snapshotStages = stages.map((stage, order) => {
    const participants = codes.slice(next, next + stage.entries);

    next += stage.entries;

    return {
      id: stage.id,
      name: stageName(stage.kind, stage.number),
      order,
      participants,
      ...(stage.qualifiesTo ? { qualifiesTo: stage.qualifiesTo } : {}),
      voters,
      voterChannels,
      overrides: {
        pointsSystem: {
          pointsSystem: pointsFor(juryPoints, stageSize(stages, stage.id)),
          televotePointsSystem: pointsFor(
            televotePoints,
            stageSize(stages, stage.id),
          ),
          splitPointsSystem: true,
        },
      },
    };
  });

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
      stages: snapshotStages,
      // The artist is the row's name; the song its second line (ADR 0002).
      entrySongs: songs,
    },
    customEntriesUsed: entries,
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
