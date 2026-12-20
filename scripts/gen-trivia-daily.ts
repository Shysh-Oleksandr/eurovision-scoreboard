/**
 * Writes the daily puzzle's answers, public/data/trivia/daily.json, from the
 * trivia data (`yarn import:trivia`): one entry a day from the start day,
 * three years past the later of today and the start (docs/trivia.md §5).
 *
 * The file only grows. A rerun keeps every day it has and adds days at the
 * end, so a published puzzle never changes, whatever the data does.
 *
 *   yarn gen:trivia-daily                      add days to reach the horizon
 *   yarn gen:trivia-daily --start 2027-01-04   the first run: puzzle #1's day
 *   yarn gen:trivia-daily --rebuild [--start …]
 *       start over (before launch only): rewrites every day and the lock in
 *       src/trivia/daily/scheduleLock.ts, which the tests hold the file to
 *   --unreleased      with --rebuild after puzzle #1's day, while nobody
 *                     has played it yet (the feature isn't released)
 *   --years N                                  the horizon (default 3)
 */
import { existsSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';

import {
  DayKey,
  addDays,
  dayKeyOf,
  daysBetween,
} from '../src/trivia/daily/dates';
import { DAILY_LEVELS } from '../src/trivia/daily/pools';
import {
  DailySchedule,
  extendSchedule,
  scheduleFingerprint,
  scheduleLength,
} from '../src/trivia/daily/schedule';
import type { TriviaData } from '../src/trivia/triviaIndex';

const root = path.join(__dirname, '..');
const dataFile = path.join(root, 'public', 'data', 'trivia', 'esc-trivia.json');
const scheduleFile = path.join(root, 'public', 'data', 'trivia', 'daily.json');
const lockFile = path.join(root, 'src', 'trivia', 'daily', 'scheduleLock.ts');

const args = process.argv.slice(2);
const option = (name: string) => {
  const at = args.indexOf(name);

  return at >= 0 ? args[at + 1] : undefined;
};
const rebuild = args.includes('--rebuild');
// Past puzzle #1's day but not released yet: rebuilding is still safe.
const unreleased = args.includes('--unreleased');
const startArg = option('--start');
const years = Number(option('--years') ?? 3);

const stop = (message: string): never => {
  console.error(message);
  process.exit(1);
};

if (startArg && !/^\d{4}-\d{2}-\d{2}$/.test(startArg)) {
  stop('--start takes a day as YYYY-MM-DD.');
}
if (!Number.isInteger(years) || years < 1)
  stop('--years takes a whole number.');

const data = JSON.parse(readFileSync(dataFile, 'utf8')) as TriviaData;
const existing: DailySchedule | null = existsSync(scheduleFile)
  ? JSON.parse(readFileSync(scheduleFile, 'utf8'))
  : null;
const today = dayKeyOf(new Date());

if (existing && !rebuild && startArg && startArg !== existing.start) {
  stop(
    `The schedule starts on ${existing.start}. Only --rebuild changes that, and only before launch.`,
  );
}
if (
  existing &&
  rebuild &&
  !unreleased &&
  daysBetween(existing.start, today) >= 0
) {
  stop(
    `Puzzle #1 (${existing.start}) is out: published days can't change. Run without --rebuild to add days.`,
  );
}

const start: DayKey =
  startArg ??
  existing?.start ??
  stop('The first run needs --start YYYY-MM-DD (puzzle #1).');
const emptyLevels = { easy: [], medium: [], hard: [] };
const base: DailySchedule =
  existing && !rebuild && existing.levels
    ? existing
    : { start, levels: emptyLevels };

// Three years past the later of today and the start.
const from = daysBetween(start, today) > 0 ? today : start;
const [y, m, d] = from.split('-');
const horizon = addDays(`${Number(y) + years}-${m}-${d}`, -1);
const totalDays = daysBetween(start, horizon) + 1;
const next = extendSchedule(data.entries, base, totalDays);

const weeksOf = (days: readonly string[], indent: string) => {
  // A week per line.
  const weeks: string[] = [];

  for (let i = 0; i < days.length; i += 7) {
    weeks.push(
      `${indent}${days
        .slice(i, i + 7)
        .map((id) => JSON.stringify(id))
        .join(', ')}`,
    );
  }

  return weeks.join(',\n');
};

const format = (schedule: DailySchedule) =>
  `{\n  "start": ${JSON.stringify(
    schedule.start,
  )},\n  "levels": {\n${DAILY_LEVELS.map(
    (level) =>
      `    "${level}": [\n${weeksOf(schedule.levels[level], '      ')}\n    ]`,
  ).join(',\n')}\n  }\n}\n`;

const added = scheduleLength(next) - scheduleLength(base);
const text = format(next);

if (!existing || rebuild || added > 0) writeFileSync(scheduleFile, text);

if (!existing || rebuild) {
  writeFileSync(
    lockFile,
    `/**
 * The published part of the daily schedule (public/data/trivia/daily.json):
 * its start and a fingerprint of its first days. schedule.test.ts fails when
 * the file disagrees, so a published puzzle can't change by accident.
 * Written by \`yarn gen:trivia-daily\` on its first run or a --rebuild
 * (before launch only); appended days don't change it.
 */
export const SCHEDULE_LOCK = {
  start: '${next.start}',
  days: ${scheduleLength(next)},
  fingerprint: '${scheduleFingerprint(next, scheduleLength(next))}',
} as const;
`,
  );
}

console.log(
  `Puzzle #1 on ${next.start}; ${scheduleLength(
    next,
  )} days a level, to ${addDays(next.start, scheduleLength(next) - 1)}. ${
    !existing || rebuild
      ? 'Written from the start, with a new lock.'
      : added > 0
      ? `${added} days added.`
      : 'Nothing to add.'
  }`,
);
