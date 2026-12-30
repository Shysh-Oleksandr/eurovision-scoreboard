'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import type { EditionSeries } from '../editionsData';
import { pushHistoryPath } from '../navigation';
import { historyPath, yoursPath } from '../route';

const TABS: {
  value: EditionSeries | 'yours';
  label: string;
  to: string;
}[] = [
  {
    value: 'esc',
    label: 'seriesTab.esc',
    to: historyPath({ kind: 'front', series: 'esc' }),
  },
  {
    value: 'jesc',
    label: 'seriesTab.jesc',
    to: historyPath({ kind: 'front', series: 'jesc' }),
  },
  { value: 'yours', label: 'yours.tab', to: yoursPath({ page: 'front' }) },
];

/**
 * The front pages' switch: Eurovision, Junior, the fan's own contests. On
 * phones it fills its line (Countries and Records go under it); wider
 * screens keep them side by side.
 */
const SeriesTabs: React.FC<{ value: EditionSeries | 'yours' }> = ({
  value,
}) => {
  const t = useTranslations('history');

  return (
    <div
      role="tablist"
      aria-label={t('front.seriesSwitch')}
      className="dp-sim-seg flex w-full flex-none gap-0.5 rounded-xl p-[3px] 2cols:w-auto"
    >
      {TABS.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={tab.value === value}
          onClick={() => pushHistoryPath(tab.to)}
          className={`${
            tab.value === value ? 'is-on' : 'text-white/70 hover:text-white'
          } h-[34px] min-w-0 flex-auto whitespace-nowrap rounded-[9px] px-2 text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent 2cols:flex-none 2cols:px-3.5`}
        >
          {t(tab.label as never)}
        </button>
      ))}
    </div>
  );
};

export default SeriesTabs;
