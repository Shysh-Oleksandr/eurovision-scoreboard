'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useState } from 'react';

import { loadTriviaData } from '../triviaData';
import type { TriviaIndex } from '../triviaIndex';
import { useTriviaStore } from '../triviaStore';

import YearBoard from './YearBoard';
import YearsMap from './YearsMap';

/** One empty object, so the store selector stays stable. */
const NO_RESULTS: Record<string, number> = {};
/**
 * Complete the scoreboard: the years' map, or one year's board.
 */
const YearsView: React.FC<{ onCloseAll: () => void }> = ({ onCloseAll }) => {
  const t = useTranslations('trivia');
  const results = useTriviaStore((s) => s.progress.boards ?? NO_RESULTS);
  const year = useTriviaStore((s) => s.boardYear);
  const setYear = useTriviaStore((s) => s.setBoardYear);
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
        {failed ? t('state.error') : t('state.loading')}
      </p>
    );
  }

  return year !== null && index.editions.has(year) ? (
    <YearBoard
      key={year}
      index={index}
      year={year}
      onBack={() => setYear(null)}
      onCloseAll={onCloseAll}
    />
  ) : (
    <YearsMap index={index} results={results} onOpen={setYear} />
  );
};

export default YearsView;
