import { create } from 'zustand';

import { persist } from 'zustand/middleware';

import { DailyGuess, addGuess, canGuess, dailyGameState } from './daily/game';
import { applyGuess } from './daily/play';
import { DailyLevel } from './daily/pools';
import {
  DailyProgress,
  mergeProgress,
  withKeptRoadTiles,
} from './daily/progress';
import { QUIZ_ROUND_LENGTH, QuizRound, parseQuizLink } from './quiz/round';
import type { QuizFilter, QuizResponse } from './quiz/types';

import { safeLocalStorage } from '@/state/safeLocalStorage';

/** Which tab of the puzzle screen shows: today's puzzles, the road, the years, the quiz. */
export type TriviaView = 'daily' | 'road' | 'years' | 'quiz';

/**
 * A Quiz round on this device (docs/trivia.md §11): its questions, the
 * answers so far, and the question shown. `at` lags the answers by one
 * while an answer's verdict shows; at the round's length it's over.
 */
export type QuizPlay = {
  round: QuizRound;
  responses: QuizResponse[];
  at: number;
};

/** Questions remembered as asked lately, so new rounds avoid them. */
const QUIZ_RECENT = 120;

/**
 * Adds a guess to a puzzle that isn't the daily (a board row, a road tile):
 * its guesses so far live in `inPlay` until it's over, then its points go to
 * `done`. Null when the guess doesn't count (finished, repeated).
 */
const playOne = (
  inPlay: Record<string, DailyGuess[]>,
  done: Record<string, number> | undefined,
  answerId: string,
  guess: DailyGuess,
  /** Keep a finished puzzle's guesses, to show them again. */
  keep = false,
) => {
  const before = inPlay[answerId] ?? [];

  if (done?.[answerId] !== undefined || !canGuess(before, answerId, guess)) {
    return null;
  }

  const guesses = addGuess(before, answerId, guess);
  const { finished, points } = dailyGameState(guesses, answerId);

  if (!finished || points === null) {
    return { inPlay: { ...inPlay, [answerId]: guesses }, done };
  }

  const rest = { ...inPlay };

  if (keep) rest[answerId] = guesses;
  else delete rest[answerId];

  return { inPlay: rest, done: { ...done, [answerId]: points } };
};

/**
 * Trivia's state: the daily puzzles' progress (kept on this device and,
 * signed in, in the account's preferences: `SyncTriviaProgress`), the
 * scoreboards' rows in play, and which of its screens are open.
 * docs/trivia.md §6–9.
 */
interface TriviaState {
  progress: DailyProgress;
  /** The player has seen how it works (the first look explains it once). */
  introSeen: boolean;

  /**
   * Complete the scoreboard: each unfinished row's guesses so far (entry
   * ids, null for a skip), on this device. Finished rows go to
   * `progress.boards`.
   */
  boardGuesses: Record<string, DailyGuess[]>;
  /** Guesses a board row (`answerId` is the row's entry). */
  boardGuess: (answerId: string, guess: DailyGuess) => void;
  /** The board open in the Years view; null shows the years. */
  boardYear: number | null;
  setBoardYear: (year: number | null) => void;

  /**
   * The road: each tile's guesses on this device, kept when it's finished
   * to show them again (its points go to `progress.road`).
   */
  roadGuesses: Record<string, DailyGuess[]>;
  /** The tile finished last, which drops into place back on the map. */
  roadLanded: string | null;
  clearRoadLanded: () => void;
  roadGuess: (answerId: string, guess: DailyGuess) => void;
  /** The road tile being played; null shows the map. */
  roadTile: string | null;
  setRoadTile: (id: string | null) => void;
  /** Chapters whose award has been shown (the moment plays once each). */
  roadAwarded: number;
  setRoadAwarded: (count: number) => void;
  /** Opens the puzzle screen on the road. */
  openRoad: () => void;

  /** The Quiz round being played (kept until it's over or replaced). */
  quiz: QuizPlay | null;
  /** The years the next round asks about. */
  quizFilter: QuizFilter;
  /** Keys of questions asked lately, newest last. */
  quizRecent: string[];
  /** A shared round's link waiting for the data (`?quiz=`). */
  quizLink: { filter: QuizFilter; seed: string } | null;
  setQuizFilter: (filter: QuizFilter) => void;
  /** Starts a round, replacing any other. */
  startQuiz: (round: QuizRound) => void;
  /** Answers the question shown; its verdict shows until `nextQuiz`. */
  answerQuiz: (response: QuizResponse) => void;
  nextQuiz: () => void;
  /** Leaves the round for the Quiz's start. */
  leaveQuiz: () => void;
  /** Opens the Quiz on a shared round (`?quiz=all-K7Q2MX`). */
  openQuizLink: (value: string) => void;
  clearQuizLink: () => void;

  dailyOpen: boolean;
  /** The level shown in the open puzzle. */
  level: DailyLevel;
  view: TriviaView;
  setView: (view: TriviaView) => void;
  helpOpen: boolean;
  statsOpen: boolean;
  fitsOpen: boolean;
  openDaily: (level?: DailyLevel) => void;
  closeDaily: () => void;
  setLevel: (level: DailyLevel) => void;
  setHelpOpen: (open: boolean) => void;
  setStatsOpen: (open: boolean) => void;
  setFitsOpen: (open: boolean) => void;

  guess: (
    puzzle: number,
    level: DailyLevel,
    answerId: string,
    guess: string | null,
  ) => void;
  /** Joins the account's copy into this device's. */
  mergeRemote: (remote: DailyProgress) => void;
  markIntroSeen: () => void;
}

export const useTriviaStore = create<TriviaState>()(
  persist(
    (set, get) => ({
      progress: { results: {} },
      introSeen: false,

      boardGuesses: {},
      boardGuess: (answerId, guess) => {
        const { boardGuesses, progress } = get();
        const next = playOne(boardGuesses, progress.boards, answerId, guess);

        if (!next) return;
        set({
          boardGuesses: next.inPlay,
          ...(next.done !== progress.boards
            ? { progress: { ...progress, boards: next.done } }
            : {}),
        });
      },
      boardYear: null,
      setBoardYear: (boardYear) => set({ boardYear }),

      roadGuesses: {},
      roadGuess: (answerId, guess) => {
        const { roadGuesses, progress } = get();
        const next = playOne(roadGuesses, progress.road, answerId, guess, true);

        if (!next) return;
        set({
          roadGuesses: next.inPlay,
          ...(next.done !== progress.road
            ? {
                progress: { ...progress, road: next.done },
                roadLanded: answerId,
              }
            : {}),
        });
      },
      roadLanded: null,
      clearRoadLanded: () => set({ roadLanded: null }),
      roadTile: null,
      setRoadTile: (roadTile) => set({ roadTile, fitsOpen: false }),
      roadAwarded: 0,
      setRoadAwarded: (roadAwarded) => set({ roadAwarded }),
      openRoad: () => set({ dailyOpen: true, view: 'road', roadTile: null }),

      quiz: null,
      quizFilter: 'all',
      quizRecent: [],
      quizLink: null,
      setQuizFilter: (quizFilter) => set({ quizFilter }),
      startQuiz: (round) =>
        set({
          quiz: { round, responses: [], at: 0 },
          quizFilter: round.filter,
          quizLink: null,
          quizRecent: [
            ...get().quizRecent.filter(
              (key) => !round.questions.some((q) => q.key === key),
            ),
            ...round.questions.map((q) => q.key),
          ].slice(-QUIZ_RECENT),
        }),
      answerQuiz: (response) => {
        const { quiz } = get();

        if (
          !quiz ||
          quiz.responses.length !== quiz.at ||
          quiz.at >= QUIZ_ROUND_LENGTH
        ) {
          return;
        }
        set({ quiz: { ...quiz, responses: [...quiz.responses, response] } });
      },
      nextQuiz: () => {
        const { quiz } = get();

        if (quiz && quiz.at < quiz.responses.length) {
          set({ quiz: { ...quiz, at: quiz.at + 1 } });
        }
      },
      leaveQuiz: () => set({ quiz: null }),
      openQuizLink: (value) => {
        const link = parseQuizLink(value);

        set({
          dailyOpen: true,
          view: 'quiz',
          ...(link ? { quizLink: link } : {}),
        });
      },
      clearQuizLink: () => set({ quizLink: null }),

      dailyOpen: false,
      level: 'easy',
      view: 'daily',
      setView: (view) => set({ view, fitsOpen: false }),
      helpOpen: false,
      statsOpen: false,
      fitsOpen: false,
      openDaily: (level) =>
        set({
          dailyOpen: true,
          ...(level ? { level, view: 'daily' as const } : {}),
        }),
      closeDaily: () =>
        set({
          dailyOpen: false,
          helpOpen: false,
          statsOpen: false,
          fitsOpen: false,
        }),
      setLevel: (level) => set({ level, view: 'daily', fitsOpen: false }),
      setHelpOpen: (helpOpen) => set({ helpOpen }),
      setStatsOpen: (statsOpen) => set({ statsOpen }),
      setFitsOpen: (fitsOpen) => set({ fitsOpen }),

      guess: (puzzle, level, answerId, guess) => {
        const next = applyGuess(get().progress, puzzle, level, answerId, guess);

        if (next !== get().progress) set({ progress: next });
      },
      mergeRemote: (remote) =>
        set({ progress: mergeProgress(get().progress, remote) }),
      markIntroSeen: () => {
        if (!get().introSeen) set({ introSeen: true });
      },
    }),
    {
      name: 'trivia-storage',
      storage: safeLocalStorage(),
      // 2: three levels a day (results keyed `<puzzle>:<level>`). Nothing
      // older was ever released, so earlier copies simply start over.
      // 3: the road's tiles a finished daily puzzle wiped come back from the
      // guesses kept on the device (`withKeptRoadTiles`).
      version: 3,
      migrate: (persisted, version) => {
        if (version < 2) {
          return {
            progress: { results: {} },
            introSeen: false,
            boardGuesses: {},
            roadGuesses: {},
            roadAwarded: 0,
          } as unknown as TriviaState;
        }

        const state = persisted as TriviaState;

        if (version < 3 && state?.progress) {
          return {
            ...state,
            progress: withKeptRoadTiles(state.progress, state.roadGuesses),
          };
        }

        return state;
      },
      partialize: (state) => ({
        progress: state.progress,
        introSeen: state.introSeen,
        boardGuesses: state.boardGuesses,
        roadGuesses: state.roadGuesses,
        roadAwarded: state.roadAwarded,
        quiz: state.quiz,
        quizFilter: state.quizFilter,
        quizRecent: state.quizRecent,
      }),
    },
  ),
);
