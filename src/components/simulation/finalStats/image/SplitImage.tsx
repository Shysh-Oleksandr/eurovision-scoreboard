import { useTranslations } from 'next-intl';
import React from 'react';

import { useFlagSettings } from '../StatsFlag';

import { EntryImageFlag } from './ImageFlag';
import {
  FEW_ENTRIES,
  hasLongPoints,
  useImageRankings,
} from './useImageRankings';

import type { StatsSource } from '@/graphics/render/DesignDataContext';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { Country } from '@/models';

/** Past this many letters a name is set smaller, to stay in two lines. */
const LONG_NAME = 22;

/** A long word can't wrap ("Liechtenstein"): it's set smaller, never split. */
const wordSize = (name: string) => {
  const longest = Math.max(...name.split(/[\s-]+/).map((word) => word.length));

  if (longest > 11) return 'longest';

  return longest > 7 ? 'long' : undefined;
};

/** The three rankings side by side: the total's, the jury's, the televote's. */
const SplitImage: React.FC<{ stats: StatsSource; limit?: number }> = ({
  stats,
  limit,
}) => {
  const t = useTranslations('simulation.finalStats');
  const flagSettings = useFlagSettings();
  const { hasSplit, byTotal, byJury, byTelevote } = useImageRankings(stats);

  const lists: {
    key: 'combined' | 'jury' | 'televote';
    label: string;
    countries: Country[];
  }[] = [
    {
      key: 'combined',
      label: hasSplit ? t('total') : t('points'),
      countries: byTotal,
    },
  ];

  if (hasSplit) {
    lists.push(
      { key: 'jury', label: t('jury'), countries: byJury },
      { key: 'televote', label: t('televote'), countries: byTelevote },
    );
  }
  const count = Math.min(limit ?? Infinity, byTotal.length);

  return (
    <div
      className="dp-simg dp-simg-split"
      data-lists={lists.length}
      data-few={count <= FEW_ENTRIES || undefined}
      data-long={hasLongPoints(stats, hasSplit) || undefined}
    >
      {lists.map(({ key, label, countries }) => (
        <div key={key} className="dp-simg-list">
          <div className="dp-simg-list-head">
            {key !== 'combined' && (
              <i
                className={`dp-stats-swatch ${
                  key === 'jury' ? 'is-jury' : 'is-tele'
                }`}
              />
            )}
            {label}
          </div>
          {countries.slice(0, count).map((country, index) => (
            <div
              key={country.code}
              className="dp-simg-line"
              data-first={index === 0 || undefined}
            >
              <span className="dp-simg-place">{index + 1}</span>
              <EntryImageFlag
                country={country}
                settings={flagSettings}
                size={index === 0 ? 38 : 27}
              />
              <span
                className="dp-simg-name"
                data-long={country.name.length > LONG_NAME || undefined}
                data-word={wordSize(country.name)}
              >
                {country.name}
              </span>
              <b>{toFixedIfDecimalFloat(stats.getPoints(country, key))}</b>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};

export default SplitImage;
