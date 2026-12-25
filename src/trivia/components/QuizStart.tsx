'use client';
import { Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId } from 'react';

import { QUIZ_MAX_POINTS } from '../quiz/round';
import { QUIZ_FILTERS, QuizFilter } from '../quiz/types';

import QuizLadder from './QuizLadder';

import Button from '@/components/common/Button';
import SegmentedTabs from '@/components/common/SegmentedTabs';

/** Which years: the filter as the segmented switch, and what it covers. */
export const QuizYears: React.FC<{
  value: QuizFilter;
  onChange: (filter: QuizFilter) => void;
  lastYear: number;
  label: string;
  withLine?: boolean;
}> = ({ value, onChange, lastYear, label, withLine = true }) => {
  const t = useTranslations('trivia.quiz');
  const id = useId();

  return (
    <div>
      <p id={id} className="text-[15px] font-extrabold tracking-[-0.01em]">
        {label}
      </p>
      <SegmentedTabs
        ariaLabelledBy={id}
        large
        className="!flex mt-2 w-full"
        value={value}
        onChange={onChange}
        tabs={QUIZ_FILTERS.map((filter) => ({
          value: filter,
          label: t(`filter.${filter}`),
        }))}
      />
      {withLine && (
        <p className="mt-2 text-[13px] font-semibold text-white/70">
          {t(`filterLine.${value}`, { last: String(lastYear) })}
        </p>
      )}
    </div>
  );
};

interface QuizStartProps {
  filter: QuizFilter;
  onFilter: (filter: QuizFilter) => void;
  lastYear: number;
  onPlay: () => void;
}

/**
 * The Quiz's first look: the ladder explains the scoring (ten chips, 1 to
 * 12, under one line), then which years, three example questions and Play.
 * One column, centred on wider screens.
 */
const QuizStart: React.FC<QuizStartProps> = ({
  filter,
  onFilter,
  lastYear,
  onPlay,
}) => {
  const t = useTranslations('trivia.quiz');

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain narrow-scrollbar">
      <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col px-3.5 pb-[calc(14px+var(--modal-safe-bottom,0px))] pt-3 2cols:px-0 2cols:pb-6 2cols:pt-4">
        <div className="rounded-[14px] border border-white/10 bg-p-900 px-3.5 pb-3.5 pt-4">
          <h3 className="text-[22px] font-extrabold leading-[1.18] tracking-[-0.02em] text-balance">
            {t('intro')}
          </h3>
          <p className="mt-1.5 text-[14px] font-semibold leading-[1.45] text-white/70 text-pretty">
            {t('introText')}
          </p>
          <div className="mt-3.5 rounded-xl border border-white/10 bg-black/25">
            <QuizLadder large />
          </div>
          <div className="flex justify-between gap-2 px-1 pt-2 text-[12px] font-bold text-white/55">
            <span>{t('ladderFirst')}</span>
            <span>{t('ladderMax', { points: QUIZ_MAX_POINTS })}</span>
            <span>{t('ladderLast')}</span>
          </div>
        </div>
        <div className="mt-5">
          <QuizYears
            value={filter}
            onChange={onFilter}
            lastYear={lastYear}
            label={t('years')}
          />
        </div>
        <p className="mt-5 text-[15px] font-extrabold tracking-[-0.01em]">
          {t('examplesTitle')}
        </p>
        <ul className="mt-2 flex flex-col gap-1.5 text-[14px] font-bold leading-snug text-white/70">
          <li>{t('examples.one')}</li>
          <li>{t('examples.two')}</li>
          <li>{t('examples.three')}</li>
        </ul>
        <div className="mt-auto pt-5">
          <Button
            variant="cta"
            size="lg"
            className="w-full justify-center"
            onClick={onPlay}
            Icon={<Play className="size-[18px]" aria-hidden="true" />}
          >
            {t('play')}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default QuizStart;
