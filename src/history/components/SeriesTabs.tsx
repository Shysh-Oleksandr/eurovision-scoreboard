'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import type { EditionSeries } from '../editionsData';
import { pushHistoryPath } from '../navigation';
import { historyPath, yoursPath } from '../route';

import Segmented from '@/components/common/Segmented';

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
    <Segmented
      className="w-full flex-none 2cols:w-auto"
      ariaLabel={t('front.seriesSwitch')}
      value={value}
      options={TABS.map((tab) => ({
        value: tab.value,
        label: t(tab.label as never),
      }))}
      onChange={(next) =>
        pushHistoryPath(TABS.find((tab) => tab.value === next)!.to)
      }
    />
  );
};

export default SeriesTabs;
