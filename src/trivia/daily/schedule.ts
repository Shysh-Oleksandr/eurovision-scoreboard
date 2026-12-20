import { createRng, hashString } from '../../state/allocationDraw/rng';
import type { TriviaEntry } from '../triviaIndex';

import type { DayKey } from './dates';
import { DAILY_LEVELS, DailyLevel, levelPools } from './pools';

/**
 * The daily puzzles' answers (`public/data/trivia/daily.json`, written by
 * `yarn gen:trivia-daily`): for each level, one entry a day from the start
 * day. The file only ever grows, so a published day never changes
 * (docs/trivia.md §5).
 */
export type DailySchedule = {
  /** Puzzle #1's day. */
  start: DayKey;
  /** Entry ids per level, one per day from the start. */
  levels: Record<DailyLevel, string[]>;
};

const SEED = 'douzepoints-daily';

/** Days back that can't share the answer's year (a week). */
const YEAR_GAP = 6;

/** Days an answer waits at least before it can come back. */
export const REST_DAYS = 30;

/**
 * Adds one level's days until it has `totalDays`, never touching the days it
 * has. Each day draws from the level's pool, without an entry used since the
 * pool last ran out, the previous day's country, or a year from the last
 * week. Seeded by the level and the day's number, so the same data and days
 * give the same result.
 */
const extendLevel = (
  byId: ReadonlyMap<string, TriviaEntry>,
  pool: readonly string[],
  level: DailyLevel,
  existing: readonly string[],
  totalDays: number,
): string[] => {
  const used = new Set<string>();
  const days = [...existing];
  // When the pool starts over, the latest days' answers wait a while longer.
  const rest = Math.min(REST_DAYS, Math.floor(pool.length / 3));

  // An entry comes back only after the pool has used every other one.
  const unused = () => {
    const left = pool.filter((id) => !used.has(id));

    if (left.length) return left;
    used.clear();
    days.slice(-rest).forEach((id) => used.add(id));

    return pool.filter((id) => !used.has(id));
  };

  // Replay the days already there, with the same resets.
  days.forEach((id) => {
    unused();
    used.add(id);
  });

  for (let puzzle = days.length + 1; puzzle <= totalDays; puzzle += 1) {
    const candidates = unused();
    const yesterday = byId.get(days[puzzle - 2]);
    const recentYears = new Set(
      days.slice(-YEAR_GAP).map((id) => byId.get(id)?.year),
    );
    const notYesterdaysCountry = candidates.filter(
      (id) => byId.get(id)?.code !== yesterday?.code,
    );
    const best = notYesterdaysCountry.filter(
      (id) => !recentYears.has(byId.get(id)?.year),
    );
    // The rules give way only when nothing else is left.
    const pickFrom = best.length
      ? best
      : notYesterdaysCountry.length
      ? notYesterdaysCountry
      : candidates;
    const random = createRng(`${SEED}:${level}:${puzzle}`);
    const id = pickFrom[Math.floor(random() * pickFrom.length)];

    days.push(id);
    used.add(id);
  }

  return days;
};

/** Every level extended to `totalDays`, keeping the days it has. */
export const extendSchedule = (
  entries: readonly TriviaEntry[],
  schedule: DailySchedule,
  totalDays: number,
): DailySchedule => {
  const pools = levelPools(entries);
  const byId = new Map(entries.map((entry) => [entry.id, entry]));

  return {
    start: schedule.start,
    levels: Object.fromEntries(
      DAILY_LEVELS.map((level) => [
        level,
        extendLevel(
          byId,
          pools[level],
          level,
          schedule.levels?.[level] ?? [],
          totalDays,
        ),
      ]),
    ) as Record<DailyLevel, string[]>,
  };
};

/** The number of days every level has. */
export const scheduleLength = (schedule: DailySchedule) =>
  Math.min(...DAILY_LEVELS.map((level) => schedule.levels[level].length));

/**
 * A puzzle's answer at a level: the schedule's, or past its end (an old app
 * bundle) a seeded pick from the level's pool. Undefined before the start.
 */
export const answerIdFor = (
  schedule: DailySchedule,
  puzzle: number,
  level: DailyLevel,
  entries: readonly TriviaEntry[],
): string | undefined => {
  if (puzzle < 1) return undefined;

  const scheduled = schedule.levels[level]?.[puzzle - 1];

  if (scheduled) return scheduled;

  const pool = levelPools(entries)[level];
  const random = createRng(`${SEED}:after-the-schedule:${level}:${puzzle}`);

  return pool[Math.floor(random() * pool.length)];
};

/** A short fingerprint of a schedule's first days (the lock in the tests). */
export const scheduleFingerprint = (schedule: DailySchedule, days: number) =>
  hashString(
    DAILY_LEVELS.map(
      (level) => `${level}:${schedule.levels[level].slice(0, days).join(',')}`,
    ).join('|'),
  )
    .toString(16)
    .padStart(8, '0');
