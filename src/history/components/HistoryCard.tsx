'use client';
import { BookOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import { openHistory } from '../navigation';

/**
 * The setup hub's way into History (.scratch/history/spec.md §4): a tile in
 * the Calendar row, beside Trivia, in the libraries' style. History opens
 * over the hub; Close comes back to it.
 */
const HistoryCard: React.FC = () => {
  const t = useTranslations('history');

  return (
    <button
      type="button"
      onClick={() => openHistory()}
      className="dp-cal-tile flex items-center gap-2 pl-[13px] pr-[15px] 2cols:gap-[11px] 2cols:pl-[15px] 2cols:pr-[18px]"
    >
      <BookOpen
        className="size-4 flex-none text-accent 2cols:size-[22px]"
        aria-hidden="true"
      />
      <span className="text-left">
        <span className="block whitespace-nowrap text-[14.5px] font-extrabold tracking-[-0.01em] 2cols:text-[15px]">
          {t('title')}
        </span>
        <span className="mt-0.5 block whitespace-nowrap text-[12.5px] font-semibold text-white/70">
          {t('waysIn.cardStat')}
        </span>
      </span>
    </button>
  );
};

export default HistoryCard;
