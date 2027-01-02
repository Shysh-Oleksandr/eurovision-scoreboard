import gsap from 'gsap';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useGSAP } from '@gsap/react';

import { useReorderCountries } from '../../../hooks/useReorderCountries';
import { Country } from '../../../models';
import { useScoreboardStore } from '../../../state/scoreboardStore';

import {
  getClimbHapticCue,
  isBoardMoveHapticAllowed,
} from './boardMoveHaptics';

import { sweepSnow } from '@/components/effects/snow/snowSweep';
import { getLandingDelayMs } from '@/lowerPoints/store';
import { noteCrumb } from '@/native/crashWatch/crumbs';
import { playHaptic } from '@/native/haptics';
import { useGeneralStore } from '@/state/generalStore';

export type BoardItemAnimationMode = 'flip' | 'teleport';

/**
 * Winter effects: a new leader climbs through the snow, sweeping the flakes
 * on its way from its row to the top one (docs/winter-effects.md). Read
 * before the rows move. A no-op while no snow falls.
 */
const sweepSnowForNewLeader = (
  nodes: Map<string, HTMLElement>,
  previousOrder: string[],
  newOrder: string[],
) => {
  const leader = nodes.get(newOrder[0]);
  const top = nodes.get(previousOrder[0]);

  if (!leader || !top || leader === top) return;
  sweepSnow(leader.getBoundingClientRect(), top.getBoundingClientRect());
};

type TeleportAnimationPhase = 'outStart' | 'out' | 'inStart' | 'in';
type TeleportDirection = 'up' | 'down';
type ActiveTeleportPhase = {
  phase: TeleportAnimationPhase;
  direction: TeleportDirection;
};

const TELEPORT_OUT_DURATION_MS = 400;
const TELEPORT_IN_DURATION_MS = 400;
const TELEPORT_OUT_PHASE_DURATION_MS = 420;
const TELEPORT_FLIP_PHASE_DURATION_MS = 380;
const TELEPORT_IN_START_DELAY_MS = 40;
const TELEPORT_OUT_START_DELAY_MS = 16;
const TELEPORT_START_DELAY_MS = 0;
/** Host layouts: the longest the board waits hidden for its entrance. */
const APPEAR_FALLBACK_MS = 1500;
const COUNT_UP_DURATION_MS = 600; // must match CountUp duration in PointsSection
const PHASE_OVERLAP_RATIO = 0.7;

// Teleport phases write inline styles straight to the item DOM nodes (via the
// node registry below) instead of routing through React state: the visuals are
// identical to the old class flips, but a phase tick no longer re-renders the
// whole board subtree. Only opacity/transform ever change during a phase, so
// the transitions list them explicitly instead of `all`.
const buildTeleportTransition = (durationMs: number) =>
  `opacity ${durationMs}ms ease-out, transform ${durationMs}ms ease-out`;
const TELEPORT_TRANSITION_OUT = buildTeleportTransition(
  TELEPORT_OUT_DURATION_MS,
);
const TELEPORT_TRANSITION_IN = buildTeleportTransition(TELEPORT_IN_DURATION_MS);

const applyTeleportPhaseStyles = (
  node: HTMLElement,
  phase: TeleportAnimationPhase,
  direction: TeleportDirection,
) => {
  const startOffset = direction === 'up' ? '6px' : '-6px';

  // will-change is applied per phase (like the old class flips did), not
  // statically: a permanent will-change would make every row a stacking
  // context and paint the overflowing douze-hearts overlay under the
  // following rows.
  if (phase === 'outStart') {
    node.style.transition = '';
    node.style.willChange = '';
    node.style.opacity = '1';
    node.style.transform = `translateY(${startOffset})`;
  } else if (phase === 'out') {
    node.style.transition = TELEPORT_TRANSITION_OUT;
    node.style.willChange = 'transform, opacity';
    node.style.opacity = '0';
    node.style.transform = 'translateY(0px)';
  } else if (phase === 'inStart') {
    node.style.transition = '';
    node.style.willChange = '';
    node.style.opacity = '0';
    node.style.transform = `translateY(${startOffset})`;
  } else {
    node.style.transition = TELEPORT_TRANSITION_IN;
    node.style.willChange = 'transform, opacity';
    node.style.opacity = '1';
    node.style.transform = 'translateY(0px)';
  }
};

const clearTeleportStyles = (node: HTMLElement) => {
  node.style.transition = '';
  node.style.willChange = '';
  node.style.opacity = '';
  node.style.transform = '';
};

/**
 * Re-applies a phase's styles with the `transition` property REMOVED — used
 * only for the post-Flipper-wipe re-assert. The wipe (react-flip-toolkit's
 * getSnapshotBeforeUpdate) strips inline opacity/transform but leaves
 * `transition` live, and the Flipper's measure pass then forces a style
 * recalc in that wiped state — so re-writing the phase target with the
 * transition still attached makes the browser start a FRESH fade from the
 * wiped (fully visible) value: on screen the row popped back to full opacity
 * at the mid-timeline reorder and faded out a second time, desynchronized
 * from the other moved rows. Asserting the settled end values instead is
 * visually equivalent (the out fade is ~70% done when the flip fires) and
 * leaves no transition behind to restart; the in-phase writes re-establish
 * their own transitions as usual.
 */
const assertTeleportPhaseSettledStyles = (
  node: HTMLElement,
  phase: TeleportAnimationPhase,
  direction: TeleportDirection,
) => {
  const startOffset = direction === 'up' ? '6px' : '-6px';

  node.style.transition = '';
  if (phase === 'outStart') {
    node.style.willChange = '';
    node.style.opacity = '1';
    node.style.transform = `translateY(${startOffset})`;
  } else if (phase === 'out') {
    node.style.willChange = 'transform, opacity';
    node.style.opacity = '0';
    node.style.transform = 'translateY(0px)';
  } else if (phase === 'inStart') {
    node.style.willChange = '';
    node.style.opacity = '0';
    node.style.transform = `translateY(${startOffset})`;
  } else {
    node.style.willChange = 'transform, opacity';
    node.style.opacity = '1';
    node.style.transform = 'translateY(0px)';
  }
};

const areOrdersEqual = (left: string[], right: string[]) => {
  if (left.length !== right.length) return false;

  return left.every((code, index) => code === right[index]);
};

const haveSameCodes = (left: string[], right: string[]) => {
  if (left.length !== right.length) return false;

  const codes = new Set(right);

  return left.every((code) => codes.has(code));
};

const sortBottomToTopByOrder = (codes: string[], order: string[]) => {
  return [...codes].sort((leftCode, rightCode) => {
    return order.indexOf(rightCode) - order.indexOf(leftCode);
  });
};

const getPointsByCode = (countries: Country[]) => {
  const pointsByCode: Record<string, number> = {};

  countries.forEach((country) => {
    pointsByCode[country.code] = country.points;
  });

  return pointsByCode;
};

export const useBoardAnimations = (
  sortedCountries: Country[],
  wasTheFirstPointsAwarded: boolean,
  isDouzePointsAwarded: boolean,
  boardItemAnimationMode: BoardItemAnimationMode,
  /**
   * Set by a host layout (`BoardLayoutContext`): the rows rise in one by one
   * once it is true, instead of the whole board fading in on mount.
   */
  hostAppearReady?: boolean,
  /** How long the board waits before moving after a 12 (the douze mode's). */
  douzeMoveDelayMs = 1000,
  /**
   * A country's televote points play the 12's animation
   * (docs/televote-animation.md): the board waits for it as after a 12.
   */
  isTelevotePlaying = false,
) => {
  const winnerCountry = useScoreboardStore((state) => state.winnerCountry);
  const getCurrentStage = useScoreboardStore((state) => state.getCurrentStage);
  const startCounter = useScoreboardStore((state) => state.startCounter);
  const showAllParticipants = useScoreboardStore(
    (state) => state.showAllParticipants,
  );
  const viewedStageId = useScoreboardStore((state) => state.viewedStageId);
  const setBoardTeleportAnimationRunning = useScoreboardStore(
    (state) => state.setBoardTeleportAnimationRunning,
  );
  const handleBoardTeleportAnimationComplete = useScoreboardStore(
    (state) => state.handleBoardTeleportAnimationComplete,
  );
  const shouldResetLastPointsAfterTeleport = useScoreboardStore(
    (state) => state.shouldResetLastPointsAfterTeleport,
  );
  const alwaysShowRankings = useGeneralStore(
    (state) => state.settings.alwaysShowRankings,
  );

  const [showPlace, setShowPlace] = useState(false);
  const [displayOrder, setDisplayOrder] = useState<string[]>(
    sortedCountries.map((c) => c.code),
  );
  const [finalCountries, setFinalCountries] = useState<Country[]>([]);
  const itemNodesRef = useRef(new Map<string, HTMLElement>());
  const itemRefCallbacksRef = useRef(
    new Map<string, (node: HTMLElement | null) => void>(),
  );
  const teleportOnlyByCodeRef = useRef<Record<string, boolean>>({});
  /** Phase currently applied to each animated node — the source of truth for
   *  re-asserting inline styles after react-flip-toolkit wipes them. */
  const activeTeleportPhaseByCodeRef = useRef(
    new Map<string, ActiveTeleportPhase>(),
  );
  const boardItemAnimationModeRef = useRef(boardItemAnimationMode);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  /**
   * The move `timeoutRef` waits to make for televote points. The next points
   * make it at once (`run`): typed quickly, every country would start the
   * wait over and hold the rows before it back.
   */
  const pendingTelevoteMoveRef = useRef<{
    order: string[];
    run: () => void;
  } | null>(null);
  const teleportTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const displayOrderRef = useRef(displayOrder);
  const animationRunIdRef = useRef(0);
  const isTeleportCycleRunningRef = useRef(false);
  const previousPointsByCodeRef = useRef(getPointsByCode(sortedCountries));
  const queuedTeleportUpdateRef = useRef<{
    order: string[];
    hasDouzePointsAnimation: boolean;
    shouldAnimateByCode: Record<string, boolean>;
    pointsAwardedAt: number;
    /** From the points: their animation plays before the row moves. */
    moveDelayMs: number;
  } | null>(null);

  const { id: currentStageId, isOver: isVotingOver } = getCurrentStage() || {};
  const hasHost = hostAppearReady !== undefined;
  /**
   * Host layouts: each stage start (a new stage, a restart, the stage select,
   * the non-qualifiers shown) is an entrance. The rows are remounted for it
   * (`Board` keys the Flipper with it) and rise in together, whatever was on
   * the board before.
   */
  const appearKey = `${currentStageId}|${startCounter}|${showAllParticipants}|${viewedStageId}`;
  const orderEpochRef = useRef(appearKey);

  const countriesToRender = useMemo(() => {
    const countryMap = new Map(sortedCountries.map((c) => [c.code, c]));

    return displayOrder
      .map((code) => countryMap.get(code))
      .filter((c): c is Country => !!c);
  }, [displayOrder, sortedCountries]);

  const reorderedCountries = useReorderCountries(
    countriesToRender,
    undefined,
    isVotingOver,
  );

  const flipMoveDelay = useMemo(() => {
    // Also for the stage's last country.
    if (isTelevotePlaying) return douzeMoveDelayMs;
    if (!wasTheFirstPointsAwarded || isVotingOver) return 0;

    return isDouzePointsAwarded ? douzeMoveDelayMs : 500;
  }, [
    isDouzePointsAwarded,
    wasTheFirstPointsAwarded,
    isVotingOver,
    douzeMoveDelayMs,
    isTelevotePlaying,
  ]);

  useEffect(() => {
    displayOrderRef.current = displayOrder;
  }, [displayOrder]);

  const clearPendingAnimations = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    pendingTelevoteMoveRef.current = null;
    teleportTimelineRef.current?.kill();
    teleportTimelineRef.current = null;
  }, []);

  /** Moves the board in `delayMs`, or with the next points (`isTelevote`). */
  const scheduleMove = useCallback(
    (
      order: string[],
      move: () => void,
      delayMs: number,
      isTelevote: boolean,
    ) => {
      const run = () => {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        pendingTelevoteMoveRef.current = null;
        move();
      };

      timeoutRef.current = setTimeout(run, delayMs);
      pendingTelevoteMoveRef.current = isTelevote ? { order, run } : null;
    },
    [],
  );

  /** Registry of item root nodes, keyed by country code (stable callbacks so
   *  memoized items don't re-render from ref identity churn). */
  const getItemRef = useCallback((code: string) => {
    let refCallback = itemRefCallbacksRef.current.get(code);

    if (!refCallback) {
      refCallback = (node: HTMLElement | null) => {
        if (node) {
          itemNodesRef.current.set(code, node);
        } else {
          itemNodesRef.current.delete(code);
        }
      };
      itemRefCallbacksRef.current.set(code, refCallback);
    }

    return refCallback;
  }, []);

  const clearAllTeleportItemStyles = useCallback(() => {
    Object.keys(teleportOnlyByCodeRef.current).forEach((code) => {
      const node = itemNodesRef.current.get(code);

      if (node) clearTeleportStyles(node);
    });
    teleportOnlyByCodeRef.current = {};
    activeTeleportPhaseByCodeRef.current.clear();
  }, []);

  // Mirrors the old mode check in getCountryAnimationClassName: when the mode
  // leaves 'teleport' mid-cycle (theme change, winner board), phase styles
  // vanish immediately while the timeline still runs to completion so its
  // side effects (queue handoff, last-points reset) fire exactly as before.
  useEffect(() => {
    boardItemAnimationModeRef.current = boardItemAnimationMode;

    if (boardItemAnimationMode !== 'teleport') {
      clearAllTeleportItemStyles();
    }
  }, [boardItemAnimationMode, clearAllTeleportItemStyles]);

  const runTeleportSequence = useCallback(
    (
      newOrder: string[],
      runId: number,
      previousOrder: string[],
      hasDouzePointsAnimation: boolean,
      shouldAnimateByCode: Record<string, boolean>,
    ) => {
      const continueWithQueuedOrFinish = (
        completedOrder: string[],
        completedHasDouzePointsAnimation: boolean,
      ) => {
        if (runId !== animationRunIdRef.current) return;

        const queuedUpdate = queuedTeleportUpdateRef.current;

        if (queuedUpdate) {
          queuedTeleportUpdateRef.current = null;

          if (!areOrdersEqual(queuedUpdate.order, completedOrder)) {
            animationRunIdRef.current += 1;
            const nextRunId = animationRunIdRef.current;
            const elapsed = Date.now() - queuedUpdate.pointsAwardedAt;
            const countUpRemaining = Math.max(
              0,
              COUNT_UP_DURATION_MS - elapsed,
            );
            const queuedDelay = Math.max(
              TELEPORT_START_DELAY_MS,
              countUpRemaining,
              queuedUpdate.moveDelayMs - elapsed,
            );

            scheduleMove(
              queuedUpdate.order,
              () =>
                runTeleportSequence(
                  queuedUpdate.order,
                  nextRunId,
                  completedOrder,
                  queuedUpdate.hasDouzePointsAnimation,
                  queuedUpdate.shouldAnimateByCode,
                ),
              queuedDelay,
              queuedUpdate.moveDelayMs > 0,
            );

            return;
          }

          completedHasDouzePointsAnimation =
            queuedUpdate.hasDouzePointsAnimation;
        }

        isTeleportCycleRunningRef.current = false;
        setBoardTeleportAnimationRunning(false);
        handleBoardTeleportAnimationComplete(completedHasDouzePointsAnimation);
      };

      const movedCodes = newOrder.filter(
        (code, index) => previousOrder[index] !== code,
      );
      const animatedMovedCodes = movedCodes.filter(
        (code) => shouldAnimateByCode[code],
      );

      // Any styles a previous (killed) run left behind are stale now.
      clearAllTeleportItemStyles();

      // Nothing moved, or no moved country received points (FLIP-only move):
      // don't create a no-op timeline that can leave the cycle locked.
      if (animatedMovedCodes.length === 0) {
        displayOrderRef.current = newOrder;
        setDisplayOrder(newOrder);
        continueWithQueuedOrFinish(newOrder, hasDouzePointsAnimation);

        return;
      }

      const nextTeleportOnlyByCode: Record<string, boolean> = {};

      animatedMovedCodes.forEach((code) => {
        nextTeleportOnlyByCode[code] = true;
      });
      teleportOnlyByCodeRef.current = nextTeleportOnlyByCode;

      teleportTimelineRef.current?.kill();

      const timeline = gsap.timeline({
        onComplete: () => {
          if (runId !== animationRunIdRef.current) return;

          displayOrderRef.current = newOrder;
          setDisplayOrder(newOrder);
          clearAllTeleportItemStyles();
          teleportTimelineRef.current = null;
          continueWithQueuedOrFinish(newOrder, hasDouzePointsAnimation);
        },
      });

      teleportTimelineRef.current = timeline;

      // The climb is felt from the fade-out; its landing tap meets the
      // fade-in at the new place (cue timings in native/haptics/cues.ts).
      const climbCue = getClimbHapticCue(
        previousOrder,
        newOrder,
        shouldAnimateByCode,
        hasDouzePointsAnimation,
      );

      if (climbCue) {
        timeline.call(
          () => {
            if (runId !== animationRunIdRef.current) return;
            if (!isBoardMoveHapticAllowed()) return;
            playHaptic(climbCue);
            if (climbCue.lead) {
              sweepSnowForNewLeader(
                itemNodesRef.current,
                previousOrder,
                newOrder,
              );
            }
          },
          undefined,
          0,
        );
      }

      const outOrder = sortBottomToTopByOrder(
        animatedMovedCodes,
        previousOrder,
      );
      const inOrder = sortBottomToTopByOrder(animatedMovedCodes, newOrder);
      const directionByCode: Record<string, TeleportDirection> = {};

      animatedMovedCodes.forEach((code) => {
        const previousIndex = previousOrder.indexOf(code);
        const newIndex = newOrder.indexOf(code);

        directionByCode[code] = newIndex < previousIndex ? 'up' : 'down';
      });

      const outStartDelay = TELEPORT_OUT_START_DELAY_MS / 1000;
      const inStartDelay = TELEPORT_IN_START_DELAY_MS / 1000;
      const inDuration = TELEPORT_IN_DURATION_MS / 1000;
      const outPhaseDurationMs =
        animatedMovedCodes.length > 0 ? TELEPORT_OUT_PHASE_DURATION_MS : 0;
      const flipStartAtSeconds =
        (outPhaseDurationMs * PHASE_OVERLAP_RATIO) / 1000;
      const fadeInPhaseStartAtSeconds =
        flipStartAtSeconds +
        (TELEPORT_FLIP_PHASE_DURATION_MS * PHASE_OVERLAP_RATIO) / 1000;

      const applyPhaseToItem = (
        code: string,
        phase: TeleportAnimationPhase,
      ) => {
        if (runId !== animationRunIdRef.current) return;
        if (boardItemAnimationModeRef.current !== 'teleport') return;

        const direction = directionByCode[code];

        activeTeleportPhaseByCodeRef.current.set(code, { phase, direction });

        const node = itemNodesRef.current.get(code);

        if (!node) return;

        applyTeleportPhaseStyles(node, phase, direction);
      };

      outOrder.forEach((code) => {
        const itemStartTime = 0;

        timeline.call(
          () => applyPhaseToItem(code, 'outStart'),
          undefined,
          itemStartTime,
        );

        timeline.call(
          () => applyPhaseToItem(code, 'out'),
          undefined,
          itemStartTime + outStartDelay,
        );
      });

      timeline.call(
        () => {
          if (runId !== animationRunIdRef.current) return;

          displayOrderRef.current = newOrder;
          setDisplayOrder(newOrder);
        },
        undefined,
        flipStartAtSeconds,
      );

      inOrder.forEach((code) => {
        const itemStartTime = fadeInPhaseStartAtSeconds;

        timeline.call(
          () => applyPhaseToItem(code, 'inStart'),
          undefined,
          itemStartTime,
        );

        timeline.call(
          () => applyPhaseToItem(code, 'in'),
          undefined,
          itemStartTime + inStartDelay,
        );

        timeline.call(
          () => {
            if (runId !== animationRunIdRef.current) return;

            activeTeleportPhaseByCodeRef.current.delete(code);

            const node = itemNodesRef.current.get(code);

            if (node) clearTeleportStyles(node);
          },
          undefined,
          itemStartTime + inStartDelay + inDuration,
        );
      });
      timeline.play(0);
    },
    [
      clearAllTeleportItemStyles,
      handleBoardTeleportAnimationComplete,
      scheduleMove,
      setBoardTeleportAnimationRunning,
    ],
  );

  useEffect(() => {
    // Right after a list of lower points the board stands a while in its old
    // order (docs/lower-points-list.md). Read as the points land.
    const landingDelay = isDouzePointsAwarded ? null : getLandingDelayMs();
    const moveDelay = flipMoveDelay && (landingDelay ?? flipMoveDelay);
    const newOrder = sortedCountries.map((c) => c.code);
    const nextPointsByCode = getPointsByCode(sortedCountries);
    const previousPointsByCode = previousPointsByCodeRef.current;
    const shouldAnimateByCode: Record<string, boolean> = {};

    sortedCountries.forEach((country) => {
      const previousPoints =
        previousPointsByCode[country.code] ?? country.points;

      shouldAnimateByCode[country.code] = country.points > previousPoints;
    });
    previousPointsByCodeRef.current = nextPointsByCode;

    const pendingMove = pendingTelevoteMoveRef.current;

    if (pendingMove) {
      const isUndone = sortedCountries.some(
        ({ code, points }) => points < (previousPointsByCode[code] ?? points),
      );

      if (isUndone) {
        // The points it was for are gone: nothing to move.
        animationRunIdRef.current += 1;
        isTeleportCycleRunningRef.current = false;
        clearPendingAnimations();
        setBoardTeleportAnimationRunning(false);
      } else if (!areOrdersEqual(pendingMove.order, newOrder)) {
        pendingMove.run();
      } else if (boardItemAnimationMode === 'flip') {
        // The same move, already on its way.
        return;
      }
    }

    const currentOrder = displayOrderRef.current;

    // Host layouts: a new entrance (another stage, a restart, the
    // non-qualifiers shown) or a new line-up is not a move. The rows take
    // their places at once and rise in together (below) instead of
    // teleporting or sliding from where the previous board had them.
    const isNewEntrance = orderEpochRef.current !== appearKey;

    orderEpochRef.current = appearKey;

    if (hasHost && (isNewEntrance || !haveSameCodes(newOrder, currentOrder))) {
      animationRunIdRef.current += 1;
      isTeleportCycleRunningRef.current = false;
      queuedTeleportUpdateRef.current = null;
      clearPendingAnimations();
      clearAllTeleportItemStyles();
      setBoardTeleportAnimationRunning(false);
      displayOrderRef.current = newOrder;
      setDisplayOrder(newOrder);

      return;
    }

    if (areOrdersEqual(newOrder, currentOrder)) {
      if (
        boardItemAnimationMode === 'teleport' &&
        shouldResetLastPointsAfterTeleport &&
        !isTeleportCycleRunningRef.current
      ) {
        handleBoardTeleportAnimationComplete(isDouzePointsAwarded);
      }

      return;
    }

    if (boardItemAnimationMode === 'flip') {
      isTeleportCycleRunningRef.current = false;
      queuedTeleportUpdateRef.current = null;
      clearPendingAnimations();
      clearAllTeleportItemStyles();
      setBoardTeleportAnimationRunning(false);

      const climbCue = getClimbHapticCue(
        currentOrder,
        newOrder,
        shouldAnimateByCode,
        isDouzePointsAwarded,
      );

      scheduleMove(
        newOrder,
        () => {
          const isMoveFelt = !!climbCue && isBoardMoveHapticAllowed();

          // Before the rows move, while they're still at their old places.
          if (isMoveFelt && climbCue.lead) {
            sweepSnowForNewLeader(itemNodesRef.current, currentOrder, newOrder);
          }
          displayOrderRef.current = newOrder;
          setDisplayOrder(newOrder);
          if (isMoveFelt) playHaptic(climbCue);
        },
        moveDelay,
        isTelevotePlaying,
      );

      return;
    }

    if (isTeleportCycleRunningRef.current) {
      queuedTeleportUpdateRef.current = {
        order: newOrder,
        hasDouzePointsAnimation: isDouzePointsAwarded,
        shouldAnimateByCode,
        pointsAwardedAt: Date.now(),
        moveDelayMs: isTelevotePlaying ? moveDelay : 0,
      };

      return;
    }

    clearPendingAnimations();
    animationRunIdRef.current += 1;
    const runId = animationRunIdRef.current;
    const previousOrder = [...displayOrderRef.current];

    isTeleportCycleRunningRef.current = true;
    queuedTeleportUpdateRef.current = null;
    setBoardTeleportAnimationRunning(true);
    scheduleMove(
      newOrder,
      () =>
        runTeleportSequence(
          newOrder,
          runId,
          previousOrder,
          isDouzePointsAwarded,
          shouldAnimateByCode,
        ),
      moveDelay,
      isTelevotePlaying,
    );
  }, [
    sortedCountries,
    hasHost,
    appearKey,
    flipMoveDelay,
    boardItemAnimationMode,
    clearAllTeleportItemStyles,
    clearPendingAnimations,
    handleBoardTeleportAnimationComplete,
    isDouzePointsAwarded,
    isTelevotePlaying,
    runTeleportSequence,
    scheduleMove,
    setBoardTeleportAnimationRunning,
    shouldResetLastPointsAfterTeleport,
  ]);

  useEffect(() => {
    return () => {
      animationRunIdRef.current += 1;
      clearPendingAnimations();
      isTeleportCycleRunningRef.current = false;
      queuedTeleportUpdateRef.current = null;
      clearAllTeleportItemStyles();
      setBoardTeleportAnimationRunning(false);
    };
  }, [
    clearAllTeleportItemStyles,
    clearPendingAnimations,
    setBoardTeleportAnimationRunning,
  ]);

  useEffect(() => {
    setFinalCountries(reorderedCountries);
  }, [reorderedCountries]);

  useEffect(() => {
    if (isVotingOver) {
      const timer = setTimeout(() => {
        setShowPlace(true);
      }, 3050);

      return () => clearTimeout(timer);
    }
    if (!winnerCountry) {
      setShowPlace(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVotingOver]);

  const flipKey = useMemo(
    () => `${finalCountries.map((c) => c.code).join(',')}-${isVotingOver}`,
    [finalCountries, isVotingOver],
  );

  // react-flip-toolkit wipes inline opacity/transform on every flipped element
  // when flipKey changes (to measure final positions) — including the rows a
  // running teleport cycle owns. Without re-asserting the in-flight phase the
  // moved row transitions back to visible at the mid-timeline reorder and then
  // fades in a second time when the in-phase starts. This runs in the same
  // commit as the Flipper update (child lifecycles first), so it lands after
  // the wipe and before paint. The settled variant (no transition property)
  // is essential — see assertTeleportPhaseSettledStyles.
  useLayoutEffect(() => {
    activeTeleportPhaseByCodeRef.current.forEach(
      ({ phase, direction }, code) => {
        const node = itemNodesRef.current.get(code);

        if (node) assertTeleportPhaseSettledStyles(node, phase, direction);
      },
    );
  }, [flipKey]);

  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      // A host plays its own entrance once it has sized the board (below).
      if (hasHost) return;

      gsap.fromTo(
        containerRef.current,
        {
          opacity: 0,
          y: 20,
        },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          ease: 'power3.in',
        },
      );
    },
    {
      dependencies: [
        currentStageId,
        startCounter,
        showAllParticipants,
        viewedStageId,
      ],
      scope: containerRef,
    },
  );

  // Host layouts: the board stays hidden while the host fits it (column
  // count, row height, zoom), then the rows rise into place top to bottom.
  // Once per stage start, like the fade above; relayouts after that (a
  // resize, the minimal view) just snap.
  const appearedKeyRef = useRef<string | null>(null);
  const appearKeyRef = useRef(appearKey);
  /** When the running entrance ends (performance.now() ms). */
  const entranceEndsAtRef = useRef(0);

  appearKeyRef.current = appearKey;

  /**
   * The entrance is pending or playing. No FLIP moves meanwhile: right after
   * a stage change the rows a stage shares with the previous one (the
   * qualifiers) would otherwise slide from their old places to the new ones
   * instead of rising in with the rest, and GSAP would freeze the slide's
   * offset into the rise.
   */
  const isEntranceActive = useCallback(
    () =>
      hasHost &&
      (appearedKeyRef.current !== appearKeyRef.current ||
        performance.now() < entranceEndsAtRef.current),
    [hasHost],
  );

  useLayoutEffect(() => {
    const container = containerRef.current;

    if (!hasHost || !container || appearedKeyRef.current === appearKey) {
      return undefined;
    }

    const rows = Array.from(
      container.querySelectorAll<HTMLElement>(':scope > div > *'),
    );
    // Right after an entrance starts the rows still follow the previous
    // board's order for a render or two (the display order and
    // `finalCountries` catch up in effects); wait until they show the new
    // line-up in its new order.
    const rowsReady =
      rows.length > 0 &&
      areOrdersEqual(
        displayOrder,
        sortedCountries.map((c) => c.code),
      ) &&
      finalCountries === reorderedCountries;

    if (!hostAppearReady || !rowsReady) {
      container.style.opacity = '0';

      // Never leave the board hidden if the host or the rows never settle.
      const fallback = window.setTimeout(() => {
        appearedKeyRef.current = appearKey;
        container.style.opacity = '';
        noteCrumb('board:entrance fallback');
      }, APPEAR_FALLBACK_MS);

      return () => window.clearTimeout(fallback);
    }

    appearedKeyRef.current = appearKey;
    container.style.opacity = '';

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      noteCrumb(`board:entrance ${rows.length} rows (reduced motion)`);

      return undefined;
    }

    // The whole cascade takes about 0.4 s, however long the line-up.
    const stagger = Math.min(0.035, 0.4 / rows.length);
    const duration = 0.55;

    entranceEndsAtRef.current =
      performance.now() + (duration + stagger * (rows.length - 1)) * 1000;
    // The apps' crash reports: iPhones die 2–7 s into a stage (ticket 11).
    noteCrumb(`board:entrance ${rows.length} rows`);

    gsap.fromTo(
      rows,
      // `x: 0`: never carry over a horizontal offset left on a row.
      { opacity: 0, x: 0, y: 14 },
      {
        opacity: 1,
        x: 0,
        y: 0,
        duration,
        ease: 'power3.out',
        stagger,
        clearProps: 'opacity,transform',
        onComplete: () => noteCrumb('board:entered'),
      },
    );

    return undefined;
  }, [
    hasHost,
    hostAppearReady,
    appearKey,
    finalCountries,
    sortedCountries,
    displayOrder,
    reorderedCountries,
  ]);

  const [delayedSortedCountries, setDelayedSortedCountries] =
    useState(sortedCountries);

  /** Places waiting for the rows of televote points, as the move does. */
  const pendingPlacesRef = useRef<{ rows: Country[]; dueAt: number } | null>(
    null,
  );

  useEffect(() => {
    const pending = pendingPlacesRef.current;
    // The rows also change without moving (a 12 elsewhere is done).
    const isSameOrder =
      !!pending &&
      pending.rows.length === sortedCountries.length &&
      pending.rows.every(({ code }, i) => code === sortedCountries[i].code);

    pendingPlacesRef.current = null;
    if (pending && !isSameOrder) setDelayedSortedCountries(pending.rows);

    if (alwaysShowRankings && wasTheFirstPointsAwarded) {
      const landingDelay = isDouzePointsAwarded ? null : getLandingDelayMs();
      const delay =
        pending && isSameOrder
          ? Math.max(0, pending.dueAt - Date.now())
          : flipMoveDelay === 0
          ? 0
          : (landingDelay ?? flipMoveDelay) + 200;
      const timer = setTimeout(() => {
        pendingPlacesRef.current = null;
        setDelayedSortedCountries(sortedCountries);
      }, delay);

      if (isTelevotePlaying) {
        pendingPlacesRef.current = {
          rows: sortedCountries,
          dueAt: Date.now() + delay,
        };
      }

      return () => clearTimeout(timer);
    }
    setDelayedSortedCountries(sortedCountries);
  }, [
    sortedCountries,
    alwaysShowRankings,
    wasTheFirstPointsAwarded,
    flipMoveDelay,
    isDouzePointsAwarded,
    isTelevotePlaying,
  ]);

  const shouldUseFlipAnimationForCountry = useCallback(
    (countryCode: string) => {
      if (isEntranceActive()) return false;

      if (boardItemAnimationMode !== 'teleport') return true;

      return !teleportOnlyByCodeRef.current[countryCode];
    },
    [boardItemAnimationMode, isEntranceActive],
  );

  /**
   * Rows the board is yet to move: their place in the order shown isn't
   * their place in the new one. A douze spec plays differently on a row
   * that keeps its place (`DouzeLayer.when`: the 2013 row only dissolves
   * when it moves).
   */
  const pendingMoveCodes = useMemo(() => {
    const shownIndex = new Map(
      displayOrder.map((code, index) => [code, index]),
    );

    return new Set(
      sortedCountries
        .filter((country, index) => shownIndex.get(country.code) !== index)
        .map((country) => country.code),
    );
  }, [displayOrder, sortedCountries]);

  return {
    delayedSortedCountries,
    finalCountries,
    pendingMoveCodes,
    showPlace,
    flipKey,
    containerRef,
    isTeleportAnimationEnabled: boardItemAnimationMode === 'teleport',
    getItemRef,
    shouldUseFlipAnimationForCountry,
    /** Host layouts: remount the rows per entrance (the Flipper's key). */
    entranceKey: hasHost ? appearKey : null,
  };
};
