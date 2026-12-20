import { useEffect, useMemo, useState } from 'react';

import { triviaCountryName } from './countryNames';
import { DailyClue, cluesFor } from './daily/clues';
import { daysBetween, puzzleNumberOf } from './daily/dates';
import {
  DAILY_POINTS,
  DailyGameState,
  DailyGuess,
  dailyGameState,
} from './daily/game';
import { DAILY_LEVELS, DailyLevel, levelPools } from './daily/pools';
import {
  DailyProgress,
  bestStreakOf,
  resultOf,
  streakOf,
} from './daily/progress';
import { DailySchedule, answerIdFor } from './daily/schedule';
import { SearchableEntry, buildSearchIndex } from './daily/search';
import { loadDailySchedule, loadTriviaData } from './triviaData';
import { TriviaEntry, TriviaIndex } from './triviaIndex';
import { useTriviaStore } from './triviaStore';
import { useDailyDay } from './useDailyDay';

/** Just the schedule: enough for the row's card (a few dozen kB). */
export const useDailySchedule = () => {
  const [schedule, setSchedule] = useState<DailySchedule | null>(null);

  useEffect(() => {
    let cancelled = false;

    loadDailySchedule().then(
      (loaded) => !cancelled && setSchedule(loaded),
      () => undefined,
    );

    return () => {
      cancelled = true;
    };
  }, []);

  return schedule;
};

/** Where a level's puzzle stands today. */
export type LevelState =
  | { kind: 'new' }
  | { kind: 'playing'; atStake: number; guesses: number }
  | { kind: 'done'; points: number };

export const levelStateOf = (
  progress: DailyProgress,
  puzzle: number,
  level: DailyLevel,
): LevelState => {
  const points = resultOf(progress.results, puzzle, level);

  if (points !== undefined) return { kind: 'done', points };

  const game = progress.current?.[level];
  const guesses = game?.puzzle === puzzle ? game.guesses.length : 0;

  return guesses > 0
    ? { kind: 'playing', atStake: DAILY_POINTS[guesses] ?? 5, guesses }
    : { kind: 'new' };
};

/** The level to open on: the first not finished today, else Easy. */
export const firstOpenLevel = (
  progress: DailyProgress,
  puzzle: number,
): DailyLevel =>
  DAILY_LEVELS.find(
    (level) => levelStateOf(progress, puzzle, level).kind !== 'done',
  ) ?? 'easy';

/** What the row's card shows, from the schedule and the saved progress. */
export type DailyCardState =
  | { kind: 'loading' }
  | { kind: 'before'; startsOn: string; daysLeft: number }
  | {
      kind: 'today';
      puzzle: number;
      streak: number;
      levels: Record<DailyLevel, LevelState>;
    };

export const useDailyCardState = (): DailyCardState => {
  const schedule = useDailySchedule();
  const day = useDailyDay();
  const progress = useTriviaStore((s) => s.progress);

  if (!schedule) return { kind: 'loading' };

  const puzzle = puzzleNumberOf(day, schedule.start);

  if (puzzle < 1) {
    return {
      kind: 'before',
      startsOn: schedule.start,
      daysLeft: daysBetween(day, schedule.start),
    };
  }

  return {
    kind: 'today',
    puzzle,
    streak: streakOf(progress.results, puzzle),
    levels: Object.fromEntries(
      DAILY_LEVELS.map((level) => [
        level,
        levelStateOf(progress, puzzle, level),
      ]),
    ) as Record<DailyLevel, LevelState>,
  };
};

export type DailyPuzzle =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'before'; startsOn: string }
  | {
      status: 'ready';
      day: string;
      puzzle: number;
      level: DailyLevel;
      index: TriviaIndex;
      search: SearchableEntry[];
      /** The level's possible answers ("still fits" counts among them). */
      pool: readonly string[];
      answer: TriviaEntry;
      clues: DailyClue[];
      guesses: DailyGuess[];
      game: DailyGameState;
      /** Every level's state today (the tabs). */
      levels: Record<DailyLevel, LevelState>;
      streak: number;
      bestStreak: number;
      guess: (guess: DailyGuess) => void;
    };

/** Today's puzzle at a level, for the open screen: loads, then plays it. */
export const useDailyPuzzle = (level: DailyLevel): DailyPuzzle => {
  const schedule = useDailySchedule();
  const day = useDailyDay();
  const progress = useTriviaStore((s) => s.progress);
  const guessInStore = useTriviaStore((s) => s.guess);
  const [index, setIndex] = useState<TriviaIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    loadTriviaData().then(
      (loaded) => !cancelled && setIndex(loaded),
      () => !cancelled && setFailed(true),
    );

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Offline at the first open: try again when the connection comes back.
  useEffect(() => {
    if (!failed) return undefined;
    const retry = () => {
      setFailed(false);
      setAttempt((n) => n + 1);
    };

    window.addEventListener('online', retry);

    return () => window.removeEventListener('online', retry);
  }, [failed]);

  const search = useMemo(
    () => (index ? buildSearchIndex(index.entries, triviaCountryName) : null),
    [index],
  );
  const pools = useMemo(
    () => (index ? levelPools(index.entries) : null),
    [index],
  );

  const puzzle = schedule ? puzzleNumberOf(day, schedule.start) : 0;
  const answerIds =
    schedule && index && puzzle >= 1
      ? DAILY_LEVELS.map(
          (each) => answerIdFor(schedule, puzzle, each, index.entries) ?? '',
        )
      : [];
  const answerId = answerIds[DAILY_LEVELS.indexOf(level)];
  const answer = answerId ? index?.byId.get(answerId) : undefined;
  const clues = useMemo(
    () => (index && answer ? cluesFor(index, answer) : null),
    [index, answer],
  );

  if (schedule && puzzle < 1) {
    return { status: 'before', startsOn: schedule.start };
  }
  if (failed) return { status: 'error' };
  if (
    !schedule ||
    !index ||
    !search ||
    !pools ||
    !answer ||
    !clues ||
    !answerId
  ) {
    return { status: 'loading' };
  }

  const game = progress.current?.[level];
  const guesses = game?.puzzle === puzzle ? game.guesses : [];
  const dailyGame = dailyGameState(guesses, answerId);

  return {
    status: 'ready',
    day,
    puzzle,
    level,
    index,
    search,
    pool: pools[level],
    answer,
    clues,
    guesses,
    game: dailyGame,
    levels: Object.fromEntries(
      DAILY_LEVELS.map((each) => [each, levelStateOf(progress, puzzle, each)]),
    ) as Record<DailyLevel, LevelState>,
    streak: streakOf(progress.results, puzzle),
    bestStreak: bestStreakOf(progress.results),
    guess: (next) => guessInStore(puzzle, level, answerId, next),
  };
};
