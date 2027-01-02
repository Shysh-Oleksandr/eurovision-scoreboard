import { douzeDurationScale } from '@/douze/options';
import {
  doesDouzeStartBeforeMove,
  getDouzeMoveDelayMs,
  getDouzeSpec,
} from '@/douze/registry';
import type { ThemeSpecifics } from '@/theme/types';
import { BOARD_MOVE_MS } from '@/votePopups/timings';

/*
 * How long a country's televote points take on the board
 * (docs/televote-animation.md §3).
 */

/**
 * The animations without a spec, at normal speed: the hearts grow, stay and
 * go (DouzePointsAnimation.tsx); the parallelograms stand for three seconds
 * and take one to leave (useAnimatePoints).
 */
const HEARTS_MS = 3900;
const PARALLELOGRAMS_MS = 4000;

type Look = Pick<
  ThemeSpecifics,
  'boardAnimationMode' | 'douzePointsAnimationMode' | 'douzeOptions'
>;

/** The animation alone. A row that stays can have a shorter one (2016). */
const getAnimationMs = (
  { douzePointsAnimationMode: mode, douzeOptions: options }: Look,
  moves: boolean,
) => {
  const spec = getDouzeSpec(mode, options);

  if (!spec) {
    return (
      (mode === 'parallelograms' ? PARALLELOGRAMS_MS : HEARTS_MS) *
      douzeDurationScale(options)
    );
  }
  if (!spec.layers.some((layer) => layer.when)) return spec.durationMs;

  return Math.max(
    ...spec.layers
      .filter((layer) => layer.when !== (moves ? 'stays' : 'moves'))
      .map(({ keyframes }) => keyframes[keyframes.length - 1]?.t ?? 0),
  );
};

export interface TelevoteTimings {
  /** From the points until the animation starts. */
  startMs: number;
  /** From the points until it's over and the row is in its place. */
  playMs: number;
}

export const getTelevoteTimings = (
  look: Look,
  moves: boolean,
): TelevoteTimings => {
  const { boardAnimationMode, douzePointsAnimationMode, douzeOptions } = look;
  const animationMs = getAnimationMs(look, moves);

  if (!moves) return { startMs: 0, playMs: Math.round(animationMs) };

  const movedMs =
    getDouzeMoveDelayMs(
      douzePointsAnimationMode,
      douzeOptions,
      boardAnimationMode,
    ) + BOARD_MOVE_MS[boardAnimationMode];
  // A teleporting board moves the row first for some (the hearts, 2026).
  const startsAfterMove =
    boardAnimationMode === 'teleport' &&
    !doesDouzeStartBeforeMove(douzePointsAnimationMode);

  const startMs = startsAfterMove ? movedMs : 0;

  return {
    startMs,
    playMs: Math.round(Math.max(movedMs, startMs + animationMs)),
  };
};
