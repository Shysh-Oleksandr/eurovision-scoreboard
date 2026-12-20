'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import { markGuess } from '../daily/compare';
import { DAILY_GUESSES, DailyGameState } from '../daily/game';
import type { TriviaEntry, TriviaIndex } from '../triviaIndex';
import { useTriviaText } from '../useTriviaText';

import GuessMarks from './GuessMarks';
import TriviaRow from './TriviaRow';

const GRID =
  'grid grid-cols-[minmax(0,1fr)_repeat(3,42px)] gap-x-1 2cols:grid-cols-[minmax(0,1fr)_repeat(3,56px)] 2cols:gap-x-1.5';

interface DailyBoardProps {
  index: TriviaIndex;
  answer: TriviaEntry;
  guesses: DailyGameState['guesses'];
  game: DailyGameState;
  /** The answer's row drops in and its points box fills (just solved). */
  animateSolved: boolean;
  /** The one line under the empty board: the rules, with a link to more. */
  intro?: React.ReactNode;
}

/**
 * The guesses as a scoreboard: a row for each, in the theme's own board
 * rows (country, the year in the points box) with its three marks, the song
 * and result under it, then empty slots up to six. The right answer is the
 * row with its points in the douze colours.
 */
const DailyBoard: React.FC<DailyBoardProps> = ({
  index,
  answer,
  guesses,
  game,
  animateSolved,
  intro,
}) => {
  const t = useTranslations('trivia.board');
  const text = useTriviaText();
  const empty = DAILY_GUESSES - guesses.length;

  return (
    <div>
      <div
        className={`${GRID} pb-1.5 text-[11px] font-bold text-white/55 2cols:text-xs`}
      >
        <span>{t('guesses')}</span>
        <span className="text-center">{t('country')}</span>
        <span className="text-center">{t('year')}</span>
        <span className="text-center">{t('place')}</span>
      </div>
      <ul className="flex flex-col gap-1.5">
        {guesses.map((id, i) => {
          const entry = id === null ? undefined : index.byId.get(id);

          if (!entry) {
            return (
              <li
                // A skip has no id of its own: its place in the guesses is it.
                // eslint-disable-next-line react/no-array-index-key
                key={`skip-${i}`}
                className="flex h-8 items-center rounded-full border border-dashed border-white/15 px-4 text-[12.5px] font-bold text-white/45 md:h-9"
              >
                {t('skipped')}
              </li>
            );
          }

          const solved = game.solved && entry.id === answer.id;
          const marks = markGuess(entry, answer);
          const place = entry.final?.place;

          return (
            <li
              key={entry.id}
              className={`${GRID} gap-y-[3px] ${
                solved && animateSolved ? 'dp-trivia-land' : ''
              }`}
            >
              <TriviaRow
                code={entry.code}
                tone={solved ? 'douze' : 'jury'}
                cap={solved ? game.points ?? '' : entry.year}
                className={solved ? 'ring-2 ring-accent' : ''}
              />
              <GuessMarks marks={marks} />
              <span className="col-span-4 truncate pl-3 text-[12px] font-semibold text-white/60">
                {entry.artist}, {entry.song}.{' '}
                <b className="font-bold text-white/75">
                  {place === undefined
                    ? t('noFinal')
                    : place === 1
                    ? t('wonLabel')
                    : text.ordinal(place)}
                </b>
                {solved ? ` · ${entry.year}` : ''}
              </span>
            </li>
          );
        })}
        {Array.from({ length: empty }, (_, i) => (
          <li
            key={`empty-${i}`}
            className="flex h-8 items-center rounded-full border border-dashed border-white/15 px-4 text-[12.5px] font-bold text-white/40 md:h-9"
          >
            {t('slot', { n: guesses.length + i + 1 })}
          </li>
        ))}
      </ul>
      {intro}
    </div>
  );
};

export default DailyBoard;
