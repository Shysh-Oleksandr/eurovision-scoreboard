'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import { QUIZ_LADDER, QuizRound, isCorrect } from '../quiz/round';
import type { QuizResponse } from '../quiz/types';

import { getSpecialBackgroundStyle } from '@/components/countryItem/utils/gradientUtils';
import { useGeneralStore } from '@/state/generalStore';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

type ChipState = 'won' | 'lost' | 'now' | 'next' | 'idle';

interface QuizLadderProps {
  /** Without a round: the ladder as an explanation, every chip alike. */
  round?: QuizRound;
  responses?: readonly QuizResponse[];
  /** The question shown. */
  at?: number;
  /** The chip of the answer just given turns with a pop (once). */
  popAt?: number | null;
  /** The start screen's bigger chips. */
  large?: boolean;
}

/**
 * The round's points as the theme's own points strip (`panelInfo` colours,
 * round or square as the theme's rows are): 1 2 3 4 5 6 7 8 10 12, a chip
 * per question. The one being played is ringed in the accent, right answers
 * take the given points' colours (douze colours for the last), wrong ones
 * are struck out, the rest wait faintly.
 */
const QuizLadder: React.FC<QuizLadderProps> = ({
  round,
  responses = [],
  at = -1,
  popAt = null,
  large = false,
}) => {
  const t = useTranslations('trivia.quiz');
  const { roundedCountryContainer: rounded } = useThemeSpecifics();
  const overrides = useGeneralStore((s) => s.customTheme?.overrides || null);
  const themeYear = useGeneralStore(
    (s) => s.customTheme?.baseThemeYear ?? s.themeYear,
  );
  const idleStyle = getSpecialBackgroundStyle(
    'bg-panelInfo-inactiveBg',
    overrides,
    themeYear,
  );
  const shape = rounded ? 'rounded-full' : 'rounded-[6px]';

  const stateOf = (i: number): ChipState => {
    if (!round) return 'idle';
    if (i < responses.length) {
      return isCorrect(round.questions[i], responses[i]) ? 'won' : 'lost';
    }

    return i === at ? 'now' : 'next';
  };

  return (
    <ol
      aria-label={t('ladder')}
      className="grid grid-cols-10 gap-0.5 px-1.5 py-2.5"
    >
      {QUIZ_LADDER.map((points, i) => {
        const state = stateOf(i);
        const douze = points === 12;
        const chipClass = {
          idle: 'bg-panelInfo-inactiveBg text-panelInfo-inactiveText',
          next: 'bg-panelInfo-inactiveBg text-panelInfo-inactiveText opacity-45',
          now: 'bg-panelInfo-inactiveBg text-panelInfo-inactiveText shadow-[0_0_0_2px_var(--accent)]',
          won: douze
            ? 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText'
            : 'bg-panelInfo-activeBg text-panelInfo-activeText',
          lost: 'bg-transparent text-white/40 line-through decoration-2 shadow-[inset_0_0_0_1.5px_var(--hair-2)]',
        }[state];

        return (
          <li
            key={points}
            className="grid min-w-0 place-items-center"
            aria-label={
              round
                ? t('chip', {
                    n: i + 1,
                    points,
                    state: t(`chipState.${state}`),
                  })
                : undefined
            }
          >
            <span
              aria-hidden={round ? 'true' : undefined}
              className={`grid place-items-center font-extrabold tabular-nums transition-colors duration-300 ${shape} ${
                large
                  ? 'size-[30px] text-[13px] 2cols:size-[34px] 2cols:text-[14px]'
                  : 'size-[28px] text-[12.5px] 2cols:size-[31px] 2cols:text-[13px]'
              } ${chipClass} ${popAt === i ? 'dp-quiz-chip' : ''}`}
              style={
                state === 'won' || state === 'lost' ? undefined : idleStyle
              }
            >
              {points}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

export default QuizLadder;
