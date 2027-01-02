import gsap from 'gsap';
import { useMemo, useRef } from 'react';

import { useGSAP } from '@gsap/react';

import { type DouzeOptions, douzeDurationScale } from '@/douze/options';
import { useOnLayoutKeyChange } from '@/hooks/useOnLayoutKeyChange';
import { playHaptic } from '@/native/haptics';
import { playThemeSound } from '@/theme/playThemeSound';
import {
  DouzePointsAnimationMode,
  LastPointsPosition,
  PointsContainerShape,
} from '@/theme/types';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

/**
 * How the last-points box comes and goes: sliding in beside the total from
 * the right (square rows) or the left (pill rows), fading in where it stands
 * (`in-place`), or dropping onto the flag (`over-flag-flip` then flips back to
 * the flag, ESC 2017).
 */
export type LastPointsAnimation =
  | 'right-to-left'
  | 'left-to-right'
  | 'in-place'
  | 'over-flag'
  | 'over-flag-flip';

export const lastPointsAnimationFor = (
  position: LastPointsPosition,
  roundedCountryContainer: boolean,
  pointsContainerShape: PointsContainerShape,
): LastPointsAnimation => {
  if (position === 'flag') return 'over-flag';
  if (position === 'flagFlip') return 'over-flag-flip';
  // The slide starts under the total: through a see-through one, the box and
  // its number would be seen crossing the total's own.
  if (pointsContainerShape === 'transparent') return 'in-place';

  return roundedCountryContainer ? 'left-to-right' : 'right-to-left';
};

/**
 * ESC 2017: the box covers the flag this long after landing, then flips
 * back (the broadcast's starts 0.98 s after it lands, and takes 0.25 s).
 */
const OVER_FLAG_FLIP_DELAY_SECONDS = 1;

/** The flag an over-flag box covers (FlagWithLastPoints: its sibling). */
const coveredFlagOf = (box: HTMLElement | null): HTMLElement | null =>
  box?.parentElement?.querySelector<HTMLElement>(
    '[data-douze-anchor="flag"]',
  ) ?? null;

/**
 * While the box covers it, the flag is trimmed a pixel inside it. The two
 * share their edges, and the flag showed through the box's anti-aliased
 * edge: a thin line of the flag's colours around the box on phones.
 */
const FLAG_UNDER_BOX = 'inset(1px)';
const FLAG_UNCOVERED = 'inset(0px)';

type ReturnType = {
  lastPointsContainerRef: React.RefObject<HTMLDivElement | null>;
  lastPointsTextRef: React.RefObject<HTMLDivElement | null>;
};

function clearLastPointsGsapStyles(
  ...elements: (HTMLElement | null | undefined)[]
) {
  const targets = elements.filter(Boolean) as HTMLElement[];

  if (targets.length === 0) return;

  gsap.killTweensOf(targets);
  gsap.set(targets, { clearProps: 'all' });
}

const useAnimatePoints = ({
  shouldShowLastPoints,
  isDouzePoints,
  isTelevote = false,
  douzePointsRefs,
  douzePointsAnimationModeOverride,
  douzeOptionsOverride,
  isThemePreview = false,
  lastPointsAnimation = 'right-to-left',
  pointsLayoutKey = '',
}: {
  shouldShowLastPoints: boolean;
  isDouzePoints: boolean;
  /** Televote points: without the 12's sound and haptic. */
  isTelevote?: boolean;
  douzePointsRefs: {
    containerRef: React.RefObject<HTMLDivElement | null>;
    parallelogramBlueRef: React.RefObject<HTMLDivElement | null>;
    parallelogramYellowRef: React.RefObject<HTMLDivElement | null>;
  } | null;
  douzePointsAnimationModeOverride?: DouzePointsAnimationMode;
  /** The theme editor's animation options (null: none); otherwise the theme's. */
  douzeOptionsOverride?: DouzeOptions | null;
  /** When true, skip custom theme sounds (e.g. customize-theme modal preview). */
  isThemePreview?: boolean;
  /** See `LastPointsAnimation`; `lastPointsAnimationFor` picks it from the theme. */
  lastPointsAnimation?: LastPointsAnimation;
  /** Changes when theme/layout specifics change (clears stale GSAP inline styles). */
  pointsLayoutKey?: string;
}): ReturnType => {
  const lastPointsContainerRef = useRef<HTMLDivElement | null>(null);
  const lastPointsTextRef = useRef<HTMLDivElement | null>(null);
  const previousAnimationRef = useRef(lastPointsAnimation);
  /**
   * The last-points block renders with an `opacity-0` class, so until the
   * enter tween has shown it there is nothing to hide — the exit branch can
   * skip its tweens. Without this, stage start paid two tweens per row just
   * to hide blocks that were never visible.
   */
  const hasShownLastPointsRef = useRef(false);
  /** Avoids playing douze SFX on every useGSAP re-run (e.g. Strict Mode or ref churn). */
  const douzePointsSoundPlayedForParallelogramsRef = useRef(false);
  const { douzePointsAnimationMode, douzeOptions } = useThemeSpecifics();
  const resolvedDouzePointsAnimationMode =
    douzePointsAnimationModeOverride ?? douzePointsAnimationMode;
  // the theme editor speed: the parallelograms' tweens stretch with it.
  const slow = douzeDurationScale(
    douzeOptionsOverride !== undefined ? douzeOptionsOverride : douzeOptions,
  );

  useGSAP(
    () => {
      if (resolvedDouzePointsAnimationMode !== 'parallelograms') {
        douzePointsSoundPlayedForParallelogramsRef.current = false;

        return;
      }

      if (!douzePointsRefs?.containerRef.current) {
        return;
      }

      const { containerRef, parallelogramBlueRef, parallelogramYellowRef } =
        douzePointsRefs;

      if (!parallelogramBlueRef.current || !parallelogramYellowRef.current) {
        return;
      }

      if (isDouzePoints) {
        if (
          !isTelevote &&
          !douzePointsSoundPlayedForParallelogramsRef.current
        ) {
          playThemeSound('douzePoints', { skip: isThemePreview });
          if (!isThemePreview) {
            playHaptic({ id: 'douzeBloom', variant: 'sweep' });
          }
          douzePointsSoundPlayedForParallelogramsRef.current = true;
        }
        gsap.to(containerRef.current, {
          opacity: 1,
          duration: 0.4 * slow,
          delay: 0.2 * slow,
          ease: 'cubic.inOut',
        });
        gsap.to(parallelogramBlueRef.current, {
          left: '120%',
          transform: 'skewX(-45deg)',
          duration: 1 * slow,
          ease: 'cubic.inOut',
        });
        gsap.to(parallelogramYellowRef.current, {
          left: '120%',
          transform: 'skewX(-45deg)',
          duration: 1 * slow,
          ease: 'cubic.inOut',
        });
      } else {
        douzePointsSoundPlayedForParallelogramsRef.current = false;
        gsap.to(containerRef.current, {
          opacity: 0,
          duration: 0.5 * slow,
          delay: 0.4 * slow,
          ease: 'cubic.inOut',
        });
        gsap.fromTo(
          parallelogramBlueRef.current,
          { left: '120%', transform: 'skewX(-45deg)' },
          {
            left: '-20%',
            transform: 'skewX(45deg)',
            duration: 1 * slow,
            ease: 'cubic.inOut',
          },
        );
        gsap.fromTo(
          parallelogramYellowRef.current,
          { left: '120%', transform: 'skewX(-45deg)' },
          {
            left: '-50%',
            transform: 'skewX(45deg)',
            duration: 1 * slow,
            ease: 'cubic.inOut',
          },
        );
      }
    },
    {
      dependencies: [
        isDouzePoints,
        isTelevote,
        douzePointsRefs,
        resolvedDouzePointsAnimationMode,
        isThemePreview,
        slow,
      ],
      scope: douzePointsRefs?.containerRef,
    },
  );

  /** Undoes the covered flag's trim (only that: React owns its other styles). */
  const clearCoveredFlag = () => {
    const flag = coveredFlagOf(lastPointsContainerRef.current);

    if (!flag) return;

    gsap.killTweensOf(flag);
    gsap.set(flag, { clearProps: 'clipPath' });
  };

  useOnLayoutKeyChange(pointsLayoutKey, () => {
    clearLastPointsGsapStyles(
      lastPointsContainerRef.current,
      lastPointsTextRef.current,
    );
    clearCoveredFlag();
  });

  useGSAP(
    () => {
      if (!lastPointsContainerRef.current || !lastPointsTextRef.current) return;

      // Only kill in-flight tweens on the hot path — no clearProps. The tweens
      // below overwrite the only properties ever animated (opacity, x, and
      // over the flag yPercent and scaleY), and clearing first wiped gsap's
      // per-element cache, forcing a getComputedStyle reflow on every
      // enter/exit across the board.
      // A change of animation (theme preview toggling rounded/classic or the
      // box's place without a pointsLayoutKey) still gets the full clear so
      // stale offsets from the other one can't leak into the new layout.
      const flag = coveredFlagOf(lastPointsContainerRef.current);

      if (previousAnimationRef.current !== lastPointsAnimation) {
        previousAnimationRef.current = lastPointsAnimation;
        clearLastPointsGsapStyles(
          lastPointsContainerRef.current,
          lastPointsTextRef.current,
        );
        clearCoveredFlag();
      } else {
        gsap.killTweensOf(
          [
            lastPointsContainerRef.current,
            lastPointsTextRef.current,
            flag,
          ].filter(Boolean),
        );
      }

      if (
        lastPointsAnimation === 'over-flag' ||
        lastPointsAnimation === 'over-flag-flip'
      ) {
        // Dropped onto the flag in place (the broadcasts fly it in from a
        // points bank the app doesn't have); the row clips the drop.
        if (shouldShowLastPoints) {
          hasShownLastPointsRef.current = true;
          gsap.set(lastPointsTextRef.current, { opacity: 1, x: 0 });
          gsap.fromTo(
            lastPointsContainerRef.current,
            { opacity: 0, yPercent: -45, scaleY: 1 },
            { opacity: 1, yPercent: 0, duration: 0.3, ease: 'power2.out' },
          );
          // Trimmed once the box has landed, whole again as it lets go.
          if (flag) {
            gsap.set(flag, { clipPath: FLAG_UNDER_BOX, delay: 0.3 });
          }
          if (lastPointsAnimation === 'over-flag-flip') {
            // Folds down to its bottom edge, uncovering the flag from the top.
            gsap.to(lastPointsContainerRef.current, {
              scaleY: 0,
              transformOrigin: '50% 100%',
              duration: 0.25,
              ease: 'power1.in',
              delay: 0.3 + OVER_FLAG_FLIP_DELAY_SECONDS,
            });
            if (flag) {
              gsap.set(flag, {
                clipPath: FLAG_UNCOVERED,
                delay: 0.3 + OVER_FLAG_FLIP_DELAY_SECONDS,
              });
            }
          }
        } else if (hasShownLastPointsRef.current) {
          if (flag) gsap.set(flag, { clipPath: FLAG_UNCOVERED });
          gsap.to(lastPointsContainerRef.current, {
            opacity: 0,
            duration: 0.3,
            ease: 'power2.in',
          });
        }

        return;
      }

      // Where it slides in from, and back to (0 for `in-place`).
      const side =
        lastPointsAnimation === 'in-place'
          ? 0
          : lastPointsAnimation === 'left-to-right'
          ? -1
          : 1;
      const hiddenAt = { containerX: 36 * side, textX: 15 * side };

      if (shouldShowLastPoints) {
        hasShownLastPointsRef.current = true;
        gsap.fromTo(
          lastPointsContainerRef.current,
          { opacity: 0, x: hiddenAt.containerX },
          { opacity: 1, x: 0, duration: 0.3, ease: 'power1.out' },
        );
        gsap.fromTo(
          lastPointsTextRef.current,
          { opacity: 0, x: hiddenAt.textX },
          { opacity: 1, x: 0, duration: 0.35, ease: 'power1.out' },
        );
      } else if (hasShownLastPointsRef.current) {
        gsap.to(lastPointsContainerRef.current, {
          opacity: 0,
          x: hiddenAt.containerX,
          duration: 0.3,
          ease: 'power2.in',
        });
        gsap.to(lastPointsTextRef.current, {
          opacity: 0,
          x: hiddenAt.textX,
          duration: 0,
        });
      }
    },
    {
      dependencies: [
        shouldShowLastPoints,
        lastPointsAnimation,
        pointsLayoutKey,
      ],
    },
  );

  return useMemo(
    () => ({
      lastPointsContainerRef,
      lastPointsTextRef,
    }),
    [],
  );
};

export default useAnimatePoints;
