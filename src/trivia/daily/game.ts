/**
 * One day's game: six guesses, points as the show gives them, a skip costs a
 * guess (docs/trivia.md §6).
 */

/** An entry id, or null for a skip. */
export type DailyGuess = string | null;

export const DAILY_GUESSES = 6;

/** Solved on guess 1 scores 12, then 10, 8, 7, 6, 5. A miss is nul points. */
export const DAILY_POINTS = [12, 10, 8, 7, 6, 5] as const;

export type DailyGameState = {
  /** The guesses that count: up to the right one, at most six. */
  guesses: DailyGuess[];
  solved: boolean;
  finished: boolean;
  /** Wrong guesses and skips. */
  misses: number;
  /** Clues open: one at the start, one more per miss; all six once finished. */
  cluesShown: number;
  /** What a right guess scores now; null once finished. */
  atStake: number | null;
  /** The day's points once finished (0 for a miss); null while playing. */
  points: number | null;
};

export const dailyGameState = (
  guesses: readonly DailyGuess[],
  answerId: string,
): DailyGameState => {
  const solvedAt = guesses.indexOf(answerId);
  const solved = solvedAt >= 0 && solvedAt < DAILY_GUESSES;
  const counted = solved
    ? guesses.slice(0, solvedAt + 1)
    : guesses.slice(0, DAILY_GUESSES);
  const finished = solved || counted.length >= DAILY_GUESSES;
  const misses = solved ? counted.length - 1 : counted.length;

  return {
    guesses: counted,
    solved,
    finished,
    misses,
    cluesShown: finished ? DAILY_GUESSES : Math.min(DAILY_GUESSES, misses + 1),
    atStake: finished ? null : DAILY_POINTS[counted.length],
    points: finished ? (solved ? DAILY_POINTS[solvedAt] : 0) : null,
  };
};

/** A guess the game takes: not finished, and not an entry guessed before. */
export const canGuess = (
  guesses: readonly DailyGuess[],
  answerId: string,
  guess: DailyGuess,
) =>
  !dailyGameState(guesses, answerId).finished &&
  (guess === null || !guesses.includes(guess));

/** The guesses with one more, or unchanged when the game can't take it. */
export const addGuess = (
  guesses: readonly DailyGuess[],
  answerId: string,
  guess: DailyGuess,
): DailyGuess[] =>
  canGuess(guesses, answerId, guess) ? [...guesses, guess] : [...guesses];
