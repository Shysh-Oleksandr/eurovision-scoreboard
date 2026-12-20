import { TriviaRegion, regionOf } from '../regions';
import { TriviaEntry, TriviaIndex } from '../triviaIndex';

import { DailyLevel, isDailyCandidate } from './pools';

/**
 * The daily puzzle's six clues, as data: the interface words them
 * (docs/trivia.md §6). One shows at the start; each miss or skip opens the
 * next. They narrow fast on purpose: by the third (the year) a fan picks
 * among a few countries, and the last names the country, so nearly everyone
 * gets there.
 */
export type DailyClue =
  /** "The 2010s, the Nordics". */
  | { kind: 'eraRegion'; decade: number; region: TriviaRegion }
  /** "Won the final with 281 points", "Shared 5th in the final, 170 points". */
  | { kind: 'result'; place: number; points: number; shared: boolean }
  /** "2013, in Malmö". */
  | { kind: 'yearCity'; year: number; city: string }
  /**
   * The song title's shape: each word's first letter, the rest blanked
   * ("O_____", "T________"); punctuation stays.
   */
  | { kind: 'title'; words: string[] }
  /** "E. d. F." */
  | { kind: 'initials'; initials: string }
  /** The country itself. */
  | { kind: 'country'; code: string };

export type DailyClueKind = DailyClue['kind'];

export const CLUE_ORDER: readonly DailyClueKind[] = [
  'eraRegion',
  'result',
  'yearCity',
  'title',
  'initials',
  'country',
];

const LETTER = /[\p{L}\p{N}]/u;

/** A blank in the title's shape. */
export const TITLE_BLANK = '_';

/**
 * The first letter of each word of a name, as written: "Emmelie de Forest"
 * is "E. d. F.", "Rollo & King" is "R. & K.". A word without a letter or
 * digit ("&", "+") stays as it is.
 */
export const artistInitials = (artist: string) =>
  artist
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const letter = word.match(LETTER)?.[0];

      return letter ? `${letter}.` : word;
    })
    .join(' ');

/**
 * A title's shape, word by word: the first letter or digit shown, every
 * other one blanked, anything else (apostrophes, hyphens, dashes) kept:
 * "Rise Like a Phoenix" → ["R___", "L___", "a", "P______"].
 */
export const titleShape = (song: string): string[] =>
  song
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      let shown = false;

      return Array.from(word)
        .map((char) => {
          if (!LETTER.test(char)) return char;
          if (!shown) {
            shown = true;

            return char;
          }

          return TITLE_BLANK;
        })
        .join('');
    });

/**
 * The entry's six clues in order, or null when it can't be a daily answer
 * (no final place or points, before 1975, a country with no region).
 */
export const cluesFor = (
  index: TriviaIndex,
  entry: TriviaEntry,
): DailyClue[] | null => {
  const { final } = entry;
  const edition = index.editions.get(entry.year);
  const region = regionOf(entry.code);

  if (
    !isDailyCandidate(entry) ||
    !final ||
    final.place === undefined ||
    final.points === undefined ||
    !edition ||
    !region
  ) {
    return null;
  }

  const shared = (index.byYear.get(entry.year) ?? []).some(
    (other) => other.id !== entry.id && other.final?.place === final.place,
  );

  return [
    {
      kind: 'eraRegion',
      decade: Math.floor(entry.year / 10) * 10,
      region,
    },
    { kind: 'result', place: final.place, points: final.points, shared },
    { kind: 'yearCity', year: entry.year, city: edition.city },
    { kind: 'title', words: titleShape(entry.song) },
    { kind: 'initials', initials: artistInitials(entry.artist) },
    { kind: 'country', code: entry.code },
  ];
};

/**
 * The clue from which "still fits" opens, by level: a safety net for the
 * last guesses, not a shortcut to the high scores (Easy sooner).
 */
export const STILL_FITS_FROM_CLUE: Record<DailyLevel, number> = {
  easy: 3,
  medium: 5,
  hard: 5,
};

/**
 * The entries of a pool that every open clue leaves possible, by the facts
 * a fan can check against a list: the decade and region, then the year, then
 * the country. The result, title and initials are left for the player to
 * weigh (matching them would hand over the answer). Guessed entries drop out.
 */
export const stillFits = (
  index: TriviaIndex,
  pool: readonly string[],
  clues: readonly DailyClue[],
  cluesShown: number,
  guessed: ReadonlySet<string>,
): TriviaEntry[] => {
  const open = clues.slice(0, cluesShown);

  return pool
    .map((id) => index.byId.get(id))
    .filter((entry): entry is TriviaEntry => !!entry && !guessed.has(entry.id))
    .filter((entry) =>
      open.every((clue) => {
        switch (clue.kind) {
          case 'eraRegion':
            return (
              Math.floor(entry.year / 10) * 10 === clue.decade &&
              regionOf(entry.code) === clue.region
            );
          case 'yearCity':
            return entry.year === clue.year;
          case 'country':
            return entry.code === clue.code;
          default:
            return true;
        }
      }),
    )
    .sort(
      (a, b) =>
        b.year - a.year ||
        (a.final?.running ?? 0) - (b.final?.running ?? 0) ||
        a.code.localeCompare(b.code),
    );
};
