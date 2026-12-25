'use client';
import { RotateCcw, Share2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import {
  QUIZ_LADDER,
  QUIZ_MAX_POINTS,
  isCorrect,
  roundPoints,
  roundScore,
} from '../quiz/round';
import type { QuizFilter } from '../quiz/types';
import type { QuizPlay } from '../triviaStore';
import type { QuizText } from '../useQuizText';

import QuizLadder from './QuizLadder';
import { QuizBar } from './QuizQuestion';
import { QuizYears } from './QuizStart';

import Button from '@/components/common/Button';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

interface QuizEndProps {
  play: QuizPlay;
  text: QuizText;
  filter: QuizFilter;
  onFilter: (filter: QuizFilter) => void;
  lastYear: number;
  onAgain: () => void;
  onShare: () => void;
}

/**
 * A round's end: the points of 58 with the count of right answers and the
 * ladder as it ended; the ten answers, each in one line with its chip (tap
 * to read its fact again); the next round's years, Play another round and
 * Share. From `2cols` the score and what next on the left, the answers on
 * the right.
 */
const QuizEnd: React.FC<QuizEndProps> = ({
  play,
  text,
  filter,
  onFilter,
  lastYear,
  onAgain,
  onShare,
}) => {
  const t = useTranslations('trivia.quiz');
  const { roundedCountryContainer: rounded } = useThemeSpecifics();
  const [open, setOpen] = useState<number | null>(null);
  const { round, responses } = play;
  const points = roundPoints(round, responses);
  const right = roundScore(round, responses);
  const chipShape = rounded ? 'rounded-full' : 'rounded-[6px]';

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain narrow-scrollbar 2cols:grid 2cols:grid-cols-[minmax(340px,376px)_minmax(0,1fr)] 2cols:grid-rows-[auto_minmax(0,1fr)] 2cols:gap-x-5 2cols:overflow-hidden 2cols:p-5 2cols:pt-4">
      <div
        aria-hidden="true"
        className="hidden rounded-[14px] border border-white/10 bg-p-950 2cols:block 2cols:[grid-area:1/1/3/2]"
      />
      <div className="relative px-3.5 pt-3 2cols:mx-3 2cols:px-0 2cols:[grid-area:1/1/2/2]">
        <QuizBar left={text.filterName(round.filter)} right={t('finished')} />
        <p className="flex items-baseline gap-2.5">
          <b className="text-[44px] font-extrabold leading-none tracking-[-0.035em] tabular-nums">
            {points}
          </b>
          <span className="text-[15px] font-bold text-white/70">
            {t('scoreOf', {
              max: QUIZ_MAX_POINTS,
              right,
              total: round.questions.length,
            })}
          </span>
        </p>
        <div className="mt-3 rounded-xl border border-white/10 bg-black/25">
          <QuizLadder round={round} responses={responses} />
        </div>
      </div>
      <div className="relative px-3.5 pt-4 2cols:min-h-0 2cols:overflow-y-auto 2cols:px-0 2cols:pt-0 2cols:[grid-area:1/2/3/3] narrow-scrollbar">
        <h3 className="px-0.5 text-[15px] font-extrabold tracking-[-0.01em] 2cols:px-1.5">
          {t('answers')}
        </h3>
        <ol className="mt-1.5 flex flex-col">
          {round.questions.map((question, i) => {
            const ok = isCorrect(question, responses[i]);
            const worth = QUIZ_LADDER[i];
            const isOpen = open === i;
            const picked =
              !ok && question.kind === 'choice'
                ? text.choiceText(question.choices[responses[i] as number])
                : null;

            return (
              <li key={question.key}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className={`grid w-full grid-cols-[34px_minmax(0,1fr)] items-start gap-2.5 rounded-[10px] px-1.5 py-2 text-left transition-colors hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
                    isOpen ? 'bg-white/[0.06]' : ''
                  }`}
                >
                  <span
                    className={`grid size-[30px] place-items-center text-[13px] font-extrabold tabular-nums ${chipShape} ${
                      ok
                        ? worth === 12
                          ? 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText'
                          : 'bg-panelInfo-activeBg text-panelInfo-activeText'
                        : 'text-white/40 line-through decoration-2 shadow-[inset_0_0_0_1.5px_var(--hair-2)]'
                    }`}
                  >
                    {worth}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={`block text-[13.5px] font-bold leading-snug ${
                        isOpen ? '' : 'truncate'
                      }`}
                    >
                      {text.prompt(question)}
                    </span>
                    <span
                      className={`mt-0.5 block text-[12.5px] font-semibold text-white/70 ${
                        isOpen ? '' : 'truncate'
                      }`}
                    >
                      {picked && (
                        <>
                          <s className="text-white/55 decoration-[1.5px]">
                            {picked}
                          </s>{' '}
                        </>
                      )}
                      {text.answerText(question)}
                    </span>
                    {isOpen && (
                      <span className="mt-1.5 block text-[13px] font-semibold leading-[1.42] text-white/70">
                        {text.fact(question)}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="sticky bottom-0 mt-auto bg-p-950 px-3.5 pb-[calc(14px+var(--modal-safe-bottom,0px))] pt-3 2cols:static 2cols:mx-3 2cols:mb-3 2cols:self-end 2cols:bg-transparent 2cols:px-0 2cols:pb-0 2cols:[grid-area:2/1/3/2]">
        <QuizYears
          value={filter}
          onChange={onFilter}
          lastYear={lastYear}
          label={t('nextRound')}
          withLine={false}
        />
        <div className="mt-3 flex gap-2">
          <Button
            variant="cta"
            size="lg"
            className="flex-1 justify-center"
            onClick={onAgain}
            Icon={<RotateCcw className="size-[18px]" aria-hidden="true" />}
          >
            {t('again')}
          </Button>
          <Button
            variant="surface"
            size="lg"
            className="!w-[54px] flex-none justify-center !px-0"
            onClick={onShare}
            title={t('share')}
            aria-label={t('share')}
            Icon={<Share2 className="size-[19px]" aria-hidden="true" />}
          />
        </div>
      </div>
    </div>
  );
};

export default QuizEnd;
