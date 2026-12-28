'use client';
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';

import { BoardBox, getScrollParent } from '../BoardStage';

import ScaleBar from './ScaleBar';
import { DESKTOP_LIMITS, PHONE_LIMITS, planScale } from './scaleFit';
import { useScaleReveal } from './ScaleRevealContext';
import { useScaleColours } from './useScaleColours';

import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

/** Share of the free height the bars take on desktop, as the board does. */
const HEIGHT_FILL = 0.96;
/** Below this the page scrolls rather than squashing the bars further. */
const MIN_HEIGHT = 300;
const COMPACT_MIN_HEIGHT = 200;

interface ScaleStageProps {
  isDesktop: boolean;
  /** A phone on its side: the desktop arrangement on a short screen. */
  compact: boolean;
  /** Desktop: the column sizes itself to the board's box. */
  onBoardBox: (box: BoardBox) => void;
  /** The chrome's scale on big screens; the bars grow with it. */
  chromeZoom: number;
  /** No column next to the bars (the minimal view): centred. */
  wide: boolean;
  /** Pixels kept clear underneath (the sheet's peek, the stripe). */
  bottomReserve: number;
}

/**
 * The scale countdown's board (Junior Eurovision 2024): every entry in
 * running order as an upright bar. Nothing is sorted or moves sideways; the
 * bars climb. Unlike the board it needs no zoom: the bars are fitted to the
 * free space (`planScale`), and all of them are always on screen.
 */
const ScaleStage = ({
  isDesktop,
  compact,
  onBoardBox,
  chromeZoom,
  wide,
  bottomReserve,
}: ScaleStageProps) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ width: number; height: number } | null>(
    null,
  );

  useLayoutEffect(() => {
    const host = hostRef.current;

    if (!host) return undefined;

    const scroller = getScrollParent(host);
    const measure = () => {
      const rect = host.getBoundingClientRect();
      const scrolled = scroller?.scrollTop ?? 0;
      const free =
        (window.innerHeight - (rect.top + scrolled) - bottomReserve) *
        (isDesktop && !compact ? HEIGHT_FILL : 1);
      const next = {
        width: Math.floor(rect.width),
        height: Math.floor(
          Math.max(compact ? COMPACT_MIN_HEIGHT : MIN_HEIGHT, free),
        ),
      };

      setBox((prev) =>
        prev && prev.width === next.width && prev.height === next.height
          ? prev
          : next,
      );
      onBoardBox({
        top: Math.round(
          rect.top - (scroller?.getBoundingClientRect().top ?? 0) + scrolled,
        ),
        height: next.height,
        viewportHeight: scroller?.clientHeight ?? window.innerHeight,
      });
    };

    measure();

    const observer = new ResizeObserver(measure);
    const root = host.closest('.dp-sim');

    observer.observe(host);
    // The header above can change height (the theme's font arriving).
    if (root) observer.observe(root);
    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [isDesktop, compact, bottomReserve, onBoardBox]);

  return (
    <div ref={hostRef} className="relative min-w-0 flex-1">
      {box && box.width > 0 && (
        <ScaleBoard
          width={box.width}
          height={box.height}
          isDesktop={isDesktop && !compact}
          chromeZoom={chromeZoom}
          centered={wide}
        />
      )}
    </div>
  );
};

const ScaleBoard = ({
  width,
  height,
  isDesktop,
  chromeZoom,
  centered,
}: {
  width: number;
  height: number;
  isDesktop: boolean;
  chromeZoom: number;
  centered: boolean;
}) => {
  const { columns, latest, giver, isByHand, isOver, scaleTop, pick } =
    useScaleReveal();
  const minimalisticFlags = useGeneralStore(
    (state) => state.settings.enableMinimalisticFlags,
  );
  const stageKey = useScoreboardStore(
    (state) => `${state.currentStageId}|${state.startCounter}`,
  );
  const { roundedCountryContainer, uppercaseEntryName } = useThemeSpecifics();
  const colours = useScaleColours();

  const count = columns.length;
  const hasFoot = !useSharedFlag();
  const fit = useMemo(() => {
    const limits = isDesktop ? DESKTOP_LIMITS : PHONE_LIMITS;

    return planScale(width, height, count, scaleTop, {
      ...limits,
      maxWidth: limits.maxWidth * chromeZoom,
      maxFont: limits.maxFont * chromeZoom,
      hasFoot,
    });
  }, [width, height, count, scaleTop, isDesktop, chromeZoom, hasFoot]);

  const isDouze = latest?.kind === 'voter';
  const awardKey = isDouze ? `voter-${latest.position}` : `${latest?.points}`;

  return (
    <div
      // A new stage (or a restart) brings in new bars, which rise in.
      key={stageKey}
      className="dp-scale"
      data-rounded={roundedCountryContainer ? '' : undefined}
      data-no-foot={hasFoot ? undefined : ''}
      // Two short lines beat one cut off, once a bar is wide enough for them.
      data-wrap={fit.barWidth >= fit.nameFont * 2.5 ? '' : undefined}
      style={
        {
          ...colours.boardStyle,
          height,
          gridTemplateColumns: `repeat(${fit.perRow}, ${fit.barWidth}px)`,
          gridTemplateRows: `repeat(${fit.rows}, minmax(0, 1fr))`,
          columnGap: fit.gap,
          rowGap: fit.rowGap,
          justifyContent: centered ? 'center' : 'start',
          '--bar-w': `${fit.barWidth}px`,
          '--row-h': `${fit.rowHeight}px`,
          '--name-size': `${fit.nameFont}px`,
          '--total-size': `${fit.totalFont}px`,
        } as React.CSSProperties
      }
    >
      {columns.map((column, index) => {
        const { code } = column.country;
        const isBlocked =
          !!giver &&
          (giver.voter.code === code || giver.alreadyGivenCodes.has(code));

        return (
          <ScaleBar
            key={code}
            column={column}
            index={index}
            isDouze={isDouze}
            hasEdge={
              isDouze ? colours.douzeNeedsEdge : colours.lastPointsNeedEdge
            }
            awardKey={awardKey}
            hidesAward={isOver}
            maxVoters={fit.maxVoters}
            voterSize={Math.round(fit.barWidth * 0.46)}
            uppercase={uppercaseEntryName}
            minimalisticFlags={minimalisticFlags}
            restStyle={colours.restStyle}
            douzeStyle={colours.douzeStyle}
            eliminatedStyle={colours.eliminatedStyle}
            onPick={giver ? pick : undefined}
            isBlocked={isBlocked}
            isFaded={isBlocked && isByHand}
          />
        );
      })}
    </div>
  );
};

export default ScaleStage;
