'use client';
import { ListChecks, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { DailyClue, stillFits } from '../daily/clues';
import { DailyGameState, DailyGuess, dailyGameState } from '../daily/game';
import type { SearchableEntry } from '../daily/search';
import type { TriviaEntry, TriviaIndex } from '../triviaIndex';
import { useTriviaStore } from '../triviaStore';
import { useTriviaText } from '../useTriviaText';

import ClueWindow from './ClueWindow';
import DailyBoard from './DailyBoard';
import GuessSearch from './GuessSearch';
import PointsStrip from './PointsStrip';
import StillFitsDialog from './StillFitsDialog';

import { playHaptic } from '@/native/haptics';

interface PuzzlePlayProps {
  index: TriviaIndex;
  search: SearchableEntry[];
  /** The possible answers "still fits" lists from. */
  pool: readonly string[];
  answer: TriviaEntry;
  clues: DailyClue[];
  guesses: DailyGuess[];
  game: DailyGameState;
  /** The clue "still fits" opens at. */
  fitsFrom: number;
  onGuess: (guess: DailyGuess) => void;
  /** Above the board: which puzzle this is. */
  top?: React.ReactNode;
  /** Under the empty board on a first look. */
  intro?: React.ReactNode;
  /** The sheet once the puzzle is over. */
  result: React.ReactNode;
}

/**
 * One Guess the entry puzzle, the daily's or a road tile's: the guesses as a
 * board on top, and the sheet under it (the column on the left on wider
 * screens) with the clue, the points strip, the points at stake with "still
 * fits", and the search. When the puzzle is over the sheet shows `result`.
 */
const PuzzlePlay: React.FC<PuzzlePlayProps> = ({
  index,
  search,
  pool,
  answer,
  clues,
  guesses,
  game,
  fitsFrom,
  onGuess,
  top,
  intro,
  result,
}) => {
  const t = useTranslations('trivia');
  const text = useTriviaText();
  const setFitsOpen = useTriviaStore((s) => s.setFitsOpen);
  // Which clue the window shows: the newest, until a chip is tapped.
  const [picked, setPicked] = useState<number | null>(null);
  const newest = Math.min(game.cluesShown, clues.length) - 1;
  const shown = picked !== null && picked <= newest ? picked : newest;
  // The answer lands with a flourish only if it was solved while open.
  const finishedOnOpen = useRef(game.finished);
  const guessedIds = useMemo(
    () => new Set(guesses.filter((id): id is string => id !== null)),
    [guesses],
  );
  const fits = useMemo(
    () => stillFits(index, pool, clues, game.cluesShown, guessedIds),
    [index, pool, clues, game.cluesShown, guessedIds],
  );

  // A new clue opens: show it.
  useEffect(() => setPicked(null), [game.misses, answer.id]);

  const guess = (id: DailyGuess) => {
    const after = dailyGameState([...guesses, id], answer.id);

    onGuess(id);
    if (after.finished) {
      playHaptic(
        after.solved
          ? (after.points ?? 0) >= 10
            ? { id: 'douzeHit' }
            : { id: 'success' }
          : { id: 'nulPoints' },
      );
    } else {
      playHaptic({ id: 'selection' });
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col 2cols:grid 2cols:grid-cols-[minmax(340px,376px)_minmax(0,1fr)] 2cols:gap-5 2cols:p-5 2cols:pt-4">
      <div className="order-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 pb-3 pt-3 narrow-scrollbar 2cols:order-2 2cols:px-0 2cols:pb-0 2cols:pt-0">
        {top}
        <DailyBoard
          index={index}
          answer={answer}
          guesses={game.guesses}
          game={game}
          animateSolved={game.finished && !finishedOnOpen.current}
          intro={intro}
        />
      </div>
      <aside className="dp-trivia-sheet order-2 flex flex-none flex-col gap-3 rounded-t-[22px] border-t border-white/15 bg-p-800 px-3 pb-[calc(14px+var(--modal-safe-bottom,0px))] pt-3 2cols:order-1 2cols:min-h-0 2cols:overflow-y-auto 2cols:rounded-[14px] 2cols:border 2cols:border-white/10 2cols:bg-p-950 2cols:p-3 narrow-scrollbar">
        {game.finished ? (
          result
        ) : (
          <>
            <div className="overflow-hidden rounded-[14px] border border-white/10 bg-p-900">
              <ClueWindow clue={clues[shown]} index={shown} />
              <div className="border-t border-white/10 bg-black/15">
                <PointsStrip
                  game={game}
                  selected={shown}
                  onSelect={(i) => {
                    playHaptic({ id: 'selection' });
                    setPicked(i);
                  }}
                />
              </div>
            </div>
            {shown < newest && (
              <p className="px-0.5 text-[13px] font-semibold text-white/70">
                {t('clue.earlier')}:{' '}
                <b className="font-extrabold text-white">
                  {text.clueText(clues[shown])}
                </b>
              </p>
            )}
            <div className="flex items-center justify-between gap-3 px-0.5 text-[13px] font-semibold text-white/70">
              <span>
                {game.atStake === 12
                  ? t('search.douze')
                  : t('search.atStake', { points: game.atStake ?? 0 })}
              </span>
              {game.cluesShown >= fitsFrom ? (
                <button
                  type="button"
                  onClick={() => setFitsOpen(true)}
                  className="flex flex-none items-center gap-1.5 font-bold text-accent underline underline-offset-[3px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <ListChecks className="size-4" aria-hidden="true" />
                  {t('fits.button', { count: fits.length })}
                </button>
              ) : (
                <span className="flex flex-none items-center gap-1.5 text-white/50">
                  <Lock className="size-3.5" aria-hidden="true" />
                  {t('fits.locked', { clue: fitsFrom })}
                </span>
              )}
            </div>
            <GuessSearch
              entries={search}
              guessed={guessedIds}
              onGuess={(entry) => guess(entry.id)}
              onSkip={() => guess(null)}
            />
            <StillFitsDialog
              entries={fits}
              onGuess={(entry) => guess(entry.id)}
            />
          </>
        )}
      </aside>
    </div>
  );
};

export default PuzzlePlay;
