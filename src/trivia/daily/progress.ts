import { DAILY_POINTS, DailyGuess, dailyGameState } from './game';
import { DAILY_LEVELS, DailyLevel } from './pools';

/**
 * A player's daily puzzles: what they scored at each level each day, and
 * each level's latest game. Kept on the device and, signed in, in the
 * account's preferences (`trivia` section, docs/trivia.md §7). Streaks and
 * stats are worked out from the results, never stored, so two devices merge
 * by joining their results.
 */

/** Finished puzzles: `<puzzle>:<level>` → points (0 for a miss). */
export type DailyResults = Record<string, number>;

/** A level's latest puzzle started: its guesses, its points once finished. */
export type DailyCurrent = {
  puzzle: number;
  guesses: DailyGuess[];
  points?: number;
};

export type DailyProgress = {
  results: DailyResults;
  /** Each level's latest game. */
  current?: Partial<Record<DailyLevel, DailyCurrent>>;
  /**
   * Complete the scoreboard's finished rows: entry id → points (0 for a
   * missed row). Not part of the streak.
   */
  boards?: Record<string, number>;
  /**
   * The road to douze points' finished tiles: entry id → points (0 for a
   * miss). Not part of the streak.
   */
  road?: Record<string, number>;
};

const isPoints = (value: unknown): value is number =>
  typeof value === 'number' &&
  (value === 0 || (DAILY_POINTS as readonly number[]).includes(value));

const KEY = /^(\d+):(easy|medium|hard)$/;

export const resultKey = (puzzle: number, level: DailyLevel) =>
  `${puzzle}:${level}`;

const parseKey = (key: string) => {
  const match = KEY.exec(key);

  return match
    ? { puzzle: Number(match[1]), level: match[2] as DailyLevel }
    : null;
};

/** The valid results, parsed. */
const entriesOf = (results: DailyResults) =>
  Object.entries(results ?? {}).flatMap(([key, points]) => {
    const parsed = parseKey(key);

    return parsed && isPoints(points) ? [{ ...parsed, points }] : [];
  });

/** A finished puzzle's points at a level, or undefined. */
export const resultOf = (
  results: DailyResults,
  puzzle: number,
  level: DailyLevel,
): number | undefined => {
  const points = results[resultKey(puzzle, level)];

  return isPoints(points) ? points : undefined;
};

/** The puzzle numbers with at least one level finished. */
const playedDays = (results: DailyResults) =>
  new Set(entriesOf(results).map((entry) => entry.puzzle));

/**
 * Days in a row with a finished puzzle at any level (solved or not), up to
 * today, or up to yesterday while today isn't played yet: it breaks only once
 * a whole day passes without a puzzle.
 */
export const streakOf = (results: DailyResults, today: number) => {
  const days = playedDays(results);
  let day = days.has(today) ? today : today - 1;
  let streak = 0;

  while (days.has(day)) {
    streak += 1;
    day -= 1;
  }

  return streak;
};

export const bestStreakOf = (results: DailyResults) => {
  const days = [...playedDays(results)].sort((a, b) => a - b);
  let best = 0;
  let run = 0;

  days.forEach((day, i) => {
    run = i > 0 && days[i - 1] === day - 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });

  return best;
};

export type DailyStats = {
  played: number;
  solved: number;
  /** Puzzles per score: 12, 10, 8, 7, 6, 5 and 0. */
  scores: Record<number, number>;
};

/** Played, solved and puzzles per score, at one level or all of them. */
export const statsOf = (
  results: DailyResults,
  level?: DailyLevel,
): DailyStats => {
  const scores: Record<number, number> = Object.fromEntries(
    [...DAILY_POINTS, 0].map((points) => [points, 0]),
  );
  let played = 0;

  entriesOf(results).forEach((entry) => {
    if (level && entry.level !== level) return;
    played += 1;
    scores[entry.points] += 1;
  });

  return { played, solved: played - scores[0], scores };
};

const isFinished = (current: DailyCurrent) => isPoints(current.points);

/** Of two copies of a level's game, the one to keep. */
const pickCurrent = (a: DailyCurrent, b: DailyCurrent): DailyCurrent => {
  if (a.puzzle !== b.puzzle) return a.puzzle > b.puzzle ? a : b;
  // Played to the end on two devices: the better result.
  if (isFinished(a) && isFinished(b)) {
    return (b.points ?? 0) > (a.points ?? 0) ? b : a;
  }
  if (isFinished(a) !== isFinished(b)) return isFinished(a) ? a : b;

  // Guesses only grow, so the longer copy has the other's.
  return b.guesses.length > a.guesses.length ? b : a;
};

/**
 * Two copies of the progress joined (this device's and the account's):
 * every finished puzzle from either (the better score when both have one),
 * and each level's latest game. Never loses a day.
 */
export const mergeProgress = (
  a: DailyProgress,
  b: DailyProgress,
): DailyProgress => {
  const results: DailyResults = {};

  [a.results, b.results].forEach((source) => {
    entriesOf(source).forEach(({ puzzle, level, points }) => {
      const key = resultKey(puzzle, level);

      results[key] = Math.max(results[key] ?? 0, points);
    });
  });

  const current: Partial<Record<DailyLevel, DailyCurrent>> = {};

  // A finished game is a result, whichever copy finished it, even when the
  // other copy has a later day's game.
  [a.current, b.current].forEach((games) =>
    DAILY_LEVELS.forEach((level) => {
      const game = games?.[level];
      const key = game && resultKey(game.puzzle, level);

      if (game && key && isFinished(game) && !isPoints(results[key])) {
        results[key] = game.points as number;
      }
    }),
  );

  DAILY_LEVELS.forEach((level) => {
    const left = a.current?.[level];
    const right = b.current?.[level];
    const kept = left && right ? pickCurrent(left, right) : left ?? right;

    if (kept) current[level] = kept;
  });

  // Per entry, the better score of the two.
  const best = (
    left?: Record<string, number>,
    right?: Record<string, number>,
  ) => {
    const out: Record<string, number> = {};

    [left, right].forEach((source) =>
      Object.entries(source ?? {}).forEach(([id, points]) => {
        if (!isPoints(points)) return;
        out[id] = Math.max(out[id] ?? 0, points);
      }),
    );

    return out;
  };
  const boards = best(a.boards, b.boards);
  const road = best(a.road, b.road);

  return {
    results,
    ...(Object.keys(current).length ? { current } : {}),
    ...(Object.keys(boards).length ? { boards } : {}),
    ...(Object.keys(road).length ? { road } : {}),
  };
};

/**
 * The road's finished tiles, with any this device finished that the progress
 * lost: the kept guesses (`roadGuesses`) of a finished tile give its points.
 * Repairs the copies a finished daily puzzle wiped (before 2026-12-23,
 * `applyGuess` dropped `road`). The same object when nothing was missing.
 */
export const withKeptRoadTiles = (
  progress: DailyProgress,
  kept: Record<string, DailyGuess[]> | undefined,
): DailyProgress => {
  const found: Record<string, number> = {};

  Object.entries(kept ?? {}).forEach(([id, guesses]) => {
    if (!Array.isArray(guesses) || progress.road?.[id] !== undefined) return;
    const { points } = dailyGameState(guesses, id);

    if (points !== null) found[id] = points;
  });

  return Object.keys(found).length
    ? { ...progress, road: { ...progress.road, ...found } }
    : progress;
};

/**
 * A canonical string of the progress (keys in order, absent fields alike),
 * to tell whether two copies hold the same thing.
 */
export const progressKey = (progress: DailyProgress): string =>
  JSON.stringify({
    results: entriesOf(progress.results)
      .map(({ puzzle, level, points }) => [resultKey(puzzle, level), points])
      .sort((x, y) => String(x[0]).localeCompare(String(y[0]))),
    current: DAILY_LEVELS.map((level) => {
      const game = progress.current?.[level];

      return game ? [game.puzzle, game.guesses, game.points ?? null] : null;
    }),
    boards: Object.entries(progress.boards ?? {})
      .filter(([, points]) => isPoints(points))
      .sort((x, y) => x[0].localeCompare(y[0])),
    road: Object.entries(progress.road ?? {})
      .filter(([, points]) => isPoints(points))
      .sort((x, y) => x[0].localeCompare(y[0])),
  });
