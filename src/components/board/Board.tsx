'use client';
import React, { useCallback, useMemo, type JSX } from 'react';
import { Flipped, Flipper } from 'react-flip-toolkit';

import { useShallow } from 'zustand/shallow';

import { Country } from '../../models';
import { useScoreboardStore } from '../../state/scoreboardStore';
import CountryItem from '../countryItem/CountryItem';

import { isBoardRelayout, useBoardLayoutOverride } from './BoardLayoutContext';
import { useBoardAnimations } from './hooks/useBoardAnimations';
import { useBoardMountCrumbs } from './hooks/useBoardMountCrumbs';
import { useCountryDisplay } from './hooks/useCountryDisplay';
import { useCountrySorter } from './hooks/useCountrySorter';
import { useVoting } from './hooks/useVoting';

import { getDouzeMoveDelayMs } from '@/douze/registry';
import { MIN_COUNTRIES_FOR_3_COLUMNS } from '@/hooks/useReorderCountries';
import { nativePlatform } from '@/native/platform';
import { ScoreboardMobileLayout, useGeneralStore } from '@/state/generalStore';
import {
  selectIsTelevotePlaying,
  useTelevoteAnimationStore,
} from '@/televoteAnimation/store';
import { rowShapeClass } from '@/theme/rowsTogether';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

const FLIP_SPRING = { damping: 5, stiffness: 25, overshootClamping: true };

const Board = (): JSX.Element => {
  const scoreboardMobileLayout = useGeneralStore(
    (state) => state.presentationSettings.scoreboardMobileLayout,
  );
  const alwaysShowRankings = useGeneralStore(
    (state) => state.settings.alwaysShowRankings,
  );
  // A host layout (the column simulation view) picks the column count itself.
  const layoutOverride = useBoardLayoutOverride();

  const showAllParticipants = useScoreboardStore(
    (state) => state.showAllParticipants,
  );
  const winnerCountry = useScoreboardStore((state) => state.winnerCountry);
  const isLastSimulationAnimationFinished = useScoreboardStore(
    (state) => state.isLastSimulationAnimationFinished,
  );
  const themeYear = useGeneralStore((state) => state.themeYear);
  const customThemeId = useGeneralStore(
    (state) => state.customTheme?._id ?? '',
  );
  const {
    boardAnimationMode: defaultBoardAnimationMode,
    roundedCountryContainer,
    rowsTogether,
    pointsContainerShape,
    douzePointsAnimationMode,
    douzeOptions,
  } = useThemeSpecifics();

  const countryItemLayoutKey = `${themeYear}:${customThemeId}:${roundedCountryContainer}:${pointsContainerShape}`;

  const { isVotingOver, currentStageId } = useScoreboardStore(
    useShallow((state) => {
      const currentStage = state.getCurrentStage();

      return {
        isVotingOver: currentStage?.isOver,
        currentStageId: currentStage?.id,
      };
    }),
  );

  const allCountriesToDisplay = useCountryDisplay();
  const sortedCountries = useCountrySorter(allCountriesToDisplay);
  const {
    votingCountry,
    wasTheFirstPointsAwarded,
    hasCountryFinishedVoting,
    onClick,
  } = useVoting();

  const isDouzePointsAwarded = useMemo(() => {
    return sortedCountries.some((country) => country.showDouzePointsAnimation);
  }, [sortedCountries]);

  const isTelevotePlaying = useTelevoteAnimationStore(selectIsTelevotePlaying);

  const boardItemAnimationMode = useMemo(() => {
    if (winnerCountry && isLastSimulationAnimationFinished) {
      return 'flip';
    }

    return defaultBoardAnimationMode;
  }, [
    winnerCountry,
    isLastSimulationAnimationFinished,
    defaultBoardAnimationMode,
  ]);

  const {
    delayedSortedCountries,
    finalCountries,
    pendingMoveCodes,
    showPlace,
    flipKey,
    containerRef,
    getItemRef,
    shouldUseFlipAnimationForCountry,
    entranceKey,
  } = useBoardAnimations(
    sortedCountries,
    wasTheFirstPointsAwarded,
    isDouzePointsAwarded,
    boardItemAnimationMode,
    layoutOverride?.appearReady,
    getDouzeMoveDelayMs(
      douzePointsAnimationMode,
      douzeOptions,
      boardItemAnimationMode,
    ),
    isTelevotePlaying,
  );

  const onFlipStart = useBoardMountCrumbs(
    currentStageId,
    sortedCountries.length,
    boardItemAnimationMode,
    douzePointsAnimationMode,
    containerRef,
  );

  const renderItem = useCallback(
    (country: Country) => {
      const itemIndex = delayedSortedCountries.findIndex(
        (c) => c.code === country.code,
      );

      return (
        <Flipped
          key={country.code}
          flipId={country.code}
          shouldFlip={() =>
            shouldUseFlipAnimationForCountry(country.code) &&
            // A host relayout (columns, row size, resize) is not a move.
            !isBoardRelayout(containerRef.current)
          }
        >
          {(props) => (
            <CountryItem
              country={country}
              votingCountryCode={votingCountry?.code}
              onClick={onClick}
              index={itemIndex}
              {...props}
              showPlaceAnimation={showPlace}
              hasCountryFinishedVoting={!!hasCountryFinishedVoting}
              rootRef={getItemRef(country.code)}
              themeLayoutKey={countryItemLayoutKey}
              // Only a row with a 12 needs it (the others keep `false`, so
              // a move doesn't re-render them).
              douzeMoves={
                !!country.showDouzePointsAnimation &&
                pendingMoveCodes.has(country.code)
              }
            />
          )}
        </Flipped>
      );
    },
    [
      votingCountry?.code,
      onClick,
      showPlace,
      delayedSortedCountries,
      hasCountryFinishedVoting,
      getItemRef,
      shouldUseFlipAnimationForCountry,
      countryItemLayoutKey,
      containerRef,
      pendingMoveCodes,
    ],
  );

  return (
    <div className="w-full h-full">
      <div
        ref={containerRef}
        data-cols={layoutOverride?.columns}
        data-places={alwaysShowRankings || showPlace ? '' : undefined}
        // Android's WebView redraws the board for every frame of a move
        // unless each row has its own layer (styles.css).
        data-row-layers={nativePlatform() === 'android' ? '' : undefined}
        className={`container-wrapping-flipper ${rowShapeClass({
          roundedCountryContainer,
          rowsTogether,
        })} will-change-all ${
          !layoutOverride &&
          scoreboardMobileLayout === ScoreboardMobileLayout.TWO_COLUMN
            ? 'two-column'
            : ''
        } ${
          !layoutOverride &&
          isVotingOver &&
          finalCountries.length >= MIN_COUNTRIES_FOR_3_COLUMNS
            ? 'is-over'
            : ''
        }`}
      >
        <Flipper
          key={entranceKey ?? `${currentStageId}-${showAllParticipants}`}
          flipKey={flipKey}
          spring={FLIP_SPRING}
          onStart={onFlipStart}
          className={roundedCountryContainer ? 'gap-y-[1px]' : ''}
        >
          {finalCountries.map(renderItem)}
        </Flipper>
      </div>
    </div>
  );
};

export default React.memo(Board);
