import gsap from 'gsap';

import { easingFunction } from '@/douze/timeline';
import type { DouzePointsAnimationMode } from '@/theme/types';

/*
 * How the rows of the lower points' list come in (docs/lower-points-list.md
 * §5). An entrance belongs to a 12 points animation, so a theme gets the one
 * that goes with its 12 and there's nothing to set. Modes without their own
 * play the 2023 wipe.
 *
 * GSAP plays them, frame by frame, not `element.animate()`: a browser may run
 * that apart from the page, and in a screen recording (2026-12-28) a finished
 * row was gone for one frame, right as its own animation ended.
 */

/** How rows go, played backwards from how they came. */
export interface RowsExit {
  /** How long they take, all of them. */
  durationMs: (rowCount: number, speed: number) => number;
  /**
   * Plays it on the rows, given from the top: the last one in goes first.
   * They stay hidden after it; `cancel` brings them back.
   */
  play: (rows: HTMLElement[], speed: number) => { cancel: () => void };
}

export interface ListEntrance {
  /**
   * Effects that draw run on every row at once: with more rows than this
   * (the results so far of a whole final) the slanted wipe plays instead.
   */
  maxRows?: number;
  /** How long the rows take to come in, all of them. */
  durationMs: (rowCount: number, speed: number) => number;
  /**
   * Plays it on the rows, given from the top. The rows not in yet are hidden
   * from the call on; a row that's in isn't touched again. `cancel` leaves
   * them all as they are without it.
   */
  play: (rows: HTMLElement[], speed: number) => { cancel: () => void };
  /** Its own way out (`getExit`); without one, the slanted wipe's. */
  exit?: RowsExit;
}

/** Reduced motion: the rows fade in together. */
export const REDUCED_FADE_MS = 250;

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const ROW_MS = 900;
const STEP_MS = 200;
/** From this many rows the steps get shorter, so the list takes no longer. */
const FULL_STEP_ROWS = 9;
/** Half of the edge's lean, in px (the 2023 wedge). */
const LEAN_PX = 14;
/** Room round the row, so the clip doesn't cut a glow (the 2026 rows). */
const ROOM_PX = 16;

/** The edge starts and ends past the row, clear of its lean and its glow. */
const WIPE_FROM = -0.12;
const WIPE_TO = 1.12;
const WIPE_EASE = easingFunction('cubic-bezier(0.3, 0.35, 0.4, 1)');

const stepMs = (rowCount: number) =>
  rowCount <= FULL_STEP_ROWS
    ? STEP_MS
    : (STEP_MS * (FULL_STEP_ROWS - 1)) / (rowCount - 1);

/** The row up to a slanted edge at `share` of its width. */
export const slantedClip = (share: number) => {
  const top = `calc(${share * 100}% + ${LEAN_PX}px)`;
  const bottom = `calc(${share * 100}% - ${LEAN_PX}px)`;

  return `polygon(-${ROOM_PX}px -${ROOM_PX}px, ${top} -${ROOM_PX}px, ${bottom} calc(100% + ${ROOM_PX}px), -${ROOM_PX}px calc(100% + ${ROOM_PX}px))`;
};

/** Going is quicker than coming: it's been read. */
const EXIT_ROW_MS = 420;
const EXIT_STEP_MS = 50;
/** All the rows of a long screen start within this. */
const EXIT_SPREAD_MS = 400;
const EXIT_EASE = easingFunction('cubic-bezier(0.6, 0, 0.7, 0.65)');

const exitStepMs = (rowCount: number) =>
  Math.min(EXIT_STEP_MS, EXIT_SPREAD_MS / Math.max(rowCount - 1, 1));

/** The slanted wipe's way back: the edge covers each row from the right. */
const slantedWipeBack: RowsExit = {
  durationMs: (rowCount, speed) =>
    (Math.max(rowCount - 1, 0) * exitStepMs(rowCount) + EXIT_ROW_MS) / speed,
  play: (rows, speed) => {
    const timeline = gsap.timeline();

    rows.forEach((row, index) => {
      const edge = { share: WIPE_TO };

      timeline.to(
        edge,
        {
          share: WIPE_FROM,
          duration: EXIT_ROW_MS / speed / 1000,
          ease: EXIT_EASE,
          onUpdate: () => {
            row.style.clipPath = slantedClip(edge.share);
          },
        },
        (index * exitStepMs(rows.length)) / speed / 1000,
      );
    });

    return {
      cancel: () => {
        timeline.kill();
        rows.forEach((row) => {
          row.style.clipPath = '';
        });
      },
    };
  },
};

/**
 * ESC 2023: a slanted edge uncovers each row from the left (flag, name,
 * points, total), the lowest value first, each row starting before the last
 * one is done. The broadcast's nine rows take 3.8 s; ours 2.5.
 */
const slantedWipe: ListEntrance = {
  exit: slantedWipeBack,
  durationMs: (rowCount, speed) =>
    (Math.max(rowCount - 1, 0) * stepMs(rowCount) + ROW_MS) / speed,
  play: (rows, speed) => {
    const timeline = gsap.timeline();

    rows.forEach((row, index) => {
      const edge = { share: WIPE_FROM };
      const draw = () => {
        row.style.clipPath = slantedClip(edge.share);
      };

      draw();
      // Ends wide open and stays so: nothing changes once the row is in.
      timeline.to(
        edge,
        {
          share: WIPE_TO,
          duration: ROW_MS / speed / 1000,
          ease: WIPE_EASE,
          onUpdate: draw,
        },
        ((rows.length - 1 - index) * stepMs(rows.length)) / speed / 1000,
      );
    });

    return {
      cancel: () => {
        timeline.kill();
        rows.forEach((row) => {
          row.style.clipPath = '';
        });
      },
    };
  },
};

/** Reduced motion: the rows fade, all together. */
const fadeRows = (rows: HTMLElement[], from: number, to: number) => {
  const fade = gsap.fromTo(
    rows,
    { opacity: from },
    { opacity: to, duration: REDUCED_FADE_MS / 1000, ease: 'none' },
  );

  return {
    cancel: () => {
      fade.kill();
      gsap.set(rows, { clearProps: 'opacity' });
    },
  };
};

const reducedFade: ListEntrance = {
  durationMs: () => REDUCED_FADE_MS,
  play: (rows) => fadeRows(rows, 0, 1),
  exit: {
    durationMs: () => REDUCED_FADE_MS,
    play: (rows) => fadeRows(rows, 1, 0),
  },
};

const ENTRANCES: Partial<Record<DouzePointsAnimationMode, ListEntrance>> = {
  year2023: slantedWipe,
};

/** The rows an entrance that draws can take (`maxRows`). */
export const DRAWN_MAX_ROWS = 10;

/** The theme's own entrance, unless there are more rows than it can take. */
export const pickEntrance = (
  own: ListEntrance | undefined,
  rowCount: number,
): ListEntrance =>
  own && rowCount <= (own.maxRows ?? Infinity) ? own : slantedWipe;

export const getListEntrance = (
  mode: DouzePointsAnimationMode | undefined,
  rowCount = 0,
): ListEntrance =>
  prefersReducedMotion()
    ? reducedFade
    : pickEntrance(mode && ENTRANCES[mode], rowCount);

/** How the rows of an entrance go again: its own way, or the wipe's. */
export const getExit = (entrance: ListEntrance): RowsExit =>
  entrance.exit ?? slantedWipeBack;
