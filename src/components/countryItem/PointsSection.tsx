import { CountUp } from 'countup.js';
import gsap from 'gsap';
import React, { useEffect, useMemo, useRef } from 'react';

import { BaseCountry, Country } from '../../models';
import RoundedTriangle from '../RoundedTriangle';

import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { useOnLayoutKeyChange } from '@/hooks/useOnLayoutKeyChange';
import { useScoreboardTwoColumnCompactLayout } from '@/hooks/useScoreboardTwoColumnCompactLayout';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { PointsContainerShape } from '@/theme/types';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

export interface PointsSectionProps {
  country: Country | BaseCountry;
  pointsContainerShape?: PointsContainerShape;
  pointsBgClass: string;
  pointsContainerClassName?: string;
  pointsTextClass: string;
  shouldShowNQLabel: boolean;
  /** What the label says: NQ, or DQ / WD for a withdrawn entry. */
  nqLabel?: string;
  showLastPoints?: boolean;
  lastPointsBgClass?: string;
  lastPointsTextClass?: string;
  lastPointsRef?: React.RefObject<HTMLDivElement | null>;
  lastPointsContainerRef?: React.RefObject<HTMLDivElement | null>;
  triangleClassName?: string;
  isTwoColumnLayout?: boolean;
  usePointsCountUpAnimationOverride?: boolean;
  /** Rounded pill layout: current points then last points on the right; last slot always reserves width. */
  roundedCountryLayout?: boolean;
  /**
   * When `roundedCountryLayout` + `showLastPoints`: if false, the reserved last column is transparent
   * and the current points block gets a fully rounded right edge.
   */
  lastReceivedPointsActive?: boolean;
  isFinished?: boolean;
  /** Bumps on theme/layout change to clear stale GSAP transforms on the points row. */
  pointsLayoutKey?: string;
}

const PointsSection: React.FC<PointsSectionProps> = ({
  country,
  pointsContainerShape = 'triangle',
  pointsBgClass,
  pointsContainerClassName,
  pointsTextClass,
  shouldShowNQLabel,
  nqLabel = 'NQ',
  showLastPoints = false,
  lastPointsBgClass,
  lastPointsTextClass,
  lastPointsRef,
  lastPointsContainerRef,
  triangleClassName,
  isTwoColumnLayout = false,
  usePointsCountUpAnimationOverride,
  roundedCountryLayout = false,
  lastReceivedPointsActive,
  isFinished,
  pointsLayoutKey = '',
}) => {
  const winnerCountry = useScoreboardStore((state) => state.winnerCountry);
  const isLastSimulationAnimationFinished = useScoreboardStore(
    (state) => state.isLastSimulationAnimationFinished,
  );
  const { usePointsCountUpAnimation } = useThemeSpecifics();

  const withTriangle = pointsContainerShape === 'triangle';
  const isTransparent = pointsContainerShape === 'transparent';
  const pointsRef = useRef<HTMLHeadingElement | null>(null);
  const previousPointsRef = useRef<number | null>(null);
  const roundedPointsRowRef = useRef<HTMLDivElement | null>(null);
  const roundedPointsTrackRef = useRef<HTMLDivElement | null>(null);
  const currentPoints = useMemo(() => {
    return 'points' in country ? toFixedIfDecimalFloat(country.points) : 0;
  }, [country]);

  const isTwoColumnLayoutDisplayed =
    useScoreboardTwoColumnCompactLayout(isTwoColumnLayout);

  useEffect(() => {
    if (!pointsRef.current || shouldShowNQLabel) {
      previousPointsRef.current = currentPoints;

      return;
    }

    const startVal = previousPointsRef.current ?? currentPoints;
    const shouldUsePointsCountUpAnimation =
      usePointsCountUpAnimationOverride ?? usePointsCountUpAnimation;
    const shouldDisableAnimation =
      !shouldUsePointsCountUpAnimation ||
      (winnerCountry && isLastSimulationAnimationFinished);

    // No animation to run — write the value directly. Constructing CountUp
    // anyway is not free: its constructor prints startVal to the element, so
    // N no-op constructions land in the stage-start effect flush.
    if (startVal === currentPoints || shouldDisableAnimation) {
      if (pointsRef.current.textContent !== String(currentPoints)) {
        pointsRef.current.textContent = String(currentPoints);
      }
      previousPointsRef.current = currentPoints;

      return;
    }

    const decimalPlaces = (currentPoints.toString().split('.')[1] ?? '').length;
    const countUp = new CountUp(pointsRef.current, currentPoints, {
      startVal,
      // Must stay in sync with COUNT_UP_DURATION_MS in useBoardAnimations.
      duration: 0.6,
      useGrouping: false,
      decimalPlaces,
      formattingFn: (value) => String(toFixedIfDecimalFloat(value)),
      // Without a render plugin countup.js assigns innerHTML per tick;
      // textContent skips the HTML parse for the same visible result.
      plugin: {
        render: (el, formatted) => {
          el.textContent = formatted;
        },
      },
    });

    if (countUp.error) {
      pointsRef.current.textContent = String(currentPoints);
      previousPointsRef.current = currentPoints;

      return;
    }

    countUp.start(() => {
      previousPointsRef.current = currentPoints;
    });
  }, [
    currentPoints,
    winnerCountry,
    isLastSimulationAnimationFinished,
    usePointsCountUpAnimation,
    usePointsCountUpAnimationOverride,
    shouldShowNQLabel,
    roundedCountryLayout,
    pointsContainerShape,
  ]);

  useOnLayoutKeyChange(pointsLayoutKey, () => {
    const targets = [
      roundedPointsRowRef.current,
      roundedPointsTrackRef.current,
      lastPointsContainerRef?.current,
      lastPointsRef?.current,
    ].filter(Boolean) as HTMLElement[];

    if (targets.length > 0) {
      gsap.killTweensOf(targets);
      gsap.set(targets, { clearProps: 'all' });
    }

    // Re-sync the points text the layout change may have left mid-count-up.
    // (When the NQ label is up there is nothing to sync; the count-up effect
    // rewrites the number as soon as the label clears.)
    if (pointsRef.current && !shouldShowNQLabel) {
      pointsRef.current.textContent = String(currentPoints);
      previousPointsRef.current = currentPoints;
    }
  });

  const lastPointsLabel =
    'lastReceivedPoints' in country && country.lastReceivedPoints !== null
      ? toFixedIfDecimalFloat(country.lastReceivedPoints)
      : '';

  const resolvedLastReceivedActive =
    lastReceivedPointsActive !== undefined
      ? lastReceivedPointsActive
      : lastPointsLabel !== '' && showLastPoints;

  if (roundedCountryLayout) {
    const roundedLastPointsBlockClass = `flex h-full shrink-0 ${
      isTwoColumnLayoutDisplayed
        ? 'pl-[23px] pr-[15px] w-9 -ml-[0.95rem]'
        : 'pr-[16px] pl-[24px] md:pr-[18px] md:pl-[26px] w-9 lg:pr-[24px] lg:pl-[32px] lg:w-10 -ml-3.5 lg:-ml-4'
    }`;

    const roundedCurrentPointsBlockClass = `flex h-full shrink-0 ${
      isTwoColumnLayoutDisplayed
        ? 'pl-0.5 w-[2.8rem]'
        : 'pl-1 md:w-[3.2rem] w-[3.35rem] lg:pl-2 lg:w-[4.4rem]'
    }`;

    const roundedPointsTrackWidthClass = isTwoColumnLayoutDisplayed
      ? 'w-[calc(2.2rem+2.8rem-0.4rem)] shrink-0'
      : 'md:w-[calc(3.2rem+2.75rem-0.45rem)] w-[calc(3.35rem+2.5rem-0.45rem)] shrink-0 lg:w-[calc(4.2rem+4rem-0.45rem)]';

    const roundedPointsTextClass = isTwoColumnLayoutDisplayed
      ? 'text-xs'
      : 'text-sm md:text-base lg:text-lg';

    // `--strip-over`: how far the name strip lies over it, the negative margin
    // of each breakpoint (`.dp-see-through-row` in styles.css cuts it there).
    const roundedRowClass = `relative z-[15] -ml-2 flex h-full flex-shrink-0 flex-row items-stretch md:-ml-3 lg:-ml-4 -ml-3.5 [--strip-over:0.875rem] md:[--strip-over:0.75rem] lg:[--strip-over:1rem] ${
      pointsContainerClassName ?? ''
    }`;

    const currentBlock = (
      <div
        data-points-current=""
        data-douze-anchor="total"
        className={`${roundedCurrentPointsBlockClass} relative z-[23] rounded-full rounded-l-none overflow-hidden transition-all !duration-500 ${pointsBgClass} ${
          isTransparent ? '!bg-transparent' : ''
        }`}
        style={
          resolvedLastReceivedActive
            ? { boxShadow: '5px 0px 10px 0px rgb(162 193 239 / 55%)' }
            : undefined
        }
      >
        {/* Shadow layer extends left; overflow-hidden clips that protrusion, hiding the shadow's left edge */}
        <div
          className="pointer-events-none absolute inset-0 -left-[6px] rounded-full rounded-l-none z-[1]"
          aria-hidden="true"
          style={{ boxShadow: 'inset 0 -0.1px 1px 0.3px #dfe2ebc9' }}
        />
        <h6
          ref={pointsRef}
          className={`w-full pr-0.5 pl-2 ${roundedPointsTextClass} h-full items-center flex justify-center !z-[40] relative tabular-nums ${pointsTextClass} ${
            isFinished ? 'font-semibold' : ''
          }`}
        >
          {shouldShowNQLabel ? nqLabel : currentPoints}
        </h6>
      </div>
    );

    if (!showLastPoints) {
      return (
        <div
          ref={roundedPointsRowRef}
          data-points-row=""
          className={roundedRowClass}
        >
          {currentBlock}
        </div>
      );
    }

    const lastColumnBg = resolvedLastReceivedActive
      ? `${lastPointsBgClass} ${isTransparent ? '!bg-transparent' : ''}`
      : '!bg-transparent';

    return (
      <div
        ref={roundedPointsRowRef}
        data-points-row=""
        className={roundedRowClass}
      >
        <div
          ref={roundedPointsTrackRef}
          data-points-track=""
          className={`flex h-full flex-row items-stretch overflow-visible ${roundedPointsTrackWidthClass}`}
        >
          {currentBlock}

          {/* opacity-0 (plain, so GSAP inline styles win): hidden until the
              enter tween shows it — lets stage start skip N exit tweens whose
              only job was hiding these blocks. */}
          <div
            ref={lastPointsContainerRef}
            data-douze-anchor="lastPoints"
            className={`${roundedLastPointsBlockClass} relative z-[20] overflow-hidden rounded-r-full opacity-0 transition-colors !duration-500 justify-center ${lastColumnBg} ${
              resolvedLastReceivedActive ? '' : 'pointer-events-none'
            }`}
          >
            {/* Follows the curved right edge; on the left it extends past the
                box, which clips it (as the total's does): that edge lies under
                the total, and showed through a see-through one as a line. */}
            {resolvedLastReceivedActive && (
              <div
                className="pointer-events-none absolute inset-0 -left-[6px] rounded-r-full z-[1]"
                aria-hidden="true"
                style={{ boxShadow: 'inset 0 -0.1px 1px 0.3px #dfe2ebc9' }}
              />
            )}
            <h6
              ref={lastPointsRef}
              className={`${roundedPointsTextClass} h-full items-center flex justify-center !z-[40] relative tabular-nums ${lastPointsTextClass}`}
            >
              {lastPointsLabel}
            </h6>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Last points */}
      {showLastPoints && (
        <div
          ref={lastPointsContainerRef}
          data-douze-anchor="lastPoints"
          className={`absolute z-10 h-full opacity-0 transition-colors !duration-500 ${
            withTriangle
              ? `pr-[0.5rem] lg:right-[2.4rem] lg:w-[2.5rem] ${
                  isTwoColumnLayoutDisplayed
                    ? 'xs:w-8 w-6 xs:right-8 right-6'
                    : 'w-8 right-8'
                }`
              : `lg:right-[2.9rem] lg:w-[2.9rem] ${
                  isTwoColumnLayoutDisplayed
                    ? 'xs:w-9 w-7 xs:right-9 right-7'
                    : 'w-9 right-9'
                }`
          } ${lastPointsBgClass} ${isTransparent ? '!bg-transparent' : ''}`}
        >
          {withTriangle && (
            <RoundedTriangle
              className={`${lastPointsBgClass} ${triangleClassName} !z-[-1]`}
            />
          )}
          <h6
            ref={lastPointsRef}
            className={`xl:text-lg lg:text-base ${
              isTwoColumnLayoutDisplayed ? 'xs:text-sm text-xs' : 'text-sm'
            } font-semibold h-full items-center flex justify-center !z-[40] relative ${lastPointsTextClass}`}
          >
            {lastPointsLabel}
          </h6>
        </div>
      )}

      {/* Points */}
      <div
        data-douze-anchor="total"
        className={`${showLastPoints ? 'absolute right-0 top-0' : 'relative'} ${
          withTriangle
            ? `pr-1 lg:w-[2.4rem] ${
                isTwoColumnLayoutDisplayed ? 'xs:w-8 w-6' : 'w-8'
              }`
            : `lg:w-[2.9rem] ${
                isTwoColumnLayoutDisplayed ? 'xs:w-9 w-7' : 'w-9'
              }`
        } h-full z-20 transition-colors !duration-500 ${pointsBgClass} ${pointsContainerClassName} ${
          isTransparent ? '!bg-transparent' : ''
        }`}
      >
        {withTriangle && (
          <RoundedTriangle
            className={`${pointsBgClass} ${triangleClassName} !z-[1]`}
          />
        )}
        <h6
          ref={pointsRef}
          className={`xl:text-lg lg:text-base ${
            isTwoColumnLayoutDisplayed ? 'xs:text-sm text-xs' : 'text-sm'
          } font-semibold h-full items-center flex justify-center !z-[40] relative ${pointsTextClass}`}
        >
          {shouldShowNQLabel ? nqLabel : currentPoints}
        </h6>
      </div>
    </>
  );
};

export default PointsSection;
