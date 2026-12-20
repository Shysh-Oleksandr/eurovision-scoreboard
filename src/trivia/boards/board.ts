import { artistInitials, titleShape } from '../daily/clues';
import { DailyGuess, dailyGameState } from '../daily/game';
import { isDailyCandidate } from '../daily/pools';
import { TriviaRegion, regionOf } from '../regions';
import {
  TriviaEdition,
  TriviaEntry,
  TriviaIndex,
  slotsOf,
} from '../triviaIndex';

/**
 * Complete the scoreboard (docs/trivia.md §9): every final since 1975 as a
 * scoreboard whose places and points are known and whose countries are
 * hidden. Each row is found like the daily puzzle: six guesses (countries
 * of that final not yet placed), a clue opening per miss, 12, 10, 8, 7, 6 or
 * 5 points, nul points after six misses (the row is then filled anyway).
 */

/** Finished rows: entry id → points (0 when the row was missed). */
export type BoardResults = Record<string, number>;

/** A row's clues, one opening per miss. Place and points are on the row. */
export type RowClue =
  | { kind: 'region'; region: TriviaRegion }
  | { kind: 'running'; running: number; slots: number }
  | { kind: 'title'; words: string[] }
  | { kind: 'initials'; initials: string }
  | { kind: 'artist'; artist: string }
  | { kind: 'song'; song: string };

export type RowClueKind = RowClue['kind'];

export const ROW_CLUE_ORDER: readonly RowClueKind[] = [
  'region',
  'running',
  'title',
  'initials',
  'artist',
  'song',
];

/** The editions with a board: every final since 1975, newest first. */
export const boardYears = (index: TriviaIndex): TriviaEdition[] =>
  [...index.editions.values()]
    .filter((edition) => boardRows(index, edition.year).length > 0)
    .sort((a, b) => b.year - a.year);

/** A final's rows, best place first (shared places in running order). */
export const boardRows = (index: TriviaIndex, year: number): TriviaEntry[] =>
  (index.byYear.get(year) ?? [])
    .filter(isDailyCandidate)
    .sort(
      (a, b) =>
        (a.final?.place ?? 0) - (b.final?.place ?? 0) ||
        (a.final?.running ?? 0) - (b.final?.running ?? 0),
    );

export const rowCluesFor = (
  index: TriviaIndex,
  entry: TriviaEntry,
): RowClue[] => {
  const edition = index.editions.get(entry.year);

  return [
    { kind: 'region', region: regionOf(entry.code) ?? 'beyondEurope' },
    {
      kind: 'running',
      running: entry.final?.running ?? 0,
      slots: (edition && slotsOf(edition, 'GF')) ?? 0,
    },
    { kind: 'title', words: titleShape(entry.song) },
    { kind: 'initials', initials: artistInitials(entry.artist) },
    { kind: 'artist', artist: entry.artist },
    { kind: 'song', song: entry.song },
  ];
};

export type BoardProgress = {
  /** Rows finished, found or missed. */
  done: number;
  found: number;
  rows: number;
  points: number;
  /** The most a board can score: 12 a row. */
  best: number;
  complete: boolean;
};

export const boardProgressOf = (
  rows: readonly TriviaEntry[],
  results: BoardResults,
): BoardProgress => {
  let done = 0;
  let found = 0;
  let points = 0;

  rows.forEach((entry) => {
    const result = results[entry.id];

    if (result === undefined) return;
    done += 1;
    points += result;
    if (result > 0) found += 1;
  });

  return {
    done,
    found,
    rows: rows.length,
    points,
    best: rows.length * 12,
    complete: rows.length > 0 && done === rows.length,
  };
};

/**
 * The countries a row can still be: the final's entries not placed yet
 * (found or missed), without the row's wrong guesses.
 */
export const rowCandidates = (
  rows: readonly TriviaEntry[],
  results: BoardResults,
  guesses: readonly DailyGuess[],
): TriviaEntry[] => {
  const guessed = new Set(guesses);

  return rows
    .filter(
      (entry) => results[entry.id] === undefined && !guessed.has(entry.id),
    )
    .sort((a, b) => a.code.localeCompare(b.code));
};

/** A row's game: the daily's rules, the row's entry as the answer. */
export const rowGameState = (
  entry: TriviaEntry,
  guesses: readonly DailyGuess[],
) => dailyGameState(guesses, entry.id);

/** The first unfinished row, from the top. */
export const nextOpenRow = (
  rows: readonly TriviaEntry[],
  results: BoardResults,
  after?: string,
): TriviaEntry | undefined => {
  const start = after ? rows.findIndex((entry) => entry.id === after) + 1 : 0;
  const open = (entry: TriviaEntry) => results[entry.id] === undefined;

  return rows.slice(start).find(open) ?? rows.find(open);
};
