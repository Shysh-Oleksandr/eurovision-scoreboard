import fs from 'node:fs';
import path from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import { createRng } from '../../state/allocationDraw/rng';
import { TriviaData, indexTriviaData } from '../triviaIndex';
import { useTriviaStore } from '../triviaStore';

import { freshRound, makeRound } from './round';

const index = indexTriviaData(
  JSON.parse(
    fs.readFileSync(
      path.join(process.cwd(), 'public', 'data', 'trivia', 'esc-trivia.json'),
      'utf8',
    ),
  ) as TriviaData,
);

describe('a Quiz round in the store', () => {
  beforeEach(() => {
    useTriviaStore.setState({ quiz: null, quizRecent: [], quizLink: null });
  });

  it('answers once per question, shows the verdict, then moves on', () => {
    const round = makeRound(index, { seed: 'STORE1' });
    const s = () => useTriviaStore.getState();

    s().startQuiz(round);
    expect(s().quiz).toMatchObject({ at: 0, responses: [] });
    s().nextQuiz(); // nothing answered yet
    expect(s().quiz?.at).toBe(0);
    s().answerQuiz(round.questions[0].answer);
    s().answerQuiz(round.questions[0].answer); // a second tap doesn't count
    expect(s().quiz?.responses).toHaveLength(1);
    expect(s().quiz?.at).toBe(0);
    s().nextQuiz();
    expect(s().quiz?.at).toBe(1);

    round.questions.slice(1).forEach((q) => {
      s().answerQuiz(q.answer);
      s().nextQuiz();
    });
    expect(s().quiz?.at).toBe(10);
    s().answerQuiz(0); // over
    expect(s().quiz?.responses).toHaveLength(10);
  });

  it('remembers recent questions and keeps the filter', () => {
    const s = () => useTriviaStore.getState();

    for (let i = 0; i < 15; i += 1) {
      s().startQuiz(
        freshRound(index, 'classics', s().quizRecent, createRng(i)),
      );
    }
    expect(s().quizFilter).toBe('classics');
    expect(s().quizRecent.length).toBe(120);
    expect(new Set(s().quizRecent).size).toBe(120);
  });

  it('opens a shared round’s link, and ignores a broken one', () => {
    const s = () => useTriviaStore.getState();

    s().openQuizLink('since2000-K7Q2MX');
    expect(s()).toMatchObject({
      dailyOpen: true,
      view: 'quiz',
      quizLink: { filter: 'since2000', seed: 'K7Q2MX' },
    });
    s().clearQuizLink();
    s().openQuizLink('nope');
    expect(s().quizLink).toBeNull();
  });
});
