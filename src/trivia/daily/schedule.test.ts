import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { TriviaData, indexTriviaData } from '../triviaIndex';

import { cluesFor } from './clues';
import { dayOfPuzzle, daysBetween } from './dates';
import { DAILY_LEVELS, levelOf, levelPools } from './pools';
import {
  DailySchedule,
  REST_DAYS,
  answerIdFor,
  extendSchedule,
  scheduleFingerprint,
  scheduleLength,
} from './schedule';
import { SCHEDULE_LOCK } from './scheduleLock';

/*
 * The daily schedule (public/data/trivia/daily.json, `yarn gen:trivia-daily`)
 * against the lock and the rules: a published puzzle never changes, and every
 * day is a fair one at its level.
 */

const triviaDir = path.join(process.cwd(), 'public', 'data', 'trivia');
const data = JSON.parse(
  fs.readFileSync(path.join(triviaDir, 'esc-trivia.json'), 'utf8'),
) as TriviaData;
const schedule = JSON.parse(
  fs.readFileSync(path.join(triviaDir, 'daily.json'), 'utf8'),
) as DailySchedule;
const index = indexTriviaData(data);
const pools = levelPools(data.entries);
const length = scheduleLength(schedule);

describe('the daily schedule', () => {
  it('keeps every published day (the lock)', () => {
    expect(schedule.start).toBe(SCHEDULE_LOCK.start);
    expect(length).toBeGreaterThanOrEqual(SCHEDULE_LOCK.days);
    // A failure here means a day under the lock changed. Before launch,
    // `yarn gen:trivia-daily --rebuild` rewrites the file and the lock
    // together; after it, only appending is allowed.
    expect(scheduleFingerprint(schedule, SCHEDULE_LOCK.days)).toBe(
      SCHEDULE_LOCK.fingerprint,
    );
  });

  it('gives every level the same number of days, three years ahead', () => {
    DAILY_LEVELS.forEach((level) =>
      expect(schedule.levels[level], level).toHaveLength(length),
    );
    expect(
      daysBetween(schedule.start, dayOfPuzzle(length, schedule.start)),
    ).toBeGreaterThanOrEqual(3 * 365);
  });

  describe.each(DAILY_LEVELS.map((level) => [level]))('%s', (level) => {
    const days = schedule.levels[level].map((id) => index.byId.get(id));

    it('has answers from its own pool, each with all six clues', () => {
      days.forEach((entry, i) => {
        expect(entry, `#${i + 1}`).toBeDefined();
        expect(levelOf(entry!), entry!.id).toBe(level);
        expect(cluesFor(index, entry!), entry!.id).toHaveLength(6);
      });
    });

    it('never has the same country two days in a row', () => {
      days.slice(1).forEach((entry, i) => {
        expect(entry?.code, `#${i + 2}`).not.toBe(days[i]?.code);
      });
    });

    it('rarely has the same year twice in a week', () => {
      // Only when the pool is nearly used up do the rules give way.
      const breaks = days.filter((entry, i) =>
        days.slice(Math.max(0, i - 6), i).some((d) => d?.year === entry?.year),
      ).length;

      expect(breaks / days.length).toBeLessThan(0.025);
    });

    it('uses the whole pool once before any answer comes back', () => {
      const first = days.slice(0, pools[level].length).map((d) => d?.id);

      expect(new Set(first).size).toBe(pools[level].length);
    });

    it(`never brings an answer back within ${REST_DAYS} days`, () => {
      days.forEach((entry, i) => {
        const window = days.slice(Math.max(0, i - REST_DAYS), i);

        expect(
          window.map((d) => d?.id),
          `#${i + 1} ${entry?.id}`,
        ).not.toContain(entry?.id);
      });
    });
  });

  it('shares no answer between levels on a day', () => {
    for (let i = 0; i < length; i += 1) {
      const today = DAILY_LEVELS.map((level) => schedule.levels[level][i]);

      expect(new Set(today).size, `#${i + 1}`).toBe(3);
    }
  });

  it('only ever grows: extending keeps every day', () => {
    const longer = extendSchedule(data.entries, schedule, length + 60);

    DAILY_LEVELS.forEach((level) => {
      expect(longer.levels[level].slice(0, length)).toEqual(
        schedule.levels[level],
      );
      expect(longer.levels[level]).toHaveLength(length + 60);
    });
    expect(extendSchedule(data.entries, schedule, length + 60)).toEqual(longer);
  });

  it("still has an answer past its end, from the level's pool", () => {
    const puzzle = length + 10;

    DAILY_LEVELS.forEach((level) => {
      const id = answerIdFor(schedule, puzzle, level, data.entries);

      expect(pools[level]).toContain(id);
      expect(answerIdFor(schedule, puzzle, level, data.entries)).toBe(id);
    });
    expect(answerIdFor(schedule, 1, 'easy', data.entries)).toBe(
      schedule.levels.easy[0],
    );
    expect(answerIdFor(schedule, 0, 'easy', data.entries)).toBeUndefined();
  });
});

describe('the levels', () => {
  it('split every final entry since 1975 into three pools', () => {
    const finals = data.entries.filter(
      (e) => e.year >= 1975 && e.final?.place !== undefined,
    );

    expect(pools.easy.length + pools.medium.length + pools.hard.length).toBe(
      finals.length,
    );
    expect(pools.easy).toHaveLength(160);
  });

  it('put recent top 10s in Easy, 2000 on in Medium, the classics in Hard', () => {
    expect(levelOf(index.byId.get('2013-DK')!)).toBe('easy');
    expect(levelOf(index.byId.get('2014-FI')!)).toBe('medium'); // 11th
    expect(levelOf(index.byId.get('2004-SE')!)).toBe('medium');
    expect(levelOf(index.byId.get('1999-DE')!)).toBe('hard');
    expect(levelOf(index.byId.get('1974-SE')!)).toBeNull();
  });
});
