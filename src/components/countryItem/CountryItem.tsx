'use client';
import React, { useMemo, useRef, useState } from 'react';

import { useShallow } from 'zustand/shallow';

import { getFlagPath, handleFlagError } from '../../helpers/getFlagPath';
import useAnimatePoints, {
  lastPointsAnimationFor,
} from '../../hooks/useAnimatePoints';
import { Country } from '../../models';
import { useScoreboardStore } from '../../state/scoreboardStore';

import CountryItemBase from './CountryItemBase';
import CountryPlaceNumber from './CountryPlaceNumber';
import DouzePointsAnimation from './DouzePointsAnimation';
import FlagWithLastPoints from './FlagWithLastPoints';
import { useCountryItemColors } from './hooks/useCountryItemColors';
import useDouzePointsAnimation from './hooks/useDouzePointsAnimation';
import useFlagClassName from './hooks/useFlagClassName';
import { useItemState } from './hooks/useItemState';
import { useQualificationStatus } from './hooks/useQualificationStatus';
import useVotingFinished from './hooks/useVotingFinished';
import PointsSection from './PointsSection';

import { useBoardLayoutOverride } from '@/components/board/BoardLayoutContext';
import {
  getSpecialBackgroundStyle,
  isSeeThroughBackground,
  SEE_THROUGH_ROW_CLASS,
} from '@/components/countryItem/utils/gradientUtils';
import {
  buildActiveTelevoteDropShadowFilter,
  resolveTelevoteOutlineColor,
  ROUNDED_GLOW_CLASS,
  ROUNDED_GLOW_TRANSITION,
  ROUNDED_SUBTLE_GLOW,
  ROUNDED_SUBTLE_GLOW_HOVER,
  roundedGlowStyle,
  splitRoundedCountryItemSurfaceClasses,
} from '@/components/countryItem/utils/roundedCountryItemGlow';
import { ANIMATION_DURATION } from '@/data/data';
import DouzeRowOverlay from '@/douze/DouzeRowOverlay';
import { getDouzeSpec } from '@/douze/registry';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { useEntryColors } from '@/hooks/useEntryColors';
import { useIsLowPerfDevice } from '@/hooks/useIsLowPerfDevice';
import { useResultsStore } from '@/resultsSoFar/store';
import EntryLine, { sharedFlagStart } from '@/sharedFlag/EntryLine';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { ScoreboardMobileLayout, useGeneralStore } from '@/state/generalStore';
import { useBallotChannel } from '@/state/scoreboard/ballotRound';
import { useTelevoteAnimationStore } from '@/televoteAnimation/store';
import { resolveLastPointsPosition } from '@/theme/themeSpecifics';
import { ItemState } from '@/theme/types';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

type Props = {
  country: Country;
  index: number;
  votingCountryCode?: string;
  onClick: (countryCode: string) => void;
  showPlaceAnimation: boolean;
  hasCountryFinishedVoting: boolean;
  /** Registers the item root node so the board can drive teleport styles without re-rendering. */
  rootRef?: React.Ref<HTMLDivElement>;
  themeLayoutKey?: string;
  /**
   * The row's 12 moves it to a new place: the board is yet to move it
   * (a douze spec's `when` layers, read as the 12 lands).
   */
  douzeMoves?: boolean;
  /**
   * A row outside the board, in the jury's colours. `points`:
   * the list of lower points (docs/lower-points-list.md), with what the entry
   * gets and no place number. `results`: the results so far
   * (docs/results-so-far.md), always with the place, and no room kept for
   * last points. `contender`: the same in the televote's colours
   * (docs/contenders.md). `popup`: the popups during the vote (docs/vote-popups.md),
   * the flag and the name alone. `qualifier`: the qualifiers screen
   * (docs/qualifiers-screen.md), the same, but in the finished board's
   * colours unless the theme's rows are rounded.
   */
  listRow?: 'points' | 'results' | 'contender' | 'popup' | 'qualifier';
};

const CountryItem = ({
  country,
  index,
  votingCountryCode,
  onClick,
  showPlaceAnimation,
  hasCountryFinishedVoting,
  rootRef,
  themeLayoutKey = '',
  douzeMoves = false,
  listRow,
  ...props
}: Props) => {
  const alwaysShowRankings = useGeneralStore(
    (state) => state.settings.alwaysShowRankings,
  );
  const enableMinimalisticFlags = useGeneralStore(
    (s) => s.settings.enableMinimalisticFlags,
  );

  const revealTelevoteLowestToHighest = useGeneralStore(
    (state) => state.settings.revealTelevoteLowestToHighest,
  );
  const scoreboardMobileLayout = useGeneralStore(
    (s) => s.presentationSettings.scoreboardMobileLayout,
  );
  const layoutOverride = useBoardLayoutOverride();
  const isTwoColumnLayout = layoutOverride
    ? layoutOverride.columns === 2
    : scoreboardMobileLayout === ScoreboardMobileLayout.TWO_COLUMN;

  const isResultsRow = listRow === 'results' || listRow === 'contender';
  const shouldShowPlaceNumber =
    isResultsRow || (!listRow && (alwaysShowRankings || showPlaceAnimation));
  // A host short of width shows a code ("NOR") in place of the name.
  const shortCode = layoutOverride?.shortCodes?.[country.code];
  // A custom entry's chosen colours stand in for its flag's in the douze.
  const ownColors = useEntryColors(country.code);
  // Every entry has the same flag: the row shows its song instead
  // (docs/shared-flag.md).
  const sharedFlag = useSharedFlag();
  const entryColors = ownColors ?? sharedFlag?.colors;

  // After the last jury the board keeps the jury's look until the televote
  // starts (docs/results-so-far.md).
  const isStop = useResultsStore((state) => state.phase === 'stop');

  const { roundedCountryContainer } = useThemeSpecifics();
  const isFinishedRow = listRow === 'qualifier' && !roundedCountryContainer;

  // The televote country by country looks like the jury vote, but for the
  // colour of its points (docs/televote-by-country.md).
  const ballotChannel = useBallotChannel();

  // One shallow-compared primitive selector so memoized items only re-render
  // when the phase actually flips, not on every store write.
  const { isJuryVoting, isVotingOver, isTelevotePoints } = useScoreboardStore(
    useShallow((state) => {
      // The last jury's list fades out after its points ended the round, and
      // the results after all juries show once it's over.
      if (listRow) {
        return {
          isJuryVoting: !isFinishedRow && listRow !== 'contender',
          isVotingOver: false,
          isTelevotePoints: ballotChannel === 'televote',
        };
      }

      const currentStage = state.getCurrentStage();

      return {
        isJuryVoting: ballotChannel !== null || isStop,
        isVotingOver: !!currentStage?.isOver,
        // Not before its first points: the last jury's may still be there.
        isTelevotePoints: !!currentStage?.televoteByCountry,
      };
    }),
  );

  // Televote points play the 12's animation too (docs/televote-animation.md).
  // Not on rows outside the board, which show the same country.
  const televoteAward = useTelevoteAnimationStore((state) =>
    listRow ? undefined : state.awards[country.code],
  );
  const isAnimated = televoteAward
    ? televoteAward.isUp
    : !!country.showDouzePointsAnimation;

  // The animation can draw on the points box: it stays until the end.
  const isVotingFinished = useVotingFinished(
    !!country.isVotingFinished,
    !!isVotingOver,
    Math.max(ANIMATION_DURATION, televoteAward?.playMs ?? 0),
  );

  const {
    shouldRender: showDouzePointsAnimationHook,
    points: douzePoints,
    runId: douzeRunId,
    isTelevote,
  } = useDouzePointsAnimation(
    isAnimated,
    country.code,
    televoteAward?.points ?? country.lastReceivedPoints,
    false,
    country.points,
    undefined,
    !!televoteAward,
  );

  const douzePointsContainerRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const douzePointsParallelogramBlueRef = useRef<HTMLDivElement>(null);
  const douzePointsParallelogramYellowRef = useRef<HTMLDivElement>(null);

  const douzePointsRefs = showDouzePointsAnimationHook
    ? {
        containerRef: douzePointsContainerRef,
        parallelogramBlueRef: douzePointsParallelogramBlueRef,
        parallelogramYellowRef: douzePointsParallelogramYellowRef,
      }
    : null;

  const { shouldShowAsNonQualified, shouldShowNQLabel, nqLabel } =
    useQualificationStatus(country, !!isVotingOver);
  const { isDisabled, buttonClassName, isActive, votingColors } = useItemState({
    country,
    votingCountryCode,
    isJuryVoting,
    showPlaceAnimation: shouldShowPlaceNumber,
    shouldShowAsNonQualified,
    hasCountryFinishedVoting,
    isCountryVotingFinished: !!country.isVotingFinished,
    isVotingOver,
  });

  const {
    pointsBgClass,
    pointsTextClass,
    lastPointsBgClass,
    lastPointsTextClass,
  } = useCountryItemColors({
    isJuryVoting,
    hasReceivedPoints: country.lastReceivedPoints !== null,
    isCountryVotingFinished: !!country.isVotingFinished,
    isActive,
    isUnqualified: shouldShowAsNonQualified,
    isTelevotePoints,
    votingColors,
  });

  const overrides = useGeneralStore((s) => s.customTheme?.overrides || null);
  const themeYear = useGeneralStore(
    (s) => s.customTheme?.baseThemeYear ?? s.themeYear,
  );
  const {
    uppercaseEntryName,
    flagShape: themeFlagShape,
    pointsContainerShape,
    douzePointsAnimationMode,
    douzeOptions,
    lastPointsPosition: themeLastPointsPosition,
  } = useThemeSpecifics();
  const flagShape = sharedFlag ? 'none' : themeFlagShape;
  const hasDouzeSpec = !!getDouzeSpec(douzePointsAnimationMode);
  const lastPointsPosition = resolveLastPointsPosition({
    lastPointsPosition: themeLastPointsPosition,
    flagShape,
    roundedCountryContainer,
  });
  const isLastPointsOverFlag = lastPointsPosition !== 'total';

  const { lastPointsContainerRef, lastPointsTextRef } = useAnimatePoints({
    shouldShowLastPoints:
      country.lastReceivedPoints !== null && !isVotingFinished,
    isDouzePoints: isAnimated,
    isTelevote,
    douzePointsRefs,
    lastPointsAnimation: lastPointsAnimationFor(
      // In the list the points stay over the flag (2017 flips back to it).
      listRow && lastPointsPosition === 'flagFlip'
        ? 'flag'
        : lastPointsPosition,
      roundedCountryContainer,
      pointsContainerShape,
    ),
    pointsLayoutKey: themeLayoutKey,
  });

  const buttonSpecialStyle = getSpecialBackgroundStyle(
    buttonClassName,
    overrides,
    themeYear,
  );

  const flagClassName = useFlagClassName(
    flagShape,
    false,
    roundedCountryContainer,
  );

  // Shared with the douze-points overlay, which lays its name over this one.
  const nameSizeClassName = `${
    isTwoColumnLayout ? 'text-[0.8rem]' : 'text-[0.9rem]'
  } xl:text-lg lg:text-[1.05rem] md:text-base xs:text-sm`;
  const nameRoomClassName = `${
    sharedFlag
      ? sharedFlagStart(roundedCountryContainer)
      : isTwoColumnLayout
      ? 'xs:ml-2 ml-1.5'
      : 'ml-2'
  } ${
    roundedCountryContainer
      ? 'mr-2 md:mr-2 lg:mr-2'
      : 'lg:mr-[2.57rem] md:mr-9 mr-8'
  }`;
  const nameClassName = `${
    uppercaseEntryName ? 'uppercase' : ''
  } text-left font-bold truncate flex-1 ${nameSizeClassName} ${nameRoomClassName}`;

  /** Paints only the flag/name strip; outer row stays transparent under the last-points gutter. */
  const roundedNameStripSurfaceClasses = roundedCountryContainer
    ? splitRoundedCountryItemSurfaceClasses(buttonClassName).nameStripSurface
    : '';

  const televoteOutlineColor = useMemo(
    () => resolveTelevoteOutlineColor(themeYear, overrides),
    [themeYear, overrides],
  );

  const [isRoundedGlowHovered, setIsRoundedGlowHovered] = useState(false);

  const isRoundedGlowHoverable =
    roundedCountryContainer &&
    !isDisabled &&
    (isJuryVoting ||
      (!isJuryVoting && !isActive && revealTelevoteLowestToHighest));

  const isLowPerfDevice = useIsLowPerfDevice();

  const roundedContainerStyle = useMemo((): React.CSSProperties | undefined => {
    if (!roundedCountryContainer) return undefined;

    const glowHovered = isRoundedGlowHovered && isRoundedGlowHoverable;

    // The active televote halo never transitions: animating a blurred,
    // multi-layer drop-shadow across rows on every vote is what lags the 2026
    // board on weak GPUs. It snaps in; the state background still fades
    // (transition-colors on the container). The active row also carries
    // `televoteActiveBg`, so dropping the halo on phones still reads as active.
    if (isActive) {
      return roundedGlowStyle(
        buildActiveTelevoteDropShadowFilter(televoteOutlineColor, glowHovered),
      );
    }

    // The subtle glow only transitions for glow-hoverable rows (jury voting /
    // reveal mode) — one row at a time, on real hover, so its single-layer fade
    // is cheap. Disabled on low-perf devices, where even that is skipped.
    return roundedGlowStyle(
      glowHovered ? ROUNDED_SUBTLE_GLOW_HOVER : ROUNDED_SUBTLE_GLOW,
      isRoundedGlowHoverable && !isLowPerfDevice
        ? ROUNDED_GLOW_TRANSITION
        : undefined,
    );
  }, [
    roundedCountryContainer,
    isActive,
    televoteOutlineColor,
    isRoundedGlowHovered,
    isRoundedGlowHoverable,
    isLowPerfDevice,
  ]);

  return (
    <CountryItemBase
      country={country}
      index={index}
      rootRef={rootRef}
      data-douze-playing={showDouzePointsAnimationHook ? '' : undefined}
      // Its outline lies over the rows it touches (`.rows-together`).
      data-outlined={isActive ? '' : undefined}
      className={isVotingOver ? '' : 'md:~md/xl:~w-[14rem]/[26rem]'}
      containerClassName={`${buttonClassName} flex-1 min-w-0 overflow-hidden ${
        roundedCountryContainer
          ? `!rounded-full !bg-transparent ${ROUNDED_GLOW_CLASS} ${
              isSeeThroughBackground(buttonSpecialStyle)
                ? SEE_THROUGH_ROW_CLASS
                : ''
            }`
          : ''
      }`}
      style={
        roundedCountryContainer ? roundedContainerStyle : buttonSpecialStyle
      }
      useInlineContentLayout={roundedCountryContainer}
      contentStyle={roundedCountryContainer ? buttonSpecialStyle : undefined}
      contentClassName={
        roundedCountryContainer
          ? `rounded-r-full z-[21] shadow-[6px_0_10px_2px_rgba(0,0,0,0.15)] ${roundedNameStripSurfaceClasses} !opacity-100`
          : undefined
      }
      disabled={isDisabled}
      onClick={onClick}
      onMouseEnter={
        isRoundedGlowHoverable ? () => setIsRoundedGlowHovered(true) : undefined
      }
      onMouseLeave={
        isRoundedGlowHoverable
          ? () => setIsRoundedGlowHovered(false)
          : undefined
      }
      as="button"
      showPlaceNumber={shouldShowPlaceNumber}
      renderPlaceNumber={(country, index) => {
        // Determine the current state for rank colors
        let currentState: ItemState = 'televoteUnfinished';

        if (shouldShowAsNonQualified) {
          currentState = 'unqualified';
        } else if (isJuryVoting) {
          currentState = 'jury';
        } else if (isActive) {
          currentState = 'televoteActive';
        } else if ('isVotingFinished' in country && country.isVotingFinished) {
          currentState = 'televoteFinished';
        } else {
          currentState = 'televoteUnfinished';
        }

        return (
          <CountryPlaceNumber
            shouldShowAsNonQualified={shouldShowAsNonQualified}
            index={index}
            showPlaceAnimation={shouldShowPlaceNumber}
            points={'points' in country ? country.points : 0}
            isJuryVoting={isJuryVoting}
            state={currentState}
            roundedCountryContainer={roundedCountryContainer}
          />
        );
      }}
      renderDouzePointsAnimation={() =>
        showDouzePointsAnimationHook ? (
          <DouzePointsAnimation
            key={douzeRunId}
            refs={{
              containerRef: douzePointsContainerRef,
              parallelogramBlueRef: douzePointsParallelogramBlueRef,
              parallelogramYellowRef: douzePointsParallelogramYellowRef,
            }}
            pointsAmount={douzePoints ?? 0}
            isTelevote={isTelevote}
            overrides={overrides}
            countryName={shortCode ?? country.name}
            flagClassName={flagShape !== 'none' ? flagClassName : undefined}
            nameClassName={nameClassName}
            sourceNameRef={nameRef}
            entryColors={entryColors}
          />
        ) : null
      }
      renderOverlay={
        hasDouzeSpec && showDouzePointsAnimationHook
          ? () => (
              <DouzeRowOverlay
                key={douzeRunId}
                mode={douzePointsAnimationMode}
                options={douzeOptions}
                pointsAmount={douzePoints ?? 0}
                isTelevote={isTelevote}
                entryColors={entryColors}
                rowMoves={televoteAward?.moves ?? douzeMoves}
              />
            )
          : undefined
      }
      renderFlag={
        flagShape !== 'none'
          ? () => {
              const flag = (
                <img
                  data-douze-anchor="flag"
                  src={getFlagPath(country, flagShape, enableMinimalisticFlags)}
                  onError={(e) =>
                    handleFlagError(e.currentTarget, country, flagShape)
                  }
                  alt={`${country.name} flag`}
                  width={48}
                  height={36}
                  loading="lazy"
                  className={`object-cover bg-countryItem-juryBg ${flagClassName}`}
                />
              );

              return isLastPointsOverFlag ? (
                <FlagWithLastPoints
                  flag={flag}
                  flagClassName={flagClassName}
                  label={
                    country.lastReceivedPoints !== null
                      ? toFixedIfDecimalFloat(country.lastReceivedPoints)
                      : ''
                  }
                  lastPointsBgClass={lastPointsBgClass}
                  lastPointsTextClass={lastPointsTextClass}
                  containerRef={lastPointsContainerRef}
                  textRef={lastPointsTextRef}
                  isTwoColumnLayout={isTwoColumnLayout}
                />
              ) : (
                flag
              );
            }
          : undefined
      }
      renderName={() => {
        const name = (
          <h4
            ref={nameRef}
            className={
              sharedFlag
                ? `${uppercaseEntryName ? 'uppercase' : ''} font-bold truncate`
                : nameClassName
            }
            data-entry-name=""
            // The line holds the name and the song: a copy takes both.
            data-douze-anchor={sharedFlag ? undefined : 'name'}
          >
            {shortCode ? (
              <>
                <span aria-hidden="true">{shortCode}</span>
                <span className="sr-only">{country.name}</span>
              </>
            ) : (
              country.name
            )}
          </h4>
        );

        return sharedFlag ? (
          <EntryLine
            song={sharedFlag.songOf(country.code)?.song}
            className={`${nameSizeClassName} ${nameRoomClassName} ${
              roundedCountryContainer ? '' : 'keeps-last-points'
            }`}
          >
            {name}
          </EntryLine>
        ) : (
          name
        );
      }}
      renderPoints={(country) =>
        listRow === 'popup' || listRow === 'qualifier' ? null : (
          <PointsSection
            country={country}
            pointsBgClass={pointsBgClass}
            pointsTextClass={pointsTextClass}
            shouldShowNQLabel={shouldShowNQLabel}
            nqLabel={nqLabel}
            showLastPoints={!isLastPointsOverFlag && !isResultsRow}
            isFinished={
              !!('isVotingFinished' in country && country.isVotingFinished)
            }
            lastPointsBgClass={lastPointsBgClass}
            lastPointsTextClass={lastPointsTextClass}
            lastPointsRef={lastPointsTextRef}
            isTwoColumnLayout={isTwoColumnLayout}
            lastPointsContainerRef={lastPointsContainerRef}
            pointsContainerShape={pointsContainerShape}
            roundedCountryLayout={roundedCountryContainer}
            lastReceivedPointsActive={
              'lastReceivedPoints' in country &&
              country.lastReceivedPoints !== null &&
              !isVotingFinished
            }
            pointsLayoutKey={themeLayoutKey}
          />
        )
      }
      {...props}
    />
  );
};

export default React.memo(CountryItem);
