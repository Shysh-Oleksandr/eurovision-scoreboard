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

interface SplitStatsProps {
  rankedCountries: (Country & { rank: number })[];
  /** The stage's result order (the board's); without it, the order below. */
  compareTotal?: (a: Country, b: Country) => number;
  selectedStage: EventStage | undefined;
  getPoints: (
    country: Country,
    type?: 'jury' | 'televote' | 'combined',
  ) => number;
  enableHover?: boolean;
  /** When true and COMBINED mode, show only rank/country/total (no jury/televote split) */
  aggregateTotalsOnly?: boolean;
}

const SplitStats: React.FC<SplitStatsProps> = ({
  rankedCountries,
  compareTotal,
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
    totalHeader:
      'p-2 min-w-[200px] w-[200px] h-auto text-center border-r border-solid border-primary-900',
    totalPointsHeader:
      'p-2 min-w-[100px] w-[100px] h-auto text-center border-r border-solid border-primary-900',
    juryHeader:
      'p-2 min-w-[200px] w-[200px] h-auto text-center border-r border-solid border-primary-900',
    televoteHeader: 'p-2 min-w-[200px] w-[200px] h-auto text-center',
    subHeader: 'p-2 min-w-[80px] w-[80px] h-auto',
    countrySubHeader:
      'p-2 min-w-[140px] w-[140px] h-auto text-center border-x border-solid border-primary-900',
    countryHeader:
      'p-2 min-w-[200px] w-[200px] h-auto text-center border-r border-solid border-primary-900',
    pointsSubHeader:
      'p-2 min-w-[60px] w-[60px] h-auto text-center border-r border-solid border-primary-900',
    jurySubHeader:
      'p-2 min-w-[140px] w-[140px] h-auto text-center border-r border-solid border-primary-900',
    televoteSubHeader:
      'p-2 min-w-[140px] w-[140px] h-auto text-center border-r border-solid border-primary-900',
    bodyRow: `border-b border-solid border-primary-900 ${
      enableHover ? 'hover:bg-primary-800/50' : ''
    }`,
    rankCell: 'p-2 text-center border-r border-solid border-primary-900',
    countryCell: 'p-2 border-r border-solid border-primary-900',
    pointsCell: 'p-2 text-center border-r border-solid border-primary-900',
    lastPointsCell: 'p-2 text-center',
    countryContent: 'flex items-center gap-3 pl-1 max-w-[180px]',
    countryName: 'font-medium truncate flex-1 leading-normal',
    pointsText: 'font-semibold text-lg',
    rankText: 'text-lg font-semibold',
  };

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

  // Sort countries by different criteria for each column
  const countriesByTotal = [...rankedCountries].sort((a, b) => {
    if (compareTotal) return compareTotal(a, b);

    const totalComparison = getPoints(b, 'combined') - getPoints(a, 'combined');

    if (totalComparison === 0) {
      // Eurovision-style: total ties broken by televote, then running order.
      const televoteComparison =
        getPoints(b, 'televote') - getPoints(a, 'televote');

      if (televoteComparison !== 0) {
        return televoteComparison;
      }

      return tieBreakByRunningOrder(a, b);
    }

    return totalComparison;
  });

  const countriesByJury = [...rankedCountries].sort((a, b) => {
    const juryComparison = getPoints(b, 'jury') - getPoints(a, 'jury');

    if (juryComparison === 0) {
      return tieBreakByRunningOrder(a, b);
    }

    return juryComparison;
  });

  const countriesByTelevote = [...rankedCountries].sort((a, b) => {
    const televoteComparison =
      getPoints(b, 'televote') - getPoints(a, 'televote');

    if (televoteComparison === 0) {
      return tieBreakByRunningOrder(a, b);
    }

    return televoteComparison;
  });

  return (
    <div
      className={`${enableHover ? 'overflow-auto' : ''} narrow-scrollbar`}
      style={cssVars}
    >
      <table className="text-left border-collapse w-full">
        <thead className="sticky top-0 z-10">
          {shouldShowJuryAndTelevote ? (
            <>
              <tr className={tableStyles.headerRow}>
                <th className={tableStyles.rankHeader}>{t('rank')}</th>
                <th className={tableStyles.totalHeader} colSpan={2}>
                  {t('total')}
                </th>
                <th className={tableStyles.juryHeader} colSpan={2}>
                  {t('jury')}
                </th>
                <th className={tableStyles.televoteHeader} colSpan={2}>
                  {t('televote')}
                </th>
              </tr>
              <tr className={tableStyles.headerRow}>
                <th className={tableStyles.subHeader}></th>
                <th className={tableStyles.countrySubHeader}>{t('country')}</th>
                <th className={tableStyles.pointsSubHeader}>{t('points')}</th>
                <th className={tableStyles.jurySubHeader}>{t('country')}</th>
                <th className={tableStyles.pointsSubHeader}>{t('points')}</th>
                <th className={tableStyles.televoteSubHeader}>
                  {t('country')}
                </th>
                <th className={tableStyles.pointsSubHeader + ' border-r-0'}>
                  {t('points')}
                </th>
              </tr>
            </>
          ) : (
            <tr className={tableStyles.headerRow}>
              <th className={tableStyles.rankHeader}>{t('rank')}</th>
              <th className={tableStyles.countryHeader}>{t('country')}</th>
              <th className={tableStyles.totalPointsHeader}>{t('points')}</th>
            </tr>
          )}
        </thead>
        <tbody>
          {rankedCountries.map((_, index, array) => {
            const isLastRow = index === array.length - 1;
            const totalCountry = countriesByTotal[index];
            const juryCountry = countriesByJury[index];
            const televoteCountry = countriesByTelevote[index];

            return (
              <tr
                key={totalCountry.code}
                className={`${tableStyles.bodyRow} ${
                  isLastRow ? 'border-b-0' : ''
                }`}
              >
                <td className={tableStyles.rankCell}>
                  <span className={tableStyles.rankText}>{index + 1}</span>
                </td>

                {/* Total Column */}
                <td className={tableStyles.countryCell}>
                  <div className={tableStyles.countryContent}>
                    {(() => {
                      if (sharedFlag) return null;

                      const { logo, isExisting } = enableHover
                        ? getHostingCountryLogo(
                            totalCountry,
                            shouldShowHeartFlagIcon,
                            shouldUse2026WhiteHeartFlags,
                          )
                        : getHostingCountryLogoForImageGeneration(
                            totalCountry,
                            shouldShowHeartFlagIcon,
                            shouldUse2026WhiteHeartFlags,
                          );

                      return (
                        <img
                          loading="lazy"
                          src={logo}
                          alt={totalCountry.name}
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
                      {totalCountry.name}
                    </span>
                  </div>
                </td>
                <td className={tableStyles.pointsCell}>
                  <span className={tableStyles.pointsText}>
                    {toFixedIfDecimalFloat(getPoints(totalCountry, 'combined'))}
                  </span>
                </td>

                {/* Jury Column - only show if shouldShowJuryAndTelevote */}
                {shouldShowJuryAndTelevote && (
                  <>
                    <td className={tableStyles.countryCell}>
                      <div className={tableStyles.countryContent}>
                        {(() => {
                          if (sharedFlag) return null;

                          const { logo, isExisting } = enableHover
                            ? getHostingCountryLogo(
                                juryCountry,
                                shouldShowHeartFlagIcon,
                                shouldUse2026WhiteHeartFlags,
                              )
                            : getHostingCountryLogoForImageGeneration(
                                juryCountry,
                                shouldShowHeartFlagIcon,
                                shouldUse2026WhiteHeartFlags,
                              );

                          return (
                            <img
                              loading="lazy"
                              src={logo}
                              alt={juryCountry.name}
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
                          {juryCountry.name}
                        </span>
                      </div>
                    </td>
                    <td className={tableStyles.pointsCell}>
                      <span className={tableStyles.pointsText}>
                        {toFixedIfDecimalFloat(getPoints(juryCountry, 'jury'))}
                      </span>
                    </td>
                  </>
                )}

                {/* Televoting Column - only show if shouldShowJuryAndTelevote */}
                {shouldShowJuryAndTelevote && (
                  <>
                    <td className={tableStyles.countryCell}>
                      <div className={tableStyles.countryContent}>
                        {(() => {
                          if (sharedFlag) return null;

                          const { logo, isExisting } = enableHover
                            ? getHostingCountryLogo(
                                televoteCountry,
                                shouldShowHeartFlagIcon,
                                shouldUse2026WhiteHeartFlags,
                              )
                            : getHostingCountryLogoForImageGeneration(
                                televoteCountry,
                                shouldShowHeartFlagIcon,
                                shouldUse2026WhiteHeartFlags,
                              );

                          return (
                            <img
                              loading="lazy"
                              src={logo}
                              alt={televoteCountry.name}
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
                          {televoteCountry.name}
                        </span>
                      </div>
                    </td>
                    <td className={tableStyles.lastPointsCell}>
                      <span className={tableStyles.pointsText}>
                        {toFixedIfDecimalFloat(
                          getPoints(televoteCountry, 'televote'),
                        )}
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

export default SplitStats;
