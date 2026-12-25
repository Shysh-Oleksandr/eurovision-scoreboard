import { describe, expect, it } from 'vitest';

import { DailyLevel } from './pools';
import {
  DailyResults,
  bestStreakOf,
  mergeProgress,
  progressKey,
  resultOf,
  statsOf,
  streakOf,
  withKeptRoadTiles,
} from './progress';

/** Results for a run of puzzle numbers at a level, all with the same points. */
const run = (
  from: number,
  to: number,
  points = 8,
  level: DailyLevel = 'easy',
): DailyResults =>
  Object.fromEntries(
    Array.from({ length: to - from + 1 }, (_, i) => [
      `${from + i}:${level}`,
      points,
    ]),
  );

describe('the streak', () => {
  it('counts days in a row up to today', () => {
    expect(streakOf(run(30, 42), 42)).toBe(13);
  });

  it('counts a day once, whichever levels were played', () => {
    expect(streakOf({ ...run(40, 42), ...run(41, 42, 5, 'hard') }, 42)).toBe(3);
    // Medium only on 41 keeps the run going.
    expect(
      streakOf(
        { ...run(40, 40), ...run(41, 41, 7, 'medium'), ...run(42, 42) },
        42,
      ),
    ).toBe(3);
  });

  it("isn't broken yet by today's unplayed puzzles", () => {
    expect(streakOf(run(30, 41), 42)).toBe(12);
  });

  it('breaks once a whole day passes without a puzzle', () => {
    expect(streakOf(run(30, 40), 42)).toBe(0);
    expect(streakOf({ ...run(30, 40), '42:hard': 10 }, 42)).toBe(1);
  });

  it('counts a missed puzzle (nul points) as played', () => {
    expect(streakOf({ ...run(30, 41), '42:easy': 0 }, 42)).toBe(13);
  });

  it('is nothing for a new player, and ignores what is no result', () => {
    expect(streakOf({}, 42)).toBe(0);
    expect(streakOf({ '42:easy': 9, '41:extreme': 8, 40: 8 }, 42)).toBe(0);
  });

  it('keeps the best run', () => {
    expect(bestStreakOf({ ...run(1, 21), ...run(23, 35, 5, 'medium') })).toBe(
      21,
    );
    expect(bestStreakOf({})).toBe(0);
  });
});

describe('the stats', () => {
  const results: DailyResults = {
    ...run(1, 3, 12),
    ...run(4, 6, 0),
    ...run(1, 2, 7, 'hard'),
  };

  it('counts played, solved and each score at one level', () => {
    expect(statsOf(results, 'easy')).toEqual({
      played: 6,
      solved: 3,
      scores: { 12: 3, 10: 0, 8: 0, 7: 0, 6: 0, 5: 0, 0: 3 },
    });
    expect(statsOf(results, 'hard').played).toBe(2);
    expect(statsOf(results, 'medium').played).toBe(0);
  });

  it('counts every level without one', () => {
    expect(statsOf(results).played).toBe(8);
  });

  it('reads one result', () => {
    expect(resultOf(results, 2, 'hard')).toBe(7);
    expect(resultOf(results, 2, 'medium')).toBeUndefined();
  });
});

describe('a day played on two devices', () => {
  it('keeps every finished puzzle from both', () => {
    const phone = { results: { '40:easy': 10, '41:easy': 8 } };
    const laptop = { results: { '39:hard': 12, '41:easy': 8, '42:medium': 7 } };

    expect(mergeProgress(phone, laptop).results).toEqual({
      '39:hard': 12,
      '40:easy': 10,
      '41:easy': 8,
      '42:medium': 7,
    });
  });

  it("keeps each level's longer game in progress", () => {
    const phone = {
      results: {},
      current: {
        easy: { puzzle: 42, guesses: ['2012-SE', '2019-NO'] },
        hard: { puzzle: 42, guesses: [null, null] },
      },
    };
    const laptop = {
      results: {},
      current: {
        easy: { puzzle: 42, guesses: ['2012-SE', '2019-NO', null] },
        hard: { puzzle: 42, guesses: [null] },
      },
    };
    const merged = mergeProgress(phone, laptop);

    expect(merged.current?.easy?.guesses).toHaveLength(3);
    expect(merged.current?.hard?.guesses).toHaveLength(2);
    expect(mergeProgress(laptop, phone)).toEqual(merged);
  });

  it('keeps a finished game over one still going, and records it', () => {
    const finished = {
      results: {},
      current: {
        medium: {
          puzzle: 42,
          guesses: ['2012-SE', '2019-NO', '2013-DK'],
          points: 8,
        },
      },
    };
    const started = {
      results: {},
      current: { medium: { puzzle: 42, guesses: ['2012-SE', null, null] } },
    };
    const merged = mergeProgress(started, finished);

    expect(merged.current?.medium).toEqual(finished.current.medium);
    expect(merged.results).toEqual({ '42:medium': 8 });
  });

  it('keeps the better result when both finished differently', () => {
    const merged = mergeProgress(
      { results: { '42:easy': 0 } },
      { results: { '42:easy': 12 } },
    );

    expect(merged.results['42:easy']).toBe(12);
  });

  it("keeps the latest day's game per level", () => {
    const merged = mergeProgress(
      {
        results: {},
        current: { easy: { puzzle: 41, guesses: [], points: 8 } },
      },
      { results: {}, current: { easy: { puzzle: 42, guesses: ['x'] } } },
    );

    expect(merged.current?.easy?.puzzle).toBe(42);
    expect(merged.results).toEqual({ '41:easy': 8 });
  });

  it('keeps every road tile and year row from both, the better score each', () => {
    const merged = mergeProgress(
      { results: {}, road: { '2013-DK': 8, '2014-AT': 0 }, boards: { a: 5 } },
      { results: {}, road: { '2013-DK': 12, '2017-PT': 10 }, boards: { b: 7 } },
    );

    expect(merged.road).toEqual({ '2013-DK': 12, '2014-AT': 0, '2017-PT': 10 });
    expect(merged.boards).toEqual({ a: 5, b: 7 });
    expect(progressKey(merged)).not.toBe(
      progressKey({ ...merged, road: { '2013-DK': 12 } }),
    );
  });
});

describe('the progress key', () => {
  it('is the same for the same progress, however it was built', () => {
    const a = progressKey({
      results: { '2:easy': 5, '1:hard': 12 },
      current: { easy: { puzzle: 3, guesses: ['x'], points: undefined } },
    });
    const b = progressKey({
      results: { '1:hard': 12, '2:easy': 5 },
      current: { easy: { puzzle: 3, guesses: ['x'] } },
    });

    expect(a).toBe(b);
    expect(progressKey({ results: { '1:hard': 12 } })).not.toBe(a);
  });
});

describe('road tiles kept on the device', () => {
  it('puts back the finished tiles the progress lost', () => {
    const progress = { results: { '3:easy': 8 }, road: { '2019-NL': 12 } };
    const repaired = withKeptRoadTiles(progress, {
      '2019-NL': ['2019-NL'],
      '2018-IL': [null, '2018-IL'],
      '2017-PT': [null, null, null, null, null, null],
      '2016-UA': [null, null],
    });

    expect(repaired.road).toEqual({
      '2019-NL': 12,
      '2018-IL': 10,
      '2017-PT': 0,
    });
    expect(repaired.results).toEqual(progress.results);
  });

  it('never lowers a score the progress has, and changes nothing else', () => {
    const progress = { results: {}, road: { '2018-IL': 5 } };

    expect(withKeptRoadTiles(progress, { '2018-IL': ['2018-IL'] })).toBe(
      progress,
    );
    expect(withKeptRoadTiles(progress, {})).toBe(progress);
    expect(withKeptRoadTiles(progress, undefined)).toBe(progress);
  });
});
