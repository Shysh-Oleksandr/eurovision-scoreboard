/**
 * The published part of the daily schedule (public/data/trivia/daily.json):
 * its start and a fingerprint of its first days. schedule.test.ts fails when
 * the file disagrees, so a published puzzle can't change by accident.
 * Written by `yarn gen:trivia-daily` on its first run or a --rebuild
 * (before launch only); appended days don't change it.
 */
export const SCHEDULE_LOCK = {
  start: '2026-12-20',
  days: 1096,
  fingerprint: 'd47e76d8',
} as const;
