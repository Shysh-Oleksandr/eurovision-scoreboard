'use client';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useState } from 'react';

import {
  QUIZ_LADDER,
  QUIZ_ROUND_LENGTH,
  isCorrect,
  placedRight,
} from '../quiz/round';
import type {
  QuizChoice,
  QuizChoiceQuestion,
  QuizQuestion as Question,
  QuizResponse,
} from '../quiz/types';
import type { QuizPlay } from '../triviaStore';
import type { QuizText } from '../useQuizText';
import { entryLine } from '../useQuizText';

import QuizLadder from './QuizLadder';
import QuizOrder from './QuizOrder';
import TriviaRow from './TriviaRow';

import Button from '@/components/common/Button';
import { getFlagPath } from '@/helpers/getFlagPath';
import { playHaptic } from '@/native/haptics';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

/** "for 4 points", "for douze points". */
const useWorth = () => {
  const t = useTranslations('trivia.quiz');

  return (points: number) =>
    points === 12 ? t('worthDouze') : t('worth', { points });
};

/** The verdict's headline: "4 points", "Nul points", "Douze points". */
export const usePointsWord = () => {
  const t = useTranslations('trivia.quiz');

  return (points: number) =>
    points === 0
      ? t('nul')
      : points === 12
      ? t('douze')
      : t('points', { points });
};

/** The years and the score so far, over the question. */
export const QuizBar: React.FC<{ left: string; right: React.ReactNode }> = ({
  left,
  right,
}) => (
  <div className="flex items-baseline justify-between gap-3 whitespace-nowrap px-0.5 pb-2 text-[13px] font-bold text-white/70">
    <span className="truncate">{left}</span>
    <span>{right}</span>
  </div>
);

/** The question read out in the clue window, the ladder as its strip. */
const QuizWindow: React.FC<{
  play: QuizPlay;
  text: QuizText;
  popAt: number | null;
}> = ({ play, text, popAt }) => {
  const t = useTranslations('trivia.quiz');
  const worth = useWorth();
  const question = play.round.questions[play.at];
  const subject = text.subjectOf(question);

  return (
    <div className="overflow-hidden rounded-[14px] border border-white/10 bg-p-900">
      <div className="flex items-center gap-2 whitespace-nowrap px-3.5 pt-3 text-[12.5px] font-bold text-white/70">
        <span>
          {t('questionOf', { n: play.at + 1, total: QUIZ_ROUND_LENGTH })}
        </span>
        <span className="ml-auto font-extrabold text-accent">
          {worth(QUIZ_LADDER[play.at])}
        </span>
      </div>
      <div
        key={question.key}
        className="dp-trivia-clue px-3.5 pb-3.5 pt-1.5"
        aria-live="polite"
      >
        <h3 className="text-[23px] font-extrabold leading-[1.14] tracking-[-0.022em] text-balance 2cols:text-[24px]">
          {text.prompt(question)}
        </h3>
        {subject && (
          <p className="mt-2 flex items-center gap-2 text-[14px] font-bold text-white/70">
            <img
              src={getFlagPath(subject.code)}
              alt=""
              width={27}
              height={18}
              className="h-[18px] w-[27px] flex-none rounded-[3px] object-cover shadow-[0_0_0_1px_rgb(0_0_0/25%)]"
            />
            <span className="truncate">{entryLine(subject)}</span>
          </p>
        )}
      </div>
      <div className="border-t border-white/10 bg-black/15">
        <QuizLadder
          round={play.round}
          responses={play.responses}
          at={play.at}
          popAt={popAt}
        />
      </div>
    </div>
  );
};

type OptionState = 'open' | 'right' | 'picked' | 'other';

/** The points chip a tile shows once it's answered. */
const TilePoints: React.FC<{
  points: number;
  tone: 'won' | 'douze' | 'out';
}> = ({ points, tone }) => {
  const { roundedCountryContainer: rounded } = useThemeSpecifics();

  return (
    <span
      aria-hidden="true"
      className={`dp-quiz-pts grid size-9 flex-none place-items-center text-[15px] font-extrabold tabular-nums ${
        rounded ? 'rounded-full' : 'rounded-[6px]'
      } ${
        {
          won: 'bg-panelInfo-activeBg text-panelInfo-activeText',
          douze:
            'bg-countryItem-douzePointsBg text-countryItem-douzePointsText',
          out: 'bg-countryItem-unqualifiedPointsBg text-countryItem-unqualifiedPointsText',
        }[tone]
      }`}
    >
      {points}
    </span>
  );
};

/**
 * The options: board rows where the answer is a country or an entry (an
 * entry with its song under it), quiet tiles for cities, years, artists and
 * songs. One tap answers; then the right one is ringed with what it scored
 * in its points box, a wrong pick struck out with nul points.
 */
const QuizChoices: React.FC<{
  question: QuizChoiceQuestion;
  text: QuizText;
  points: number;
  picked?: number;
  land: boolean;
  onPick: (i: number) => void;
}> = ({ question, text, points, picked, land, onPick }) => {
  const revealed = picked !== undefined;
  const won = revealed && picked === question.answer;
  const stateOf = (i: number): OptionState =>
    !revealed
      ? 'open'
      : i === question.answer
      ? 'right'
      : i === picked
      ? 'picked'
      : 'other';
  const [{ kind }] = question.choices;
  const asRows = kind === 'country' || kind === 'entry';
  const label = (choice: QuizChoice) => text.choiceText(choice);

  if (asRows) {
    const tall = question.choices.length === 2;

    return (
      <div className={`flex flex-col ${tall ? 'gap-3' : 'gap-1'}`}>
        {question.choices.map((choice, i) => {
          const state = stateOf(i);
          const code =
            choice.kind === 'country'
              ? choice.code
              : text.entry((choice as { id: string }).id).code;
          const cap =
            state === 'right' && won ? points : state === 'picked' ? 0 : '';

          return (
            <button
              key={'id' in choice ? choice.id : code}
              type="button"
              disabled={revealed}
              aria-label={label(choice)}
              onClick={() => onPick(i)}
              className={`group flex min-h-[44px] flex-col justify-center gap-[3px] rounded-[10px] py-1 text-left transition-[opacity,transform] duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent enabled:active:scale-[0.985] disabled:cursor-default ${
                state === 'other' ? 'opacity-50' : ''
              } ${
                land && (state === 'right' || state === 'picked')
                  ? 'dp-quiz-land'
                  : ''
              }`}
            >
              <TriviaRow
                code={code}
                cap={cap}
                tone={
                  state === 'picked'
                    ? 'out'
                    : state === 'right' && won && points === 12
                    ? 'douze'
                    : 'jury'
                }
                nameClassName={
                  state === 'picked' ? 'line-through decoration-2' : ''
                }
                className={`transition-transform duration-150 group-enabled:group-hover:-translate-y-px ${
                  state === 'right' ? 'shadow-[0_0_0_2px_var(--accent)]' : ''
                }`}
              />
              {choice.kind === 'entry' && (
                <span className="truncate pl-3 text-[12.5px] font-semibold text-white/70">
                  {entryLine(text.entry(choice.id))}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  const years = kind === 'year';

  return (
    <div className={`grid gap-[7px] ${years ? 'grid-cols-2' : ''}`}>
      {question.choices.map((choice, i) => {
        const state = stateOf(i);

        return (
          <button
            key={label(choice)}
            type="button"
            disabled={revealed}
            onClick={() => onPick(i)}
            className={`flex min-h-[52px] items-center gap-2.5 rounded-xl border bg-white/[0.06] text-left font-extrabold tracking-[-0.01em] transition-[opacity,transform,background-color] duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent enabled:hover:bg-white/[0.11] enabled:active:scale-[0.985] disabled:cursor-default ${
              years
                ? 'justify-center px-2.5 text-[19px] tabular-nums'
                : 'pl-4 pr-2 text-[16px]'
            } ${
              state === 'right'
                ? 'border-transparent bg-white/[0.11] shadow-[inset_0_0_0_2px_var(--accent)]'
                : 'border-white/10'
            } ${state === 'other' ? 'opacity-50' : ''} ${
              land && (state === 'right' || state === 'picked')
                ? 'dp-quiz-land'
                : ''
            }`}
          >
            <span
              className={`min-w-0 py-2 leading-tight ${years ? '' : 'flex-1'} ${
                state === 'picked'
                  ? 'text-white/55 line-through decoration-2'
                  : ''
              }`}
            >
              {label(choice)}
            </span>
            {state === 'right' && won && (
              <TilePoints
                points={points}
                tone={points === 12 ? 'douze' : 'won'}
              />
            )}
            {state === 'picked' && <TilePoints points={0} tone="out" />}
          </button>
        );
      })}
    </div>
  );
};

interface QuizQuestionProps {
  play: QuizPlay;
  text: QuizText;
  /** The years, over the question. */
  filterName: string;
  onAnswer: (response: QuizResponse) => void;
  onNext: () => void;
}

/**
 * One question of a round. On phones the years and score, the question
 * window, the options and the verdict at thumb height; from `2cols` the
 * question and the verdict in the spokesperson column on the left and the
 * options as the board on the right.
 */
const QuizQuestion: React.FC<QuizQuestionProps> = ({
  play,
  text,
  filterName,
  onAnswer,
  onNext,
}) => {
  const t = useTranslations('trivia.quiz');
  const pointsWord = usePointsWord();
  const question: Question = play.round.questions[play.at];
  const response = play.responses[play.at] as QuizResponse | undefined;
  const revealed = response !== undefined;
  const points = QUIZ_LADDER[play.at];
  const right = revealed && isCorrect(question, response);
  const last = play.at === QUIZ_ROUND_LENGTH - 1;
  // The moment plays for an answer given now, not on reopening.
  const [landed, setLanded] = useState<number | null>(null);
  const [order, setOrder] = useState<string[]>(
    question.kind === 'order' ? question.items : [],
  );

  useEffect(() => {
    if (question.kind === 'order') setOrder(question.items);
  }, [question]);

  const score = play.round.questions.reduce(
    (sum, q, i) =>
      play.responses[i] !== undefined && isCorrect(q, play.responses[i])
        ? sum + QUIZ_LADDER[i]
        : sum,
    0,
  );

  const answer = (value: QuizResponse) => {
    if (revealed) return;
    const ok = isCorrect(question, value);

    playHaptic(
      ok
        ? points >= 10
          ? { id: 'douzeHit' }
          : { id: 'success' }
        : { id: 'nulPoints' },
    );
    setLanded(play.at);
    onAnswer(value);
  };

  const land = landed === play.at;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain narrow-scrollbar 2cols:grid 2cols:grid-cols-[minmax(340px,376px)_minmax(0,1fr)] 2cols:grid-rows-[auto_auto_minmax(0,1fr)] 2cols:gap-x-5 2cols:overflow-hidden 2cols:p-5 2cols:pt-4">
      {/* The spokesperson column's panel, behind its pieces. */}
      <div
        aria-hidden="true"
        className="hidden rounded-[14px] border border-white/10 bg-p-950 2cols:block 2cols:[grid-area:1/1/4/2]"
      />
      <div className="relative px-3.5 pt-3 2cols:mx-3 2cols:px-0 2cols:[grid-area:1/1/2/2]">
        <QuizBar
          left={filterName}
          right={
            <b className="font-extrabold tabular-nums text-white">
              {t('score', { points: score })}
            </b>
          }
        />
      </div>
      <div className="relative px-3.5 2cols:mx-3 2cols:px-0 2cols:[grid-area:2/1/3/2]">
        <QuizWindow play={play} text={text} popAt={land ? play.at : null} />
      </div>
      <div className="relative px-3.5 pt-3 2cols:min-h-0 2cols:overflow-y-auto 2cols:px-0 2cols:pt-0 2cols:[grid-area:1/2/4/3] narrow-scrollbar">
        {question.kind === 'order' ? (
          <QuizOrder
            key={question.key}
            question={question}
            text={text}
            order={order}
            onOrder={setOrder}
            checked={revealed ? (response as readonly string[]) : undefined}
            land={land}
          />
        ) : (
          <QuizChoices
            key={question.key}
            question={question}
            text={text}
            points={points}
            picked={revealed ? (response as number) : undefined}
            land={land}
            onPick={(i) => answer(i)}
          />
        )}
      </div>
      <div className="sticky bottom-0 mt-auto bg-p-950 px-3.5 pb-[calc(14px+var(--modal-safe-bottom,0px))] pt-3.5 2cols:static 2cols:mx-3 2cols:mb-3 2cols:self-end 2cols:bg-transparent 2cols:px-0 2cols:pb-0 2cols:[grid-area:3/1/4/2]">
        {revealed ? (
          <div aria-live="polite">
            <p
              className={`text-[20px] font-extrabold tracking-[-0.02em] ${
                right && points === 12 ? 'text-accent' : ''
              }`}
            >
              {pointsWord(right ? points : 0)}
            </p>
            <p className="mt-1 text-[14px] font-semibold leading-[1.42] text-white/70 text-pretty">
              {question.kind === 'order' && !right && (
                <>
                  {t('placedRight', {
                    count: placedRight(question, response as readonly string[]),
                    total: question.answer.length,
                  })}{' '}
                </>
              )}
              {text.fact(question)}
            </p>
            <Button
              variant="cta"
              size="lg"
              className="mt-3.5 flex w-full items-center justify-center gap-2"
              onClick={onNext}
            >
              {last ? t('seeScore') : t('next')}
              <ArrowRight className="size-[18px]" aria-hidden="true" />
            </Button>
          </div>
        ) : question.kind === 'order' ? (
          <Button
            variant="cta"
            size="lg"
            className="w-full justify-center"
            onClick={() => answer(order)}
          >
            {t('check')}
          </Button>
        ) : (
          <p className="text-center text-[13px] font-semibold text-white/55">
            {t('hint')}
          </p>
        )}
      </div>
    </div>
  );
};

export default QuizQuestion;
