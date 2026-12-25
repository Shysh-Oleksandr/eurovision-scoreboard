import type { TriviaEntry } from '../triviaIndex';

import type { QuizQuestionType } from './types';

/**
 * How hard a question is, 0 to 1: what kind of question, how long ago, how
 * well known the entry is, and how close the wrong options are to the right
 * one. A round orders its questions by it, easiest first. A heuristic: the
 * weights are a starting point to tune from players' results.
 */

/** How hard each kind of question is, all else equal. */
export const TYPE_DIFFICULTY: Record<QuizQuestionType, number> = {
  winner: 0,
  hostCity: 0.2,
  songCountry: 0.25,
  higherLower: 0.3,
  songArtist: 0.4,
  nulPoints: 0.45,
  artistSong: 0.5,
  cityYear: 0.55,
  slogan: 0.6,
  notQualified: 0.6,
  running: 0.7,
  twelve: 0.75,
  order: 0.8,
};

/** 0 for the newest contests to 1 before 1975. */
export const eraOf = (year: number) =>
  year >= 2016
    ? 0
    : year >= 2010
    ? 0.2
    : year >= 2000
    ? 0.4
    : year >= 1990
    ? 0.6
    : year >= 1975
    ? 0.8
    : 1;

/** 0 for a winner to 1 for the bottom of a final or out in a semi-final. */
export const obscurityOf = (entry: TriviaEntry) => {
  const place = entry.final?.place;

  if (place === undefined) return 1;

  return place === 1
    ? 0
    : place <= 5
    ? 0.25
    : place <= 10
    ? 0.5
    : place <= 18
    ? 0.75
    : 1;
};

/** The entries' mean obscurity (0.5 with none). */
export const meanObscurity = (entries: readonly TriviaEntry[]) =>
  entries.length
    ? entries.reduce((sum, entry) => sum + obscurityOf(entry), 0) /
      entries.length
    : 0.5;

export const questionDifficulty = ({
  type,
  year,
  obscurity = 0.5,
  closeness = 0.5,
}: {
  type: QuizQuestionType;
  year: number;
  /** 0 to 1: how little known the entries are. */
  obscurity?: number;
  /** 0 to 1: how close the wrong options are to the right one. */
  closeness?: number;
}) => {
  const value =
    0.3 * TYPE_DIFFICULTY[type] +
    0.4 * eraOf(year) +
    0.2 * obscurity +
    0.1 * closeness;

  return Math.round(Math.min(1, Math.max(0, value)) * 1000) / 1000;
};
