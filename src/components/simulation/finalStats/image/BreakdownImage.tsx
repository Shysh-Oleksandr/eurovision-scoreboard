import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { buildMatrix, matrixShade } from '../breakdownMatrix';
import { useFlagSettings } from '../StatsFlag';

import { EntryImageFlag, ImageFlag } from './ImageFlag';

import { getShortCodes } from '@/data/countries/shortCodes';
import type { StatsSource } from '@/graphics/render/DesignDataContext';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { useChosenShortCodes } from '@/hooks/useChosenShortCodes';
import { StageVotingMode, StageVotingType } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { isTelevoteTotalsOnly } from '@/state/scoreboard/boardBallots';

/**
 * Every voter × every entry, as in the window: codes under the voters' flags,
 * white shading that grows with the points, the top value in the accent and a
 * dash where a country would vote for itself.
 */
const BreakdownImage: React.FC<{ stats: StatsSource; limit?: number }> = ({
  stats,
  limit,
}) => {
  const t = useTranslations('simulation.finalStats');
  const flagSettings = useFlagSettings();
  const chosenShortCodes = useChosenShortCodes();
  const getStageVotingCountries = useCountriesStore(
    (state) => state.getStageVotingCountries,
  );
  const {
    selectedStage,
    selectedStageId,
    selectedVoteType,
    rankedCountries,
    getCellPoints,
    getPoints,
    votingCountries,
    votes,
  } = stats;

  const voters = useMemo(
    () =>
      votingCountries ??
      getStageVotingCountries(selectedStageId ?? undefined, {
        channel:
          selectedVoteType === StageVotingType.JURY
            ? 'jury'
            : selectedVoteType === StageVotingType.TELEVOTE
            ? 'televote'
            : 'all',
      }),
    [
      votingCountries,
      getStageVotingCountries,
      selectedStageId,
      selectedVoteType,
    ],
  );
  const codes = useMemo(
    () => getShortCodes([...rankedCountries, ...voters], chosenShortCodes),
    [rankedCountries, voters, chosenShortCodes],
  );
  // The shading follows the whole stage, so a top 10 keeps its colours.
  const { values, top } = useMemo(
    () =>
      buildMatrix({
        stage: selectedStage,
        voteType: selectedVoteType,
        rankedCountries,
        voters,
        getCellPoints,
        votes,
      }),
    [
      selectedStage,
      selectedVoteType,
      rankedCountries,
      voters,
      getCellPoints,
      votes,
    ],
  );
  // A televote typed in as totals has no cells: say so under the table.
  const note =
    selectedVoteType === StageVotingType.JURY ||
    !isTelevoteTotalsOnly(selectedStage, votes)
      ? null
      : selectedVoteType === StageVotingType.TELEVOTE ||
        selectedStage?.votingMode === StageVotingMode.TELEVOTE_ONLY
      ? t('topPoints.noBallots')
      : t('televoteTotalsOnly');
  const rows = limit ? rankedCountries.slice(0, limit) : rankedCountries;

  return (
    <div
      className="dp-simg dp-simg-matrix"
      style={{ '--voters': voters.length } as React.CSSProperties}
    >
      <div className="dp-simg-mrow dp-simg-mhead">
        <span className="dp-simg-mwho">
          <span className="dp-simg-place" />
          <span className="flex-1">{t('country')}</span>
          <span>{t('points')}</span>
        </span>
        {voters.map((voter) => (
          <span key={voter.code} className="dp-simg-voter">
            <ImageFlag country={voter} settings={flagSettings} size={28} />
            {codes[voter.code]}
          </span>
        ))}
      </div>
      {rows.map((country, r) => (
        <div
          key={country.code}
          className="dp-simg-mrow"
          data-first={r === 0 || undefined}
        >
          <span className="dp-simg-mwho">
            <span className="dp-simg-place">{country.rank}</span>
            <EntryImageFlag
              country={country}
              settings={flagSettings}
              size={30}
            />
            <span className="dp-simg-name">{country.name}</span>
            <b>{toFixedIfDecimalFloat(getPoints(country))}</b>
          </span>
          {voters.map((voter, c) => {
            const value = values[r][c];

            if (voter.code === country.code) {
              return (
                <span key={voter.code} className="dp-simg-cell is-self">
                  –
                </span>
              );
            }

            return (
              <span
                key={voter.code}
                className={`dp-simg-cell ${
                  value > 0 && value === top ? 'is-top' : ''
                }`}
                style={
                  value > 0
                    ? ({
                        '--shade': matrixShade(value, top),
                      } as React.CSSProperties)
                    : undefined
                }
              >
                {value > 0 ? toFixedIfDecimalFloat(value) : ''}
              </span>
            );
          })}
        </div>
      ))}
      {note && <div className="dp-simg-note">{note}</div>}
    </div>
  );
};

export default BreakdownImage;
