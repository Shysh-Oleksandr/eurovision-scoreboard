import { useEffect, useRef, useState } from 'react';

import { ANIMATION_DURATION } from '@/data/data';
import { type DouzeOptions, douzeDurationScale } from '@/douze/options';
import { doesDouzeStartBeforeMove, getDouzeSpec } from '@/douze/registry';
import { noteCrumb } from '@/native/crashWatch/crumbs';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { hideTelevoteAnimation } from '@/televoteAnimation/store';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

/** The last award a row saw, and how many 12s it has shown. */
export type DouzeRun = { isDouze: boolean; key?: number; id: number };

const INITIAL_RUN: DouzeRun = { isDouze: false, id: 0 };

/**
 * The run after this render's award: a new id for a new 12 (the flag going
 * up, or another 12 while it's still up, seen as the total changing), the
 * same object when nothing changed.
 */
export function nextDouzeRun(
  run: DouzeRun,
  isDouze: boolean,
  key?: number,
): DouzeRun {
  if (run.isDouze === isDouze && run.key === key) return run;

  const isNewDouze = isDouze && (!run.isDouze || key !== run.key);

  return { isDouze, key, id: isNewDouze ? run.id + 1 : run.id };
}

const useDouzePointsAnimation = (
  isDouzePoints: boolean,
  countryCode: string,
  initialPoints: number | null,
  ignoreBoardTeleportDelay = false,
  /**
   * Changes with every award (the country's total). A whole jury vote given
   * at once can leave the 12 flag up from one jury to the next, so a new 12
   * shows as the total changing while the flag stays true.
   */
  awardKey?: number,
  /** The theme editor's animation options (null: none); otherwise the theme's. */
  douzeOptionsOverride?: DouzeOptions | null,
  /** For televote points, not a 12 (docs/televote-animation.md). */
  isTelevote = false,
) => {
  const hideDouzePointsAnimation = useScoreboardStore(
    (state) => state.hideDouzePointsAnimation,
  );

  const [shouldRender, setShouldRender] = useState(false);
  const [animationPoints, setAnimationPoints] = useState<number | null>(null);
  // Kept with the points: the overlay stays up after the award is gone.
  const [isTelevoteRun, setIsTelevoteRun] = useState(false);
  /**
   * `id` is bumped by every new 12. The overlay is keyed by it, so a country
   * that gets 12 again before the previous overlay unmounted (the next jury,
   * a fast presentation) plays it again instead of keeping the finished one.
   *
   * Derived while rendering, not in an effect: an effect's update is one
   * more commit, and in the flip board the 12 lands amid a run of commits
   * (rows moving, the phone fit measuring) where React counts every one
   * towards its 50 (minified error #185, the crash this used to throw).
   */
  const [run, setRun] = useState(INITIAL_RUN);
  const nextRun = nextDouzeRun(run, isDouzePoints, awardKey);

  if (nextRun !== run) setRun(nextRun);

  const runId = nextRun.id;
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Only track the board-wide teleport flag while this item's overlay is (or
  // is about to be) active — otherwise every item re-rendered twice per
  // teleport cycle just to ignore the value.
  const isBoardTeleportAnimationRunning = useScoreboardStore((state) =>
    isDouzePoints || shouldRender
      ? state.isBoardTeleportAnimationRunning
      : false,
  );
  const { boardAnimationMode, douzePointsAnimationMode, douzeOptions } =
    useThemeSpecifics();

  // The apps' crash reports: a 12 starting, with what draws it (ticket 11).
  // Not in the theme editor's preview (it passes its own options).
  useEffect(() => {
    if (runId > 0 && douzeOptionsOverride === undefined) {
      noteCrumb(
        `douze:start ${douzePointsAnimationMode} ${boardAnimationMode}`,
      );
    }
    // Once per 12: the run id alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId]);
  const options =
    douzeOptionsOverride !== undefined ? douzeOptionsOverride : douzeOptions;
  // The overlay stays up as long as the animation runs ("Customize
  // animation" speed: longer when slower, shorter when faster).
  const slow = douzeDurationScale(options);
  // A spec animation also outlasts the 12 being cleared: with no move to
  // wait for, the next jury clears it at once, and the overlay would go
  // 1.5 s later, mid-animation (2024's tail, 2026's exit). Its duration
  // is already at the options' speed.
  const specMs =
    getDouzeSpec(douzePointsAnimationMode, options)?.durationMs ?? 0;
  // Spec animations that play before the move (2022) or move the row
  // mid-way (2013) start at once; the board waits for them instead
  // (useBoardAnimations' move delay).
  const playsBeforeMove = doesDouzeStartBeforeMove(douzePointsAnimationMode);

  const shouldDelayForTeleport =
    !ignoreBoardTeleportDelay &&
    !playsBeforeMove &&
    boardAnimationMode === 'teleport' &&
    isBoardTeleportAnimationRunning;
  const showsNow = isDouzePoints && !shouldDelayForTeleport;

  // The overlay goes up in the same render as the 12, for the reason above.
  if (showsNow && (!shouldRender || animationPoints !== initialPoints)) {
    setShouldRender(true);
    setAnimationPoints(initialPoints);
    setIsTelevoteRun(isTelevote);
  }

  // Timers only: taking the overlay down waits for the animation anyway.
  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    if (showsNow) {
      timerRef.current = setTimeout(() => {
        if (isTelevote) hideTelevoteAnimation(countryCode);
        else hideDouzePointsAnimation(countryCode);
      }, ANIMATION_DURATION * slow);
    } else if (shouldRender) {
      timerRef.current = setTimeout(() => {
        setShouldRender(false);
        setAnimationPoints(null);
      }, Math.max((ANIMATION_DURATION / 2) * slow, specMs));
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [
    showsNow,
    shouldRender,
    hideDouzePointsAnimation,
    countryCode,
    initialPoints,
    // A new 12 with the flag still up restarts the timers too.
    awardKey,
    slow,
    specMs,
    isTelevote,
  ]);

  return {
    shouldRender,
    points: animationPoints,
    runId,
    isTelevote: isTelevoteRun,
  };
};

export default useDouzePointsAnimation;
