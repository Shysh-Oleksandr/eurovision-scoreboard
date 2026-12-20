import type { TriviaEntry } from '../triviaIndex';

import { MarkState, markGuess } from './compare';
import type { DailyGuess } from './game';

/**
 * The shared result: no names or flags, one row of three marks per guess
 * (country, year, place). Hearts, for Eurovision's heart, rather than the
 * squares every daily game posts (owner, 2026-12-01).
 */
export const SHARE_MARKS: Record<MarkState | 'skip', string> = {
  hit: '💚',
  near: '💛',
  miss: '🖤',
  skip: '⬜',
};

/** The site's link to today's puzzle. */
export const DAILY_SHARE_URL = 'https://douzepoints.app/?daily=1';

/** One row per counted guess; a skip is three ⬜. */
export const shareRows = (
  guesses: readonly DailyGuess[],
  answer: TriviaEntry,
  entryOf: (id: string) => TriviaEntry | undefined,
): string[] =>
  guesses.map((id) => {
    const guess = id === null ? undefined : entryOf(id);

    if (!guess) return SHARE_MARKS.skip.repeat(3);

    const marks = markGuess(guess, answer);

    return [marks.country, marks.year.state, marks.place.state]
      .map((state) => SHARE_MARKS[state])
      .join('');
  });

/** The text to share: the (translated) title line, the rows, the link. */
export const buildShareText = (
  title: string,
  rows: readonly string[],
  url = DAILY_SHARE_URL,
) => [title, ...rows, url].join('\n');
