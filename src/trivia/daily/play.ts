import { DailyGuess, addGuess, canGuess, dailyGameState } from './game';
import { DailyLevel } from './pools';
import { DailyProgress, resultKey } from './progress';

/**
 * One guess into a level's game: starts today's game when the level's latest
 * is another day's, records a finished game's points in the results, and
 * leaves the progress as it was when the game can't take the guess (it's
 * over, or the entry was guessed already).
 */
export const applyGuess = (
  progress: DailyProgress,
  puzzle: number,
  level: DailyLevel,
  answerId: string,
  guess: DailyGuess,
): DailyProgress => {
  const game = progress.current?.[level];
  const before = game?.puzzle === puzzle ? game.guesses : [];

  if (!canGuess(before, answerId, guess)) return progress;

  const guesses = addGuess(before, answerId, guess);
  const { finished, points } = dailyGameState(guesses, answerId);
  const current = { ...progress.current };

  if (!finished || points === null) {
    current[level] = { puzzle, guesses };

    return { ...progress, current };
  }

  current[level] = { puzzle, guesses, points };

  // Keep the rest (the boards' rows, the road's tiles): leaving them out
  // wiped the road whenever a daily puzzle finished.
  return {
    ...progress,
    results: { ...progress.results, [resultKey(puzzle, level)]: points },
    current,
  };
};
