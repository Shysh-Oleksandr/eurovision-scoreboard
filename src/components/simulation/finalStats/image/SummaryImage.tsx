import { useTranslations } from 'next-intl';
import React from 'react';

import { useFlagSettings } from '../StatsFlag';

import { EntryImageFlag } from './ImageFlag';
import {
  FEW_ENTRIES,
  hasLongPoints,
  useImageRankings,
} from './useImageRankings';

import EntrySongText from '@/components/common/EntrySongText';
import {
  StatsSource,
  useDesignData,
} from '@/graphics/render/DesignDataContext';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';

/**
 * The result: a row per entry with its total and, on a stage with both, the
 * jury and televote points and places, drawn as a bar against the winner's.
 * The winner's row is the big one.
 */
const SummaryImage: React.FC<{ stats: StatsSource; limit?: number }> = ({
  stats,
  limit,
}) => {
  const t = useTranslations('simulation.finalStats');
  const flagSettings = useFlagSettings();
  const sharedFlag = useSharedFlag();
  const { songOf } = useDesignData();
  const { hasSplit, byTotal, juryPlace, televotePlace, maxTotal } =
    useImageRankings(stats);
  const { getPoints } = stats;
  const rows = limit ? byTotal.slice(0, limit) : byTotal;
  const few = rows.length <= FEW_ENTRIES;

  const channel = (
    kind: 'jury' | 'televote',
    points: number,
    place: number | undefined,
  ) => (
    <span className="dp-simg-channel" data-channel={kind}>
      <b>{toFixedIfDecimalFloat(points)}</b>
      <span>{place ? t('placeOrdinal', { place }) : ''}</span>
    </span>
  );

  return (
    <div
      className="dp-simg dp-simg-summary"
      data-split={hasSplit || undefined}
      data-few={few || undefined}
      data-long={hasLongPoints(stats, hasSplit) || undefined}
    >
      <div className="dp-simg-row dp-simg-head">
        <span />
        <span>{t('country')}</span>
        <span className="text-right">
          {hasSplit ? t('total') : t('points')}
        </span>
        {hasSplit && (
          <>
            <span className="text-right">
              <i className="dp-stats-swatch is-jury" />
              {t('jury')}
            </span>
            <span className="text-right">
              <i className="dp-stats-swatch is-tele" />
              {t('televote')}
            </span>
          </>
        )}
      </div>
      {rows.map((country, index) => {
        const total = getPoints(country, 'combined');
        const jury = getPoints(country, 'jury');
        const televote = getPoints(country, 'televote');
        const isFirst = index === 0;
        const song = isFirst ? songOf?.(country.code) : undefined;

        return (
          <div
            key={country.code}
            className="dp-simg-row"
            data-first={isFirst || undefined}
          >
            <span className="dp-simg-place">{index + 1}</span>
            <span className="dp-simg-who">
              {!sharedFlag && (
                // One width for every row, the winner's too: the bars start
                // at the same place, or they can't be compared.
                <span className="dp-simg-flag">
                  <EntryImageFlag
                    country={country}
                    settings={flagSettings}
                    size={isFirst ? 50 : few ? 40 : 32}
                  />
                </span>
              )}
              <span className="dp-simg-words">
                <span className="dp-simg-name">{country.name}</span>
                {song && (
                  <span className="dp-simg-song">
                    <EntrySongText entry={song} />
                  </span>
                )}
                {hasSplit && maxTotal > 0 && (
                  <span
                    className="dp-stats-bar"
                    style={{ width: `${(total / maxTotal) * 100}%` }}
                  >
                    <i className="is-jury" style={{ flexGrow: jury }} />
                    <i className="is-tele" style={{ flexGrow: televote }} />
                  </span>
                )}
              </span>
            </span>
            <span className="dp-simg-total">
              {toFixedIfDecimalFloat(total)}
            </span>
            {hasSplit && (
              <>
                {channel('jury', jury, juryPlace.get(country.code))}
                {channel('televote', televote, televotePlace.get(country.code))}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default SummaryImage;
