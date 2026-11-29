import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { ScoreTable } from './scoreTableData';
import StatsFlag, { useFlagSettings } from './StatsFlag';

import { getShortCodes } from '@/data/countries/shortCodes';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { useChosenShortCodes } from '@/hooks/useChosenShortCodes';

interface ScoreTableViewProps {
  /** One vote's table, or null when it has no ballots to count. */
  table: ScoreTable | null;
}

/** The strongest shade (the column's highest count) is white at this %. */
const MAX_SHADE = 26;

/**
 * The countback: every entry (ranked in this vote) against every score,
 * how many of each it got, with how many countries gave it points before
 * them. Shading grows with the count; the top score's column is in the
 * accent. Where entries level on points were split, the deciding cells are
 * outlined, so the official tie-break reads off the table.
 */
const ScoreTableView = ({ table }: ScoreTableViewProps) => {
  const t = useTranslations('simulation.finalStats');
  const flagSettings = useFlagSettings();
  const chosenShortCodes = useChosenShortCodes();
  const codes = useMemo(
    () =>
      getShortCodes(
        table?.rows.map((row) => row.country) ?? [],
        chosenShortCodes,
      ),
    [table, chosenShortCodes],
  );

  if (!table) {
    return (
      <p className="m-0 px-4 py-3 text-[13px] font-semibold text-white/55">
        {t('topPoints.noBallots')}
      </p>
    );
  }

  const { values, rows, maxCount, deciders } = table;
  const shadeOf = (count: number) =>
    maxCount > 0
      ? Math.round(MAX_SHADE * (count / maxCount) ** 1.3 * 10) / 10
      : 0;

  return (
    <div className="flex flex-col h-full min-h-0">
      <p className="m-0 px-3 2cols:px-4 pb-2 min-h-[40px] 2cols:min-h-[30px] flex items-center text-[12.5px] 2cols:text-[13px] font-semibold leading-[1.35] text-white/75">
        {deciders.size > 0 ? t('topPoints.tieNote') : t('topPoints.allHint')}
      </p>
      <div className="dp-stats-scroll narrow-scrollbar flex-1 min-h-0">
        <table className="dp-stats-table dp-stats-matrix dp-stats-scores">
          <thead>
            <tr>
              <th scope="col" className="dp-stats-rowhead dp-stats-corner">
                <span className="dp-stats-rowhead-in">
                  <span className="dp-stats-place" />
                  <span className="min-w-0 flex-1 text-left">
                    {t('country')}
                  </span>
                  <span className="text-right">{t('points')}</span>
                </span>
              </th>
              <th
                scope="col"
                className="dp-stats-voter dp-stats-scores-voters"
                title={t('topPoints.countriesHint')}
              >
                {t('topPoints.countries')}
              </th>
              {values.map((value, index) => (
                <th
                  key={value}
                  scope="col"
                  className={`dp-stats-voter dp-stats-scores-value${
                    index === 0 ? ' is-top' : ''
                  }`}
                >
                  {toFixedIfDecimalFloat(value)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const decider = deciders.get(row.country.code);

              return (
                <tr key={row.country.code}>
                  <th scope="row" className="dp-stats-rowhead">
                    <span className="dp-stats-rowhead-in">
                      <span className="dp-stats-place">{row.place}</span>
                      <StatsFlag
                        country={row.country}
                        settings={flagSettings}
                      />
                      <span className="dp-stats-rowname">
                        {row.country.name}
                      </span>
                      <span aria-hidden="true" className="dp-stats-rowcode">
                        {codes[row.country.code]}
                      </span>
                      <span className="dp-stats-rowtotal">
                        {toFixedIfDecimalFloat(row.points)}
                      </span>
                    </span>
                  </th>
                  <td
                    className={`dp-stats-scores-voters${
                      decider === 'voters' ? ' is-decider' : ''
                    }`}
                  >
                    {row.voters}
                  </td>
                  {row.counts.map((count, index) => (
                    <td
                      key={values[index]}
                      className={
                        [
                          count > 0 && index === 0 ? 'is-top' : '',
                          decider === index ? 'is-decider' : '',
                        ]
                          .filter(Boolean)
                          .join(' ') || undefined
                      }
                      style={
                        count > 0
                          ? ({
                              '--shade': shadeOf(count),
                            } as React.CSSProperties)
                          : undefined
                      }
                    >
                      {count > 0 ? count : ''}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ScoreTableView;
