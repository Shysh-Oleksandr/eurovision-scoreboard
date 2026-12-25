'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useState } from 'react';

import {
  QUIZ_ROUND_LENGTH,
  freshRound,
  makeRound,
  roundPoints,
} from '../quiz/round';
import { buildQuizShareText } from '../quiz/share';
import { loadTriviaData } from '../triviaData';
import type { TriviaIndex } from '../triviaIndex';
import { useTriviaStore } from '../triviaStore';
import { useQuizText } from '../useQuizText';

import QuizEnd from './QuizEnd';
import QuizQuestion from './QuizQuestion';
import QuizStart from './QuizStart';

import { shareText } from '@/helpers/fileActions';
import { toast } from '@/helpers/toast';

/** The Quiz once the data is in: the start, a question, or the round's end. */
const QuizScreens: React.FC<{ index: TriviaIndex }> = ({ index }) => {
  const t = useTranslations('trivia.quiz');
  const tShare = useTranslations('trivia.share');
  const text = useQuizText(index);
  const play = useTriviaStore((s) => s.quiz);
  const filter = useTriviaStore((s) => s.quizFilter);
  const link = useTriviaStore((s) => s.quizLink);
  const setFilter = useTriviaStore((s) => s.setQuizFilter);
  const startQuiz = useTriviaStore((s) => s.startQuiz);
  const answerQuiz = useTriviaStore((s) => s.answerQuiz);
  const nextQuiz = useTriviaStore((s) => s.nextQuiz);
  const lastYear = useMemo(
    () =>
      Math.max(
        ...index.data.years.filter((e) => !e.cancelled).map((e) => e.year),
      ),
    [index],
  );

  // A shared round's link plays that round (made from its seed alone).
  useEffect(() => {
    if (link) startQuiz(makeRound(index, link));
  }, [index, link, startQuiz]);

  const start = () =>
    startQuiz(freshRound(index, filter, useTriviaStore.getState().quizRecent));

  const share = async () => {
    if (!play) return;
    const points = roundPoints(play.round, play.responses);
    const name = text.filterName(play.round.filter);
    const title =
      points > 0
        ? t('shareTitle', { filter: name, points })
        : t('shareTitleNul', { filter: name });

    try {
      const result = await shareText(
        buildQuizShareText(title, play.round, play.responses),
      );

      if (result === 'copied') toast.success(tShare('copied'));
      if (result === 'unsupported') toast.error(tShare('failed'));
    } catch {
      toast.error(tShare('failed'));
    }
  };

  if (!play) {
    return (
      <QuizStart
        filter={filter}
        onFilter={setFilter}
        lastYear={lastYear}
        onPlay={start}
      />
    );
  }

  if (play.at >= QUIZ_ROUND_LENGTH) {
    return (
      <QuizEnd
        play={play}
        text={text}
        filter={filter}
        onFilter={setFilter}
        lastYear={lastYear}
        onAgain={start}
        onShare={share}
      />
    );
  }

  return (
    <QuizQuestion
      key={play.round.seed + play.round.filter}
      play={play}
      text={text}
      filterName={text.filterName(play.round.filter)}
      onAnswer={answerQuiz}
      onNext={nextQuiz}
    />
  );
};

/**
 * The Quiz tab (docs/trivia.md §11): rounds of ten questions made from the
 * data on this device, a round kept until it's over or another starts.
 */
const QuizView: React.FC = () => {
  const t = useTranslations('trivia.quiz');
  const [index, setIndex] = useState<TriviaIndex | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    loadTriviaData().then(
      (loaded) => !cancelled && setIndex(loaded),
      () => !cancelled && setFailed(true),
    );

    return () => {
      cancelled = true;
    };
  }, []);

  if (!index) {
    return (
      <p className="p-8 text-center text-[14px] font-semibold text-white/70">
        {failed ? t('error') : t('loading')}
      </p>
    );
  }

  return <QuizScreens index={index} />;
};

export default QuizView;
