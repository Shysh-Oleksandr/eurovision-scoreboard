import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { useFlagSettings } from '../StatsFlag';
import { buildTopPointsData } from '../topPointsData';

import { EntryImageFlag, ImageFlag } from './ImageFlag';
import { useImageRankings } from './useImageRankings';
import { useImageVoters } from './useImageVoters';

import { getShortCodes } from '@/data/countries/shortCodes';
import type { StatsSource } from '@/graphics/render/DesignDataContext';
import { useChosenShortCodes } from '@/hooks/useChosenShortCodes';
import type { BaseCountry } from '@/models';

/**
 * Who got the 12s and from whom, the jury's and then the televote's: the
 * count, the entry and its givers by flag and code.
 */
const TopPointsImage: React.FC<{ stats: StatsSource }> = ({ stats }) => {
  const t = useTranslations('simulation.finalStats');
  const flagSettings = useFlagSettings();
  const chosenShortCodes = useChosenShortCodes();
  const { byTotal } = useImageRankings(stats);
  const voters = useImageVoters(stats);

  const byCode = useMemo(
    () =>
      new Map<string, BaseCountry>(
        [...voters, ...byTotal].map((country) => [
          country.code,
          country as BaseCountry,
        ]),
      ),
    [voters, byTotal],
  );
  const codes = useMemo(
    () => getShortCodes(Array.from(byCode.values()), chosenShortCodes),
    [byCode, chosenShortCodes],
  );
  const lists = useMemo(
    () =>
      stats.selectedStage
        ? buildTopPointsData({
            stage: stats.selectedStage,
            ranked: byTotal,
            voters,
            votes: stats.votes,
          }).lists
        : [],
    [stats.selectedStage, stats.votes, byTotal, voters],
  );

  return (
    <div className="dp-simg dp-simg-top">
      {lists.map((list) => (
        <div key={list.channel} className="dp-simg-top-list">
          <div className="dp-simg-list-head">
            {lists.length > 1 && (
              <i
                className={`dp-stats-swatch ${
                  list.channel === 'jury' ? 'is-jury' : 'is-tele'
                }`}
              />
            )}
            {t(list.channel)}
            {list.top !== null && (
              <span className="ml-auto">
                {t('topPoints.points', { points: list.top })}
              </span>
            )}
          </div>
          {list.top === null ? (
            <p className="dp-simg-note">{t('topPoints.noBallots')}</p>
          ) : (
            list.rows.map((row, index) => {
              const country = byCode.get(row.code);
              const groupStart =
                index === 0 || list.rows[index - 1].count !== row.count;

              return (
                <div
                  key={row.code}
                  className="dp-simg-top-row"
                  data-first={index === 0 || undefined}
                >
                  <b>{groupStart ? row.count : ''}</b>
                  <span className="dp-simg-who">
                    {country && (
                      <EntryImageFlag
                        country={country}
                        settings={flagSettings}
                        size={34}
                      />
                    )}
                    <span className="dp-simg-name">
                      {country?.name ?? row.code}
                    </span>
                  </span>
                  <span className="dp-simg-givers">
                    {row.givers.map((giver) => {
                      const voter = byCode.get(giver.code);

                      return (
                        <span key={giver.code} className="dp-simg-giver">
                          {voter && (
                            <ImageFlag
                              country={voter}
                              settings={flagSettings}
                              size={23}
                            />
                          )}
                          {codes[giver.code] ?? giver.code.toUpperCase()}
                          {giver.times > 1 ? ` ×${giver.times}` : ''}
                        </span>
                      );
                    })}
                  </span>
                </div>
              );
            })
          )}
        </div>
      ))}
    </div>
  );
};

export default TopPointsImage;
