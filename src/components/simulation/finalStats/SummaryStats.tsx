import { useTranslations } from 'next-intl';
import React from 'react';

import { Country, EventStage, StageVotingMode } from '../../../models';

import { useBorderOpacity } from './useBorderOpacity';

import { getFlagPath } from '@/helpers/getFlagPath';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { useGeneralStore } from '@/state/generalStore';
import {
  getHostingCountryLogo,
  getHostingCountryLogoForImageGeneration,
} from '@/theme/hosting';

interface SummaryStatsProps {
  rankedCountries: (Country & { rank: number })[];
  selectedStage: EventStage | undefined;
  getPoints: (
    country: Country,
    type?: 'jury' | 'televote' | 'combined',
  ) => number;
  enableHover?: boolean;
  /** When true and COMBINED mode, show only rank/country/total (no jury/televote split) */
  aggregateTotalsOnly?: boolean;
}

const SummaryStats: React.FC<SummaryStatsProps> = ({
  rankedCountries,
  selectedStage,
  getPoints,
  enableHover = true,
  aggregateTotalsOnly = false,
}) => {
  const sharedFlag = useSharedFlag();
  const t = useTranslations('simulation.finalStats');
  const shouldShowHeartFlagIcon = useGeneralStore(
    (state) => state.settings.shouldShowHeartFlagIcon,
  );
  const shouldUse2026WhiteHeartFlags = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );

  const cssVars = useBorderOpacity(!enableHover);

  const shouldShowJuryAndTelevote =
    selectedStage &&
    !(
      aggregateTotalsOnly &&
      selectedStage.votingMode === StageVotingMode.COMBINED
    ) &&
    (selectedStage.votingMode === StageVotingMode.JURY_AND_TELEVOTE ||
      selectedStage.votingMode === StageVotingMode.COMBINED);

  // Extract common className styles
  const tableStyles = {
    headerRow: 'border-b border-solid border-primary-900',
    rankHeader:
      'p-2 min-w-[60px] w-[60px] h-auto text-center border-r border-solid border-primary-900',
    countryHeader:
      'p-2 min-w-[200px] w-[200px] h-auto text-center border-r border-solid border-primary-900',
    totalPointsHeader:
      'p-2 min-w-[100px] w-[100px] h-auto text-center border-r border-solid border-primary-900',
    juryPointsHeader:
      'p-2 min-w-[100px] w-[100px] h-auto text-center border-r border-solid border-primary-900',
    telePointsHeader:
      'p-2 min-w-[100px] w-[100px] h-auto text-center border-r border-solid border-primary-900',
    juryPlacementHeader:
      'p-2 min-w-[100px] w-[100px] h-auto text-center border-r border-solid border-primary-900',
    telePlacementHeader: 'p-2 min-w-[100px] w-[100px] h-auto text-center',
    bodyRow: `border-b border-solid border-primary-900 ${
      enableHover ? 'hover:bg-primary-800/50' : ''
    }`,
    rankCell: 'p-2 text-center border-r border-solid border-primary-900',
    countryCell: 'p-2 border-r border-solid border-primary-900',
    pointsCell: 'p-2 text-center border-r border-solid border-primary-900',
    lastCell: 'p-2 text-center',
    countryContent: 'flex items-center gap-3 pl-1 max-w-[180px]',
    countryName: 'font-medium truncate flex-1 leading-normal',
    pointsText: 'font-semibold text-lg',
    rankText: 'text-lg font-semibold',
  };

  // Calculate placements for jury and televote
  const runningOrder = selectedStage?.runningOrder;
  const runningOrderMap = React.useMemo(() => {
    if (!runningOrder || runningOrder.length === 0) return null;

    return new Map(runningOrder.map((code, idx) => [code, idx]));
  }, [runningOrder]);

  const tieBreakByRunningOrder = React.useCallback(
    (a: Country, b: Country) => {
      if (runningOrderMap) {
        const aIdx = runningOrderMap.get(a.code);
        const bIdx = runningOrderMap.get(b.code);

        if (aIdx !== undefined && bIdx !== undefined && aIdx !== bIdx) {
          return aIdx - bIdx;
        }
      }

      return a.name.localeCompare(b.name);
    },
    [runningOrderMap],
  );

  const juryPlacements = React.useMemo(() => {
    if (!shouldShowJuryAndTelevote) return new Map();

    const sortedByJury = [...rankedCountries].sort((a, b) => {
      const juryComparison = getPoints(b, 'jury') - getPoints(a, 'jury');

      if (juryComparison === 0) {
        return tieBreakByRunningOrder(a, b);
      }

      return juryComparison;
    });

    const placements = new Map<string, number>();

    sortedByJury.forEach((country, index) => {
      placements.set(country.code, index + 1);
    });

    return placements;
  }, [
    rankedCountries,
    shouldShowJuryAndTelevote,
    getPoints,
    tieBreakByRunningOrder,
  ]);

  const televotePlacements = React.useMemo(() => {
    if (!shouldShowJuryAndTelevote) return new Map();

    const sortedByTelevote = [...rankedCountries].sort((a, b) => {
      const televoteComparison =
        getPoints(b, 'televote') - getPoints(a, 'televote');

      if (televoteComparison === 0) {
        return tieBreakByRunningOrder(a, b);
      }

      return televoteComparison;
    });

    const placements = new Map<string, number>();

    sortedByTelevote.forEach((country, index) => {
      placements.set(country.code, index + 1);
    });

    return placements;
  }, [
    rankedCountries,
    shouldShowJuryAndTelevote,
    getPoints,
    tieBreakByRunningOrder,
  ]);

  return (
    <div
      className={`${enableHover ? 'overflow-auto' : ''} narrow-scrollbar`}
      style={cssVars}
    >
      <table className="text-left border-collapse w-full">
        <thead className="sticky top-0 z-10">
          <tr className={tableStyles.headerRow}>
            <th className={tableStyles.rankHeader}>{t('rank')}</th>
            <th className={tableStyles.countryHeader}>{t('country')}</th>
            <th className={tableStyles.totalPointsHeader}>
              {t('totalPoints')}
            </th>
            {shouldShowJuryAndTelevote && (
              <>
                <th className={tableStyles.juryPointsHeader}>
                  {t('juryPoints')}
                </th>
                <th className={tableStyles.telePointsHeader}>
                  {t('televotePoints')}
                </th>
                <th className={tableStyles.juryPlacementHeader}>
                  {t('juryPlacement')}
                </th>
                <th className={tableStyles.telePlacementHeader}>
                  {t('televotePlacement')}
                </th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {rankedCountries.map((country, index, array) => {
            const isLastRow = index === array.length - 1;

            return (
              <tr
                key={country.code}
                className={`${tableStyles.bodyRow} ${
                  isLastRow ? 'border-b-0' : ''
                }`}
              >
                {/* Rank Column */}
                <td className={tableStyles.rankCell}>
                  <span className={tableStyles.rankText}>{country.rank}</span>
                </td>

                {/* Country Column */}
                <td className={tableStyles.countryCell}>
                  <div className={tableStyles.countryContent}>
                    {(() => {
                      if (sharedFlag) return null;

                      const { logo, isExisting } = enableHover
                        ? getHostingCountryLogo(
                            country,
                            shouldShowHeartFlagIcon,
                            shouldUse2026WhiteHeartFlags,
                          )
                        : getHostingCountryLogoForImageGeneration(
                            country,
                            shouldShowHeartFlagIcon,
                            shouldUse2026WhiteHeartFlags,
                          );

                      return (
                        <img
                          loading="lazy"
                          src={logo}
                          alt={country.name}
                          className={`${
                            isExisting
                              ? 'w-8 h-8'
                              : 'w-8 h-6 object-cover rounded-sm'
                          }`}
                          width={32}
                          height={32}
                          onError={(e) => {
                            e.currentTarget.src = getFlagPath('ww');
                          }}
                        />
                      );
                    })()}
                    <span className={tableStyles.countryName}>
                      {country.name}
                    </span>
                  </div>
                </td>

                {/* Total Points Column */}
                <td className={tableStyles.pointsCell}>
                  <span className={tableStyles.pointsText}>
                    {toFixedIfDecimalFloat(getPoints(country, 'combined'))}
                  </span>
                </td>

                {/* Jury and Televote Columns - only show if shouldShowJuryAndTelevote */}
                {shouldShowJuryAndTelevote && (
                  <>
                    {/* Jury Points */}
                    <td className={tableStyles.pointsCell}>
                      <span className={tableStyles.pointsText}>
                        {toFixedIfDecimalFloat(getPoints(country, 'jury'))}
                      </span>
                    </td>

                    {/* Tele Points */}
                    <td className={tableStyles.pointsCell}>
                      <span className={tableStyles.pointsText}>
                        {toFixedIfDecimalFloat(getPoints(country, 'televote'))}
                      </span>
                    </td>

                    {/* Jury Placement */}
                    <td className={tableStyles.pointsCell}>
                      <span className={tableStyles.pointsText}>
                        {juryPlacements.get(country.code)}
                      </span>
                    </td>

                    {/* Tele Placement */}
                    <td className={tableStyles.lastCell}>
                      <span className={tableStyles.pointsText}>
                        {televotePlacements.get(country.code)}
                      </span>
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default SummaryStats;
