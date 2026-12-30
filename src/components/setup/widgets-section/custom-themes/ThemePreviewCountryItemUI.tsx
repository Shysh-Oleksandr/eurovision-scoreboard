import React, { useMemo, useRef } from 'react';

import CountryItemBase from '@/components/countryItem/CountryItemBase';
import CountryPlaceNumber from '@/components/countryItem/CountryPlaceNumber';
import DouzePointsAnimation from '@/components/countryItem/DouzePointsAnimation';
import FlagWithLastPoints from '@/components/countryItem/FlagWithLastPoints';
import useDouzePointsAnimation from '@/components/countryItem/hooks/useDouzePointsAnimation';
import useFlagClassName from '@/components/countryItem/hooks/useFlagClassName';
import PointsSection from '@/components/countryItem/PointsSection';
import { buildBackgroundColorLookup } from '@/components/countryItem/utils/gradientUtils';
import {
  buildActiveTelevoteDropShadowFilter,
  resolveTelevoteOutlineColor,
  ROUNDED_GLOW_CLASS,
  ROUNDED_GLOW_TRANSITION,
  ROUNDED_SUBTLE_GLOW,
  roundedGlowStyle,
  splitRoundedCountryItemSurfaceClasses,
} from '@/components/countryItem/utils/roundedCountryItemGlow';
import { resolveVotingCountryColors } from '@/components/countryItem/utils/votingCountryColors';
import { ALL_COUNTRIES } from '@/data/countries/common-countries';
import DouzeRowOverlay from '@/douze/DouzeRowOverlay';
import type { DouzeOptions } from '@/douze/options';
import { getDouzeSpec } from '@/douze/registry';
import { getSpecialColorStyle } from '@/helpers/colorConversion';
import { getFlagPath, handleFlagError } from '@/helpers/getFlagPath';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import useAnimatePoints, {
  lastPointsAnimationFor,
} from '@/hooks/useAnimatePoints';
import { Country } from '@/models';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';
import { getThemeForYear } from '@/theme/themes';
import { resolveLastPointsPosition } from '@/theme/themeSpecifics';
import {
  DouzePointsAnimationMode,
  FlagShape,
  ItemState,
  LastPointsPosition,
  PointsContainerShape,
  ThemeColors,
} from '@/theme/types';

// Determine colors based on state
type DerivedColors = {
  buttonBg: string;
  buttonText: string;
  pointsBg: string;
  pointsText: string;
  lastPointsBg: string;
  lastPointsText: string;
  buttonBgStyle?: React.CSSProperties;
  pointsBgStyle?: React.CSSProperties;
};

type ThemePreviewCountryItemUIProps = {
  baseThemeYear: string;
  state: ItemState;
  overrides?: Record<string, string>;
  points: number;
  lastPoints: number | null;
  showDouzePointsAnimation: boolean;
  /** Its place, from 0. */
  index?: number;
  previewCountryCode?: string;
  uppercaseEntryName?: boolean;
  pointsContainerShape?: PointsContainerShape;
  lastPointsPosition?: LastPointsPosition;
  flagShape?: FlagShape;
  usePointsCountUpAnimation?: boolean;
  roundedCountryContainer?: boolean;
  douzePointsAnimationMode?: DouzePointsAnimationMode;
  douzeOptions?: DouzeOptions | null;
  /** The place number in the leader's colours. */
  isLeader?: boolean;
  /** A jury row as the country giving its points (its own colours). */
  isVotingCountry?: boolean;
  /** The 12 moves the row (`DouzeRowOverlay`). */
  rowMoves?: boolean;
};

const ThemePreviewCountryItemUI: React.FC<ThemePreviewCountryItemUIProps> = ({
  baseThemeYear,
  state,
  overrides = {},
  points,
  lastPoints,
  showDouzePointsAnimation,
  index: placeIndex = 0,
  previewCountryCode,
  uppercaseEntryName = true,
  pointsContainerShape = 'triangle',
  lastPointsPosition: themeLastPointsPosition = 'total',
  flagShape = 'big-rectangle',
  usePointsCountUpAnimation = true,
  roundedCountryContainer = false,
  douzePointsAnimationMode = 'heartsGrid',
  douzeOptions,
  isLeader = false,
  isVotingCountry = false,
  rowMoves = false,
}) => {
  const { user } = useAuthStore();
  const enableMinimalisticFlags = useGeneralStore(
    (s) => s.settings.enableMinimalisticFlags,
  );
  const previewCountry = useMemo(() => {
    // Fall back to the "Rest of the World" (WW) entry when there's no explicit
    // preview country and no signed-in user (e.g. a logged-out visitor remixing
    // a public theme). The previous fallback was a flag PATH, not a country
    // code, so `.find` returned undefined and the `!` crashed on `.code`.
    const target = (previewCountryCode || user?.country || 'WW').toLowerCase();

    return (
      ALL_COUNTRIES.find((country) => country.code.toLowerCase() === target) ??
      ALL_COUNTRIES.find((country) => country.code === 'WW') ??
      ALL_COUNTRIES[0]
    );
  }, [user, previewCountryCode]);

  // Refs for douze points animation
  const douzePointsContainerRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const douzePointsParallelogramBlueRef = useRef<HTMLDivElement>(null);
  const douzePointsParallelogramYellowRef = useRef<HTMLDivElement>(null);

  // Use lg+ styles only for consistent preview sizing
  const flagClassName = useFlagClassName(
    flagShape,
    true,
    roundedCountryContainer,
  );

  // Shared with the douze-points overlay, which lays its name over this one.
  const nameClassName = `${
    uppercaseEntryName ? 'uppercase' : ''
  } text-left ml-2 font-bold text-sm truncate flex-1 ${
    roundedCountryContainer ? 'mr-2' : ''
  }`;

  const { shouldRender: showDouzePointsAnimationHook, runId: douzeRunId } =
    useDouzePointsAnimation(
      showDouzePointsAnimation,
      previewCountry.code,
      lastPoints,
      true,
      points,
      douzeOptions ?? null,
    );

  const douzePointsRefs = showDouzePointsAnimationHook
    ? {
        containerRef: douzePointsContainerRef,
        parallelogramBlueRef: douzePointsParallelogramBlueRef,
        parallelogramYellowRef: douzePointsParallelogramYellowRef,
      }
    : null;

  const mockCountry: Country = useMemo(
    () => ({
      code: previewCountry.code,
      name: previewCountry.name,
      flag: getFlagPath(previewCountry, flagShape, enableMinimalisticFlags),
      points,
      juryPoints: 0,
      televotePoints: 0,
      lastReceivedPoints: lastPoints === null ? null : lastPoints,
      isVotingFinished: false,
      showDouzePointsAnimation,
      qualifiedFromStageIds: [],
    }),
    [
      previewCountry,
      flagShape,
      enableMinimalisticFlags,
      points,
      lastPoints,
      showDouzePointsAnimation,
    ],
  );

  const hasLastPoints = lastPoints !== null && lastPoints > 0;
  const lastPointsPosition = resolveLastPointsPosition({
    lastPointsPosition: themeLastPointsPosition,
    flagShape,
    roundedCountryContainer,
  });
  const isLastPointsOverFlag = lastPointsPosition !== 'total';

  const { lastPointsContainerRef, lastPointsTextRef } = useAnimatePoints({
    shouldShowLastPoints: hasLastPoints,
    isDouzePoints: showDouzePointsAnimation,
    douzePointsRefs,
    douzePointsAnimationModeOverride: douzePointsAnimationMode,
    douzeOptionsOverride: douzeOptions ?? null,
    isThemePreview: true,
    lastPointsAnimation: lastPointsAnimationFor(
      lastPointsPosition,
      roundedCountryContainer,
    ),
  });

  const {
    buttonBg,
    buttonText,
    pointsBg,
    pointsText,
    lastPointsBg,
    lastPointsText,
    buttonBgStyle,
  } = useMemo<DerivedColors>(() => {
    let buttonBg = '';
    let buttonText = '';
    let pointsBg = '';
    let pointsText = '';
    let lastPointsBg =
      'bg-countryItem-televoteLastPointsBg text-countryItem-televoteLastPointsBg';
    let lastPointsText = 'text-countryItem-televoteLastPointsText';

    let buttonBgStyle: React.CSSProperties | undefined;
    /** Kept when a gradient replaces the background class. */
    let dimClass = '';
    /** The row's background colour key, for gradients the class can't paint. */
    let bgKey: keyof ThemeColors['countryItem'] | undefined;

    if (state === 'unqualified') {
      buttonBg = 'bg-countryItem-unqualifiedBg opacity-70 !opacity-70';
      buttonText = 'text-countryItem-unqualifiedText';
      pointsBg =
        'bg-countryItem-unqualifiedPointsBg text-countryItem-unqualifiedPointsBg';
      pointsText = 'text-countryItem-unqualifiedPointsText';
      lastPointsBg =
        'bg-countryItem-unqualifiedLastPointsBg text-countryItem-unqualifiedLastPointsBg';
      lastPointsText = 'text-countryItem-unqualifiedLastPointsText';

      bgKey = 'unqualifiedBg';
    }

    if (state === 'jury' && isVotingCountry) {
      // As on the board (useItemState): dimmed without a background of its own.
      const voting = resolveVotingCountryColors(
        buildBackgroundColorLookup(overrides, baseThemeYear),
      );

      buttonBg = voting.rowBg;
      dimClass = voting.dim ? ' opacity-70 !opacity-70' : '';
      buttonText = voting.rowText;
      ({ pointsBg, pointsText } = voting);

      bgKey = voting.dim ? 'juryBg' : 'juryVotingBg';
    } else if (state === 'jury' && hasLastPoints) {
      // Holding this jury's points, as on the board (useItemState).
      buttonBg = 'bg-countryItem-juryReceivedBg';
      buttonText = 'text-countryItem-juryReceivedText';
      pointsBg =
        'bg-countryItem-juryReceivedPointsBg text-countryItem-juryReceivedPointsBg';
      pointsText = 'text-countryItem-juryReceivedPointsText';
      lastPointsBg =
        'bg-countryItem-juryLastPointsBg text-countryItem-juryLastPointsBg';
      lastPointsText = 'text-countryItem-juryLastPointsText';

      bgKey = 'juryReceivedBg';
    } else if (state === 'jury') {
      buttonBg = 'bg-countryItem-juryBg';
      buttonText = 'text-countryItem-juryCountryText';
      pointsBg = 'bg-countryItem-juryPointsBg text-countryItem-juryPointsBg';
      pointsText = 'text-countryItem-juryPointsText';
      lastPointsBg =
        'bg-countryItem-juryLastPointsBg text-countryItem-juryLastPointsBg';
      lastPointsText = 'text-countryItem-juryLastPointsText';

      bgKey = 'juryBg';
    }

    if (state === 'televoteUnfinished') {
      buttonBg = 'bg-countryItem-televoteUnfinishedBg';
      buttonText = 'text-countryItem-televoteUnfinishedText';
      pointsBg =
        'bg-countryItem-televoteUnfinishedPointsBg text-countryItem-televoteUnfinishedPointsBg';
      pointsText = 'text-countryItem-televoteUnfinishedPointsText';
      // keep generic televote last points
      lastPointsBg =
        'bg-countryItem-televoteLastPointsBg text-countryItem-televoteLastPointsBg';
      lastPointsText = 'text-countryItem-televoteLastPointsText';

      bgKey = 'televoteUnfinishedBg';
    }

    if (state === 'televoteActive') {
      buttonBg = roundedCountryContainer
        ? 'bg-countryItem-televoteActiveBg'
        : 'bg-countryItem-televoteActiveBg outline outline-2 outline-countryItem-televoteOutline';
      buttonText = 'text-countryItem-televoteActiveText';
      pointsBg =
        'bg-countryItem-televoteActivePointsBg text-countryItem-televoteActivePointsBg';
      pointsText = 'text-countryItem-televoteActivePointsText';
      lastPointsBg =
        'bg-countryItem-televoteActiveLastPointsBg text-countryItem-televoteActiveLastPointsBg';
      lastPointsText = 'text-countryItem-televoteActiveLastPointsText';

      bgKey = 'televoteActiveBg';
    }
    if (state === 'televoteFinished') {
      buttonBg = 'bg-countryItem-televoteFinishedBg';
      buttonText = 'text-countryItem-televoteFinishedText';
      pointsBg =
        'bg-countryItem-televoteFinishedPointsBg text-countryItem-televoteFinishedPointsBg';
      pointsText = 'text-countryItem-televoteFinishedPointsText';
      lastPointsBg =
        'bg-countryItem-televoteFinishedLastPointsBg text-countryItem-televoteFinishedLastPointsBg';
      lastPointsText = 'text-countryItem-televoteFinishedLastPointsText';

      bgKey = 'televoteFinishedBg';
    }

    // An override, else the base theme's own value (a built-in gradient, as
    // the board paints it through getSpecialBackgroundStyle).
    const bgValue = bgKey
      ? overrides[`countryItem.${bgKey}`] ??
        getThemeForYear(baseThemeYear).colors.countryItem[bgKey]
      : undefined;
    const { className: specialClassName, style: specialStyle } =
      getSpecialColorStyle(bgValue);

    if (specialStyle) {
      buttonBg = specialClassName;
      buttonBgStyle = specialStyle;
    }

    buttonBg += dimClass;

    if (state === 'jury' && !isVotingCountry) {
      buttonBg += ' brighten-on-hover';
    }

    return {
      buttonBg,
      buttonText,
      pointsBg,
      pointsText,
      lastPointsBg,
      lastPointsText,
      buttonBgStyle,
    };
  }, [
    state,
    hasLastPoints,
    overrides,
    baseThemeYear,
    roundedCountryContainer,
    isVotingCountry,
  ]);

  const televoteOutlineColor = useMemo(
    () => resolveTelevoteOutlineColor(baseThemeYear, overrides),
    [baseThemeYear, overrides],
  );

  const roundedContainerStyle = useMemo((): React.CSSProperties | undefined => {
    if (!roundedCountryContainer) return undefined;

    if (state === 'televoteActive') {
      return roundedGlowStyle(
        buildActiveTelevoteDropShadowFilter(televoteOutlineColor),
        ROUNDED_GLOW_TRANSITION,
      );
    }

    return roundedGlowStyle(ROUNDED_SUBTLE_GLOW, ROUNDED_GLOW_TRANSITION);
  }, [roundedCountryContainer, state, televoteOutlineColor]);

  const {
    containerOpacity: containerOpacityClass,
    nameStripSurface: roundedNameStripSurfaceClasses,
  } = useMemo(
    () =>
      roundedCountryContainer
        ? splitRoundedCountryItemSurfaceClasses(buttonBg)
        : { containerOpacity: '', nameStripSurface: '' },
    [roundedCountryContainer, buttonBg],
  );

  return (
    <CountryItemBase
      country={mockCountry}
      index={placeIndex}
      className="flex items-center"
      containerClassName={`relative flex justify-between shadow-md w-full overflow-hidden rounded-sm ${
        roundedCountryContainer
          ? `!rounded-full !bg-transparent ${ROUNDED_GLOW_CLASS}`
          : ''
      } h-10 ${
        roundedCountryContainer
          ? `${buttonText} ${containerOpacityClass}`
          : `${buttonBg} ${buttonText}`
      }`}
      style={roundedCountryContainer ? roundedContainerStyle : buttonBgStyle}
      useInlineContentLayout={roundedCountryContainer}
      contentStyle={roundedCountryContainer ? buttonBgStyle : undefined}
      contentClassName={
        roundedCountryContainer
          ? `rounded-r-full z-[21] shadow-[4px_0_10px_rgba(0,0,0,0.12)] dark:shadow-[4px_0_10px_rgba(0,0,0,0.35)] ${roundedNameStripSurfaceClasses} !opacity-100`
          : undefined
      }
      as="div"
      showPlaceNumber
      renderPlaceNumber={(_country, index) => (
        <CountryPlaceNumber
          shouldShowAsNonQualified={state === 'unqualified'}
          index={index}
          showPlaceAnimation
          points={0}
          isJuryVoting={false}
          size="lg"
          state={state}
          overrides={overrides}
          roundedCountryContainer={roundedCountryContainer}
          isLeader={isLeader}
        />
      )}
      renderDouzePointsAnimation={() =>
        showDouzePointsAnimationHook ? (
          <DouzePointsAnimation
            key={douzeRunId}
            refs={{
              containerRef: douzePointsContainerRef,
              parallelogramBlueRef: douzePointsParallelogramBlueRef,
              parallelogramYellowRef: douzePointsParallelogramYellowRef,
            }}
            overrides={overrides}
            countryName={mockCountry.name}
            flagClassName={flagShape !== 'none' ? flagClassName : undefined}
            nameClassName={nameClassName}
            sourceNameRef={nameRef}
            isThemePreview
            douzePointsAnimationModeOverride={douzePointsAnimationMode}
            douzeOptionsOverride={douzeOptions ?? null}
          />
        ) : null
      }
      renderOverlay={
        showDouzePointsAnimationHook && getDouzeSpec(douzePointsAnimationMode)
          ? () => (
              <DouzeRowOverlay
                key={douzeRunId}
                mode={douzePointsAnimationMode}
                options={douzeOptions}
                pointsAmount={lastPoints ?? 12}
                rowMoves={rowMoves}
                isThemePreview
              />
            )
          : undefined
      }
      renderFlag={
        flagShape === 'none'
          ? undefined
          : () => {
              const flag = (
                <img
                  data-douze-anchor="flag"
                  loading="lazy"
                  src={mockCountry.flag || '/flags/ww.svg'}
                  alt={`${mockCountry.name} flag`}
                  width={48}
                  height={36}
                  className={`${flagClassName} bg-countryItem-juryBg object-cover`}
                  onError={(e) =>
                    handleFlagError(e.currentTarget, mockCountry, flagShape)
                  }
                />
              );

              return isLastPointsOverFlag ? (
                <FlagWithLastPoints
                  flag={flag}
                  flagClassName={flagClassName}
                  label={
                    lastPoints !== null && lastPoints > 0
                      ? toFixedIfDecimalFloat(lastPoints)
                      : ''
                  }
                  lastPointsBgClass={lastPointsBg}
                  lastPointsTextClass={lastPointsText}
                  containerRef={lastPointsContainerRef}
                  textRef={lastPointsTextRef}
                />
              ) : (
                flag
              );
            }
      }
      renderName={() => (
        <h4 ref={nameRef} className={nameClassName} data-douze-anchor="name">
          {mockCountry.name}
        </h4>
      )}
      renderPoints={(country) => (
        <PointsSection
          country={country}
          pointsBgClass={pointsBg}
          pointsTextClass={pointsText}
          shouldShowNQLabel={state === 'unqualified'}
          showLastPoints={
            !isLastPointsOverFlag && (roundedCountryContainer || hasLastPoints)
          }
          lastPointsBgClass={lastPointsBg}
          lastPointsTextClass={lastPointsText}
          lastPointsRef={lastPointsTextRef}
          lastPointsContainerRef={lastPointsContainerRef}
          pointsContainerShape={pointsContainerShape}
          pointsContainerClassName={
            roundedCountryContainer ? undefined : 'ml-auto'
          }
          usePointsCountUpAnimationOverride={usePointsCountUpAnimation}
          roundedCountryLayout={roundedCountryContainer}
          lastReceivedPointsActive={hasLastPoints}
        />
      )}
    />
  );
};

export default ThemePreviewCountryItemUI;
