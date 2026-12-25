import type { TriviaIndex } from '../triviaIndex';

/**
 * The Quiz's questions (docs/trivia.md §11): data only, the interface words
 * everything. Each question type is a generator (`questions/`) that turns the
 * trivia data and a seeded random source into a question, or null when the
 * filter leaves it nothing fair to ask.
 */

/** Which editions a round asks about. */
export const QUIZ_FILTERS = ['all', 'since2000', 'classics'] as const;

export type QuizFilter = (typeof QUIZ_FILTERS)[number];

/** What a question asks; the fields the interface needs to word it. */
export type QuizPrompt =
  /** Who won Eurovision {year}? */
  | { type: 'winner'; year: number }
  /** Which country sang {song} ({year} when the title was used again)? */
  | { type: 'songCountry'; entryId: string; withYear: boolean }
  /** Who sang {song}? */
  | { type: 'songArtist'; entryId: string; withYear: boolean }
  /** Which song did {artist} sing? */
  | { type: 'artistSong'; entryId: string; withYear: boolean }
  /** Put these {year} finalists in the order they finished. */
  | { type: 'order'; year: number }
  /** Who finished higher in the {year} final? */
  | { type: 'higherLower'; year: number }
  /**
   * Which country gave {entry} 12 points? From 2016 it names the channel
   * ("Which country's jury…"). Flipped: which of these didn't?
   */
  | {
      type: 'twelve';
      entryId: string;
      channel?: 'jury' | 'televote';
      flipped: boolean;
    }
  /** Where was Eurovision {year}? */
  | { type: 'hostCity'; year: number }
  /** Which year was Eurovision in {city}? */
  | { type: 'cityYear'; city: string }
  /** Which year's slogan was "{slogan}"? */
  | { type: 'slogan'; slogan: string }
  /** Who opened the {year} final? / Who sang last? */
  | { type: 'running'; year: number; slot: 'first' | 'last' }
  /** Which of these didn't reach the {year} final? (all from one semi) */
  | { type: 'notQualified'; year: number; stage: 'SF1' | 'SF2' }
  /** Which of these got nul points in the {year} final? */
  | { type: 'nulPoints'; year: number };

export type QuizQuestionType = QuizPrompt['type'];

/** An option. Entries are board rows; artist and song show that alone. */
export type QuizChoice =
  | { kind: 'country'; code: string }
  /** A board row: the flag, the country, artist – song. */
  | { kind: 'entry'; id: string }
  /** The entry's artist alone. */
  | { kind: 'artist'; id: string }
  /** The entry's song title alone. */
  | { kind: 'song'; id: string }
  | { kind: 'city'; city: string }
  | { kind: 'year'; year: number };

/** The line of fact shown after an answer, made from the data. */
export type QuizFact =
  /** "Millstreet hosted in 1993. Ireland won with Niamh Kavanagh – In Your Eyes" */
  | { kind: 'edition'; year: number }
  /** The entry's result: its place and points in the final, or its semi. */
  | { kind: 'result'; entryId: string }
  /** Each entry's place and points in that final, best first. */
  | { kind: 'places'; year: number; entryIds: string[] }
  /** Who gave the entry 12 points (in that channel from 2016). */
  | {
      kind: 'twelves';
      entryId: string;
      channel?: 'jury' | 'televote';
      givers: string[];
    };

type QuestionBase = {
  /** Stable across rounds ("winner:1998"): a round never asks one twice. */
  key: string;
  /** The edition it's about. */
  year: number;
  /** Entries its answer gives away: a round never asks about one twice. */
  about: string[];
  /** 0 (easiest) to 1. */
  difficulty: number;
  fact: QuizFact;
};

/** Pick one of the options. */
export type QuizChoiceQuestion = QuestionBase & {
  kind: 'choice';
  prompt: Exclude<QuizPrompt, { type: 'order' }>;
  choices: QuizChoice[];
  /** The right choice's index. */
  answer: number;
};

/** Put four finalists in the order they finished. */
export type QuizOrderQuestion = QuestionBase & {
  kind: 'order';
  prompt: Extract<QuizPrompt, { type: 'order' }>;
  /** Entry ids as first shown (never already in order). */
  items: string[];
  /** The same ids, best place first. */
  answer: string[];
};

export type QuizQuestion = QuizChoiceQuestion | QuizOrderQuestion;

/** A choice's index, or the order the player put the items in. */
export type QuizResponse = number | readonly string[];

export type QuizContext = {
  index: TriviaIndex;
  filter: QuizFilter;
  /** The played editions the filter allows, oldest first (no 2020). */
  years: readonly number[];
  /** Per-generator lists of what can be asked, built once per context. */
  cache: Map<string, unknown>;
};

/** Makes one question of a type, or null when nothing fair is left. */
export type QuizGenerator = (
  ctx: QuizContext,
  random: () => number,
) => QuizQuestion | null;
