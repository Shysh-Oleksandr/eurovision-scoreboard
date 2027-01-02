import React, { useMemo } from 'react';

import CountryItemBase from '@/components/countryItem/CountryItemBase';
import CountryPlaceNumber from '@/components/countryItem/CountryPlaceNumber';
import { useCountryItemColors } from '@/components/countryItem/hooks/useCountryItemColors';
import { useQualificationStatus } from '@/components/countryItem/hooks/useQualificationStatus';
import PointsSection from '@/components/countryItem/PointsSection';
import {
  getSpecialBackgroundStyle,
  isSeeThroughBackground,
  SEE_THROUGH_ROW_CLASS,
} from '@/components/countryItem/utils/gradientUtils';
import { splitRoundedCountryItemSurfaceClasses } from '@/components/countryItem/utils/roundedCountryItemGlow';
import {
  SONG_FONT_PX,
  SONG_GAP,
  SONG_LINE_HEIGHT,
} from '@/graphics/model/scoreboardFit';
import {
  getFlagPathForImageGeneration,
  handleFlagError,
} from '@/helpers/getFlagPath';
import { Country } from '@/models';
import EntryLine from '@/sharedFlag/EntryLine';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { useScopedTheme } from '@/theme/ThemeScope';
import { ItemState } from '@/theme/types';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

type Props = {
  country: Country;
  index: number;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  showPoints?: boolean;
  /** Shown in the points box in place of the points ("QF1", "NQ"). */
  pointsLabel?: string;
  showRankings?: boolean;
  shortCountryNames?: boolean;
  isVotingOver?: boolean;
  withConsistentCountryStatus?: boolean;
  /** The last row of its column: where rows touch, no line under it. */
  isColumnEnd?: boolean;
  /**
   * A line under the row (the artist and song). Every row of a grid gets
   * one when any does (`withCaption`), so rows stay aligned across columns;
   * `caption` may be empty.
   */
  withCaption?: boolean;
  caption?: React.ReactNode;
};

const ShareCountryItem: React.FC<Props> = ({
  country,
  index,
  size = 'md',
  showPoints = true,
  pointsLabel,
  showRankings = true,
  shortCountryNames = false,
  isVotingOver = false,
  withConsistentCountryStatus = false,
  isColumnEnd = false,
  withCaption = false,
  caption,
}) => {
  const { shouldShowAsNonQualified, shouldShowNQLabel, nqLabel } =
    useQualificationStatus(country, isVotingOver);

  const viewedStageId = useScoreboardStore((state) => state.viewedStageId);
  const eventStages = useScoreboardStore((state) => state.eventStages);

  const getCurrentStage = useScoreboardStore((state) => state.getCurrentStage);

  const currentStage =
    eventStages.find((s) => s.id === viewedStageId) || getCurrentStage();
  // The televote country by country has the jury vote's rows.
  const isJuryVoting =
    !!currentStage?.isJuryVoting ||
    (!!currentStage?.televoteByCountry && !currentStage.isOver);

  const buttonColors = useMemo(() => {
    if (withConsistentCountryStatus) {
      return 'bg-countryItem-televoteUnfinishedBg text-countryItem-televoteUnfinishedText';
    }

    if (shouldShowAsNonQualified) {
      return 'bg-countryItem-unqualifiedBg text-countryItem-unqualifiedText opacity-70';
    }

    if (isJuryVoting) {
      return 'bg-countryItem-juryBg text-countryItem-juryCountryText';
    }

    if (country.isVotingFinished) {
      return 'bg-countryItem-televoteFinishedBg text-countryItem-televoteFinishedText';
    }

    return 'bg-countryItem-televoteUnfinishedBg text-countryItem-televoteUnfinishedText';
  }, [
    withConsistentCountryStatus,
    shouldShowAsNonQualified,
    isJuryVoting,
    country.isVotingFinished,
  ]);

  const scopedTheme = useScopedTheme();
  const overrides = scopedTheme.customTheme?.overrides || null;
  const themeYear =
    scopedTheme.customTheme?.baseThemeYear ?? scopedTheme.themeYear;
  const {
    uppercaseEntryName,
    pointsContainerShape,
    flagShape: themeFlagShape,
    roundedCountryContainer,
  } = useThemeSpecifics();
  const sharedFlag = useSharedFlag();
  const flagShape = sharedFlag ? 'none' : themeFlagShape;

  const enableMinimalisticFlags = useGeneralStore(
    (s) => s.settings.enableMinimalisticFlags,
  );

  // Size-based styles
  const sizeStyles = {
    sm: {
      button: 'mb-1 h-7',
      flag: 'w-8 h-7',
      name: 'text-sm mr-8',
      nameRounded: 'text-sm mr-2',
      points: '!w-8',
      pointsText: '!text-sm',
      margin: 'mb-1',
    },
    md: {
      button: 'mb-1 h-8',
      flag: 'w-10 h-8',
      name: 'text-sm mr-9',
      nameRounded: 'text-sm mr-2',
      points: '!w-9',
      pointsText: '!text-base',
      margin: 'mb-1',
    },
    lg: {
      button: 'mb-[6px] h-10',
      flag: roundedCountryContainer ? 'w-[42px] h-10' : 'w-[50px] h-10',
      name: 'text-lg mr-[2.57rem]',
      nameRounded: 'text-lg mr-2',
      points: '!w-[2.57rem]',
      pointsText: '!text-[16px]',
      margin: 'mb-[6px]',
    },
    xl: {
      button: 'mb-[6px] h-12',
      flag: roundedCountryContainer ? 'w-[48px] h-12' : 'w-[56px] h-12',
      name: 'text-xl mr-[3rem]',
      nameRounded: 'text-xl mr-2',
      points: '!w-[3rem]',
      pointsText: '!text-[18px]',
      margin: 'mb-[6px]',
    },
    '2xl': {
      button: 'mb-2 h-14',
      flag: roundedCountryContainer ? 'w-[58px] h-14' : 'w-[64px] h-14',
      name: 'text-2xl mr-[3.5rem]',
      nameRounded: 'text-2xl mr-2',
      points: '!w-[3.5rem]',
      pointsText: '!text-2xl',
      margin: 'mb-[6px]',
    },
  };

  const currentSize = sizeStyles[size];
  // With a caption, the row's bottom margin goes under the caption instead.
  const rowMargin = currentSize.button.match(/mb-\S+/)?.[0] ?? '';
  const buttonClassName = `relative flex justify-between shadow-md w-full overflow-hidden rounded-[1px] ${
    roundedCountryContainer ? 'rounded-full' : ''
  } ${
    withCaption
      ? currentSize.button.replace(rowMargin, '').trim()
      : currentSize.button
  } ${buttonColors}`;

  const buttonSpecialStyle = getSpecialBackgroundStyle(
    buttonClassName,
    overrides,
    themeYear,
  );

  // Helper function to convert Tailwind class to pixels
  const twToPx = (value: string): number => {
    if (value.includes('px')) {
      return parseInt(value.replace(/[[\]px]/g, ''), 10);
    }

    // Tailwind spacing scale: 1 = 3.5px (base font size is 14px)
    const num = parseInt(value, 10);

    return num * 3.5;
  };

  // Generate flag className and style based on shape and size
  const { flagClassName, flagStyle } = useMemo(() => {
    if (flagShape === 'none') {
      return { flagClassName: '', flagStyle: undefined };
    }

    // Extract base dimensions from currentSize.flag
    // currentSize.flag format: 'w-8 h-7' or 'w-[50px] h-10'
    const baseFlagClass = currentSize.flag;
    const widthMatch = baseFlagClass.match(/w-(\d+|\[\d+px\])/);
    const heightMatch = baseFlagClass.match(/h-(\d+|\[\d+px\])/);

    const baseWidth = widthMatch ? widthMatch[1] : '8';
    const baseHeight = heightMatch ? heightMatch[1] : '7';

    const baseWidthPx = twToPx(baseWidth);
    const baseHeightPx = twToPx(baseHeight);

    switch (flagShape) {
      case 'round':
      case 'round-border': {
        // For round, use 75% of the smaller dimension for both width and height
        const size = Math.round(Math.min(baseWidthPx, baseHeightPx) * 0.75);
        const borderClass =
          flagShape === 'round-border' ? 'border-[1.5px] border-solid' : '';

        return {
          flagClassName: `rounded-full ml-[4px] ${borderClass}`.trim(),
          flagStyle: { width: `${size}px`, height: `${size}px` },
        };
      }
      case 'small-rectangle': {
        let height = Math.round(baseWidthPx - 26);
        let marginLeft = 5;

        switch (size) {
          case 'sm':
            height = Math.round(baseWidthPx - 12);
            break;
          case 'md':
            height = Math.round(baseWidthPx - 16);
            break;
          case 'xl':
            marginLeft = 6;
            break;
          case '2xl':
            height = Math.round(baseWidthPx - 30);
            marginLeft = 8;
            break;
        }

        return {
          flagClassName: 'rounded-sm',
          flagStyle: {
            width: `${baseHeightPx}px`,
            height: `${height}px`,
            marginLeft: `${marginLeft}px`,
          },
        };
      }
      case 'square': {
        // Square: use height for both width and height
        const height = heightMatch ? heightMatch[1] : '8';

        return {
          flagClassName: `${baseFlagClass.replace(
            /w-\S+/g,
            '',
          )} w-${height} aspect-square`.trim(),
          flagStyle: undefined,
        };
      }
      default:
        // 'big-rectangle'
        return { flagClassName: baseFlagClass, flagStyle: undefined };
    }
  }, [flagShape, currentSize.flag, size]);

  const {
    pointsBgClass,
    pointsTextClass,
    lastPointsBgClass,
    lastPointsTextClass,
  } = useCountryItemColors({
    isJuryVoting,
    isCountryVotingFinished: !!country.isVotingFinished,
    isActive: false,
    isUnqualified: shouldShowAsNonQualified,
  });

  const showRoundedShareLayout = roundedCountryContainer && showPoints;

  const shareNameStripSurfaceClasses = showRoundedShareLayout
    ? splitRoundedCountryItemSurfaceClasses(buttonColors).nameStripSurface
    : '';

  return (
    <CountryItemBase
      country={country}
      index={index}
      className="flex relative"
      data-column-end={isColumnEnd ? '' : undefined}
      containerClassName={`${buttonClassName}${
        showRoundedShareLayout
          ? ` !bg-transparent flex-1 min-w-0 overflow-hidden ${
              isSeeThroughBackground(buttonSpecialStyle)
                ? `${SEE_THROUGH_ROW_CLASS} is-share`
                : ''
            }`
          : ''
      }`}
      style={showRoundedShareLayout ? undefined : buttonSpecialStyle}
      useInlineContentLayout={showRoundedShareLayout}
      contentStyle={showRoundedShareLayout ? buttonSpecialStyle : undefined}
      contentClassName={
        showRoundedShareLayout
          ? `rounded-r-full z-[21] shadow-[4px_0_10px_rgba(0,0,0,0.12)] dark:shadow-[4px_0_10px_rgba(0,0,0,0.35)] ${shareNameStripSurfaceClasses} !opacity-100`
          : undefined
      }
      as="div"
      renderBelow={
        withCaption
          ? () => (
              <p
                className={`${rowMargin} truncate px-1`}
                style={{
                  marginTop: SONG_GAP,
                  height: Math.ceil(SONG_FONT_PX[size] * SONG_LINE_HEIGHT),
                  fontSize: SONG_FONT_PX[size],
                  lineHeight: SONG_LINE_HEIGHT,
                  color: 'rgba(255, 255, 255, 0.85)',
                  textShadow: '0 0 8px rgba(0, 0, 0, 0.3)',
                }}
              >
                {caption}
              </p>
            )
          : undefined
      }
      showPlaceNumber={showRankings}
      renderPlaceNumber={(country, index) => {
        // Determine the current state for rank colors
        let currentState: ItemState = 'televoteUnfinished';

        if (shouldShowAsNonQualified) {
          currentState = 'unqualified';
        } else if (isJuryVoting) {
          currentState = 'jury';
        } else if ('isVotingFinished' in country && country.isVotingFinished) {
          currentState = 'televoteFinished';
        } else {
          currentState = 'televoteUnfinished';
        }

        return (
          <CountryPlaceNumber
            shouldShowAsNonQualified={shouldShowAsNonQualified}
            index={index}
            showPlaceAnimation
            points={'points' in country ? country.points : 0}
            isJuryVoting={false}
            size={size}
            state={currentState}
            roundedCountryContainer={roundedCountryContainer}
          />
        );
      }}
      renderFlag={
        flagShape === 'none'
          ? undefined
          : () => (
              <img
                loading="lazy"
                src={getFlagPathForImageGeneration(
                  country,
                  flagShape,
                  enableMinimalisticFlags,
                )}
                onError={(e) =>
                  handleFlagError(e.currentTarget, country, flagShape)
                }
                alt={`${country.name} flag`}
                width={48}
                height={36}
                className={`${flagClassName} bg-countryItem-juryBg object-cover`}
                style={flagStyle}
              />
            )
      }
      renderName={() => {
        const sizeClassName = showRoundedShareLayout
          ? currentSize.nameRounded
          : currentSize.name;
        const caseClassName = uppercaseEntryName ? 'uppercase' : '';
        const name = shortCountryNames
          ? country.name.slice(0, 3)
          : country.name;

        return sharedFlag ? (
          <EntryLine
            song={
              shortCountryNames
                ? undefined
                : sharedFlag.songOf(country.code)?.song
            }
            className={`${sizeClassName} ${
              roundedCountryContainer ? 'ml-4' : 'ml-3'
            } pr-2`}
          >
            <h4
              data-entry-name=""
              className={`${caseClassName} font-bold truncate`}
            >
              {name}
            </h4>
          </EntryLine>
        ) : (
          <h4
            className={`${sizeClassName} ${caseClassName} text-left ml-2 font-bold truncate flex-1 pr-2`}
          >
            {name}
          </h4>
        );
      }}
      renderPoints={(country) =>
        showPoints ? (
          <PointsSection
            country={country}
            pointsContainerClassName={
              showRoundedShareLayout
                ? undefined
                : `!absolute right-0 top-0 ${currentSize.points}`
            }
            pointsBgClass={pointsBgClass}
            pointsTextClass={`${
              pointsLabel && pointsLabel.length > 3
                ? '!text-xs'
                : currentSize.pointsText
            } ${pointsTextClass}`}
            shouldShowNQLabel={pointsLabel !== undefined || shouldShowNQLabel}
            nqLabel={pointsLabel ?? nqLabel}
            showLastPoints={false}
            isFinished={
              !!('isVotingFinished' in country && country.isVotingFinished)
            }
            lastPointsBgClass={lastPointsBgClass}
            lastPointsTextClass={lastPointsTextClass}
            pointsContainerShape={pointsContainerShape}
            roundedCountryLayout={showRoundedShareLayout}
          />
        ) : null
      }
    />
  );
};

export default ShareCountryItem;
