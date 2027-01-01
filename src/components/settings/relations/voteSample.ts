import { BaseCountry, PointsItem, StageVotingMode } from '@/models';
import { CountryOdds } from '@/state/countriesStore';
import {
  DiasporaSettings,
  findOverride,
  resolveDiaspora,
  upsertOverride,
} from '@/state/scoreboard/diaspora';
import { Vote } from '@/state/scoreboard/types';
import { predefineStageVotes } from '@/state/scoreboard/votesPredefinition';

/** What the vote engine needs besides the relations: the fan's own settings. */
export interface SampleSetup {
  entries: BaseCountry[];
  countryOdds: CountryOdds;
  randomnessLevel: number;
  pointsSpread: number;
  juryPoints: PointsItem[];
  televotePoints: PointsItem[];
  severalPerEntry: boolean;
}

export type SampleChannel = 'jury' | 'televote';
export type SampleVote = Record<SampleChannel, Vote[]>;

/** Votes drawn for an average: steady to about a fifth of a point. */
const DRAWS = 400;
const AVERAGE_SEED = 7;
const MEMO_SIZE = 40;

/**
 * Runs `draw` with `Math.random` starting from a seed, so the same settings
 * show the same numbers and a change shows only what it changed. The engine
 * stays as it is: it runs to its end in here, and nothing else can.
 */
export const withSeed = <T>(seed: number, draw: () => T): T => {
  const { random } = Math;
  let state = seed >>> 0;

  Math.random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);

    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  try {
    return draw();
  } finally {
    Math.random = random;
  }
};

const drawWith = (setup: SampleSetup, voter: string, d: DiasporaSettings) => {
  const diaspora = resolveDiaspora(d);

  return (): SampleVote => {
    const votes = predefineStageVotes(
      setup.entries,
      [{ code: voter, name: voter }],
      StageVotingMode.JURY_AND_TELEVOTE,
      setup.countryOdds,
      setup.randomnessLevel,
      setup.pointsSpread,
      setup.juryPoints,
      setup.televotePoints,
      setup.severalPerEntry,
      diaspora,
    );

    return {
      jury: votes.jury?.[voter] ?? [],
      televote: votes.televote?.[voter] ?? [],
    };
  };
};

/** One possible vote of a country, from the real engine. */
export const exampleVote = (
  setup: SampleSetup,
  voter: string,
  d: DiasporaSettings,
  seed: number,
): SampleVote => withSeed(seed, drawWith(setup, voter, d));

type Averages = Record<SampleChannel, Record<string, number>>;

const memos = new WeakMap<SampleSetup, Map<string, Averages>>();

/** The points a country gives each entry on average, over many votes. */
export const averagePoints = (
  setup: SampleSetup,
  voter: string,
  d: DiasporaSettings,
): Averages => {
  const memo = memos.get(setup) ?? new Map<string, Averages>();
  const key = `${voter}|${JSON.stringify(d)}`;
  const known = memo.get(key);

  memos.set(setup, memo);
  if (known) return known;

  const averages: Averages = { jury: {}, televote: {} };
  const draw = drawWith(setup, voter, d);

  withSeed(AVERAGE_SEED, () => {
    for (let i = 0; i < DRAWS; i += 1) {
      const vote = draw();

      (['jury', 'televote'] as const).forEach((channel) =>
        vote[channel].forEach(({ countryCode, points }) => {
          averages[channel][countryCode] =
            (averages[channel][countryCode] ?? 0) + points / DRAWS;
        }),
      );
    }
  });

  if (memo.size >= MEMO_SIZE) memo.clear();
  memo.set(key, averages);

  return averages;
};

export interface Effect {
  televote: number;
  jury: number;
  /** The same without this relation. */
  televoteWithout: number;
  juryWithout: number;
}

/** What one relation does to the points, by the fan's odds and settings. */
export const relationEffect = (
  setup: SampleSetup,
  from: string,
  to: string,
  d: DiasporaSettings,
): Effect => {
  const now = averagePoints(setup, from, d);
  const without =
    findOverride(d.overrides, from, to)?.affinity === 0
      ? now
      : averagePoints(setup, from, {
          ...d,
          overrides: upsertOverride(d.overrides, from, to, 0),
        });

  return {
    televote: now.televote[to] ?? 0,
    jury: now.jury[to] ?? 0,
    televoteWithout: without.televote[to] ?? 0,
    juryWithout: without.jury[to] ?? 0,
  };
};

/**
 * Two averages to read side by side: whole points, or one decimal when whole
 * ones would hide the difference.
 */
export const readPair = (a: number, b: number): [number, number] => {
  const whole: [number, number] = [Math.round(a), Math.round(b)];

  return whole[0] !== whole[1]
    ? whole
    : [Math.round(a * 10) / 10, Math.round(b * 10) / 10];
};
