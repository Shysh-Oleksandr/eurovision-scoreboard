import { useCallback, useEffect, useRef, useState } from 'react';

import { type PreviewBoardRow, previewOrder } from './previewBoardRows';

import { PREDEFINED_SYSTEMS_MAP } from '@/data/data';
import { type DouzeOptions, douzeDurationScale } from '@/douze/options';
import {
  doesDouzeStartBeforeMove,
  getDouzeMoveDelayMs,
  getDouzeSpec,
} from '@/douze/registry';
import type {
  BoardAnimationMode,
  DouzePointsAnimationMode,
} from '@/theme/types';

/** The jury's points, 1 to 12, whatever the contest behind the editor uses. */
export const PREVIEW_POINTS = PREDEFINED_SYSTEMS_MAP.default.map(
  ({ value }) => value,
);

/** How long the row's hook keeps a 12 up, and the hand-written animations run. */
const DOUZE_MS = 3000;
/** Lower points: the board moves after half a second (`useBoardAnimations`). */
const POINTS_DELAY_MS = 500;
/** A row slides to its place (`.dp-te-row`). */
const SLIDE_MS = 600;
/** It fades out; then the others close up, and it fades in at its place. */
const FADE_OUT_MS = 300;
const FADE_IN_MS = 400;
/**
 * Then the points stay. Given more after this, a row that's first already
 * starts over from its place, or there would be no climb to see.
 */
const REST_MS = 1500;
const RESET_FADE_MS = 180;
const START_OVER_MS = 220;

type Climb = 'out' | 'jump' | 'in';

export interface PreviewVote {
  /** Bumped by every start over: your row is a new row, nothing counts back. */
  run: number;
  given: { total: number; last: number } | null;
  /** The order the rows stand in, and the one their numbers follow. */
  order: string[] | null;
  numbered: string[] | null;
  isDouze: boolean;
  /** The 12 moves the row (some animations play differently then). */
  moves: boolean;
  /** Your row on its way to a new place by fading (`teleport`). */
  climb: Climb | null;
  isFading: boolean;
  /** The strip's lit value: the one after the last given. */
  next: number;
}

const START: Omit<PreviewVote, 'run'> = {
  given: null,
  order: null,
  numbered: null,
  isDouze: false,
  moves: false,
  climb: null,
  isFading: false,
  next: 0,
};

interface PreviewVoteOptions {
  rows: readonly PreviewBoardRow[];
  shown: ReadonlySet<string>;
  boardAnimationMode: BoardAnimationMode;
  douzePointsAnimationMode: DouzePointsAnimationMode;
  douzeOptions: DouzeOptions | null;
  /** No animations: rows change places at once. */
  isStill: boolean;
  /** Points were given (its sound). */
  onGiven?: (points: number) => void;
}

/**
 * How long a 12 holds the row before it moves. As on the board, except for
 * a fading board and an animation that plays after the move there: here it
 * plays first, so a tap shows it at once, and the row moves when it's over.
 */
const getMoveDelay = (
  mode: DouzePointsAnimationMode,
  options: DouzeOptions | null,
  board: BoardAnimationMode,
) =>
  board === 'teleport' && !doesDouzeStartBeforeMove(mode)
    ? getDouzeSpec(mode, options)?.durationMs ??
      DOUZE_MS * douzeDurationScale(options)
    : getDouzeMoveDelayMs(mode, options, board);

/**
 * The preview's own small vote: points for your row, which stay, and its climb
 * with the theme's board movement.
 */
export function usePreviewVote(options: PreviewVoteOptions) {
  const [vote, setVote] = useState<PreviewVote>({ ...START, run: 0 });
  const timers = useRef<number[]>([]);
  const isRestedRef = useRef(false);
  const optionsRef = useRef(options);
  const voteRef = useRef(vote);

  optionsRef.current = options;
  voteRef.current = vote;

  const cancel = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);
  const later = useCallback((ms: number, action: () => void) => {
    timers.current.push(window.setTimeout(action, ms));
  }, []);

  useEffect(() => cancel, [cancel]);

  const giveRef = useRef<(points: number) => void>(() => {});

  const patch = (change: Partial<PreviewVote>) =>
    setVote((current) => ({ ...current, ...change }));

  /** Back to the start, at once. */
  const reset = useCallback(() => {
    cancel();
    isRestedRef.current = false;
    setVote((current) =>
      current.given || current.isFading
        ? { ...START, run: current.run + 1 }
        : current,
    );
  }, [cancel]);

  const give = useCallback(
    (points: number) => {
      const {
        rows,
        shown,
        boardAnimationMode,
        douzePointsAnimationMode,
        douzeOptions,
        isStill,
        onGiven,
      } = optionsRef.current;
      const { given, order: standing, isDouze, isFading } = voteRef.current;

      // The animation plays to its end before the next 12.
      if (isFading || (points === 12 && isDouze)) return;

      cancel();

      const mine = rows.find((row) => row.isMine)!.code;
      const slot = (codes: readonly string[]) =>
        codes.filter((code) => shown.has(code)).indexOf(mine);
      const startsOver =
        isRestedRef.current && !!standing && slot(standing) === 0;

      isRestedRef.current = false;

      if (startsOver) {
        patch({ isFading: true });
        later(isStill ? 0 : RESET_FADE_MS, () => {
          setVote(({ run }) => ({ ...START, run: run + 1 }));
          // Once it stands at its old place again.
          later(START_OVER_MS, () => giveRef.current(points));
        });

        return;
      }

      onGiven?.(points);

      const total = (given?.total ?? 0) + points;
      const order = previewOrder(rows, total);
      const moves = slot(order) !== slot(standing ?? previewOrder(rows, 0));
      const hasDouze = points === 12 && !isStill;
      const slides = boardAnimationMode === 'flip';

      patch({
        given: { total, last: points },
        isDouze: hasDouze,
        moves,
        climb: null,
        next: (PREVIEW_POINTS.indexOf(points) + 1) % PREVIEW_POINTS.length,
      });

      const delay = isStill
        ? 0
        : hasDouze
        ? getMoveDelay(
            douzePointsAnimationMode,
            douzeOptions,
            boardAnimationMode,
          )
        : POINTS_DELAY_MS;
      let settled = delay;

      if (isStill || !moves) {
        later(delay, () => patch({ order, numbered: order }));
      } else if (slides) {
        settled += SLIDE_MS;
        later(delay, () => patch({ order }));
        later(settled, () => patch({ numbered: order }));
      } else {
        settled += FADE_OUT_MS + FADE_IN_MS;
        later(delay, () => patch({ climb: 'out' }));
        later(delay + FADE_OUT_MS, () =>
          patch({ climb: 'jump', order, numbered: order }),
        );
        later(delay + FADE_OUT_MS + 40, () => patch({ climb: 'in' }));
      }

      if (hasDouze) {
        const up = DOUZE_MS * douzeDurationScale(douzeOptions);

        // It outlasts this by its own tail (`useDouzePointsAnimation`).
        later(up, () => patch({ isDouze: false }));
        settled = Math.max(settled, up);
      }

      later(settled + REST_MS, () => {
        isRestedRef.current = true;
      });
    },
    [cancel, later],
  );

  giveRef.current = give;

  return { vote, give, reset };
}
