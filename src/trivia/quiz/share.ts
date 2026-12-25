import { SHARE_MARKS } from '../daily/share';

import { QuizRound, isCorrect, quizLinkValue } from './round';
import type { QuizResponse } from './types';

/** The site's link that plays the same round. */
export const quizShareUrl = (round: Pick<QuizRound, 'filter' | 'seed'>) =>
  `https://douzepoints.app/?quiz=${quizLinkValue(round)}`;

/**
 * A finished round to share: the (translated) title line, a heart per
 * question (💚 right, 🖤 wrong) with no answers in it, and the link that
 * plays the same round.
 */
export const buildQuizShareText = (
  title: string,
  round: QuizRound,
  responses: readonly QuizResponse[],
) =>
  [
    title,
    round.questions
      .map((question, i) =>
        responses[i] !== undefined && isCorrect(question, responses[i])
          ? SHARE_MARKS.hit
          : SHARE_MARKS.miss,
      )
      .join(''),
    quizShareUrl(round),
  ].join('\n');
