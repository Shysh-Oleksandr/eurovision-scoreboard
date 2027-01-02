import gsap from 'gsap';
import { RefObject, useEffect, useRef, useState } from 'react';

import { useGSAP } from '@gsap/react';

import type { RevealSnapshot } from '../snapshot';

import { planSideTimeline, SidePhase } from './timeline';

import {
  createHapticHeartbeat,
  playHaptic,
  type HapticHeartbeat,
} from '@/native/haptics';
import type { FinalRevealPoints } from '@/state/generalStore';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { playSound, stopRevealSound, stopSound } from '@/theme/sound/player';

/** The two sides have come in (`dp-side-in` in styles.css), in seconds. */
const ENTRANCE_S = 0.8;

interface Args {
  way: FinalRevealPoints;
  snapshot: RevealSnapshot;
  /** The panel is measured and on screen. */
  isShown: boolean;
  totalRef: RefObject<HTMLSpanElement | null>;
  televoteRef: RefObject<HTMLSpanElement | null>;
  onRevealComplete: () => void;
}

const write = (el: HTMLElement | null, value: number) => {
  const text = String(value);

  if (el && el.textContent !== text) el.textContent = text;
};

/**
 * Runs the reveal once the last country has its points. The numbers are
 * written straight into the page from one clock; everything else follows
 * `phase`, and `isWinner` stays unknown until the verdict, so no render
 * before it can depend on the result.
 */
export const useSideAnimation = ({
  way,
  snapshot,
  isShown,
  totalRef,
  televoteRef,
  onRevealComplete,
}: Args) => {
  const { places } = snapshot;
  const { lastCode, startPoints } = places;
  const [phase, setPhase] = useState<SidePhase>('waiting');
  const [isWinner, setIsWinner] = useState<boolean | null>(null);

  const given = useScoreboardStore((state) => {
    const last = state
      .getCurrentStage()
      ?.countries.find((c) => c.code === lastCode);

    return last?.isVotingFinished ? last.televotePoints : null;
  });
  const pending = useScoreboardStore(
    (state) => state.pendingFinalRevealTelevote,
  );
  const commitPending = useScoreboardStore(
    (state) => state.commitPendingFinalRevealTelevote,
  );

  const [isIn, setIsIn] = useState(false);
  const startedRef = useRef(false);
  const heartbeatRef = useRef<HapticHeartbeat | null>(null);
  const onCompleteRef = useRef(onRevealComplete);

  onCompleteRef.current = onRevealComplete;

  // Everything lives in this context: undo, View scoreboard or a new stage
  // unmount the panel and stop it all.
  const { contextSafe } = useGSAP(
    () => {
      if (isShown) gsap.delayedCall(ENTRANCE_S, () => setIsIn(true));
    },
    { dependencies: [isShown] },
  );

  useEffect(
    () => () => {
      heartbeatRef.current?.stop();
      stopSound('finalReveal');
    },
    [],
  );

  const reveal = contextSafe((received: number) => {
    const { finalRevealAnimationSpeed, finalRevealLinearAnimation } =
      useGeneralStore.getState().settings;
    const line = planSideTimeline({
      way,
      needed: places.winAt - startPoints,
      received,
      speed: finalRevealAnimationSpeed,
      linear: finalRevealLinearAnimation,
    });
    const clock = { t: 0 };
    let shown: SidePhase = 'waiting';

    const heartbeat = createHapticHeartbeat(() => line.closenessAt(clock.t));

    heartbeatRef.current = heartbeat;

    const tl = gsap.timeline({ onComplete: () => onCompleteRef.current() });

    tl.to(clock, {
      t: line.endAt,
      duration: line.endAt,
      ease: 'none',
      onUpdate: () => {
        const gained = line.gainedAt(clock.t);

        if (gained !== null) {
          write(totalRef.current, startPoints + gained);
          write(televoteRef.current, gained);
        }

        const next = line.phaseAt(clock.t);

        if (next !== shown) {
          shown = next;
          setPhase(next);
          if (next === 'verdict') setIsWinner(line.isWinner);
        }
      },
    });

    // The sound and the heartbeat run until the result is certain.
    tl.call(
      () => {
        heartbeat.start();
        playSound('finalReveal');
      },
      undefined,
      way === 'once' ? 0.15 : line.pointsAt,
    );
    tl.call(
      () => {
        heartbeat.stop();
        stopRevealSound();
        playHaptic({ id: line.isWinner ? 'revealCross' : 'revealFall' });
      },
      undefined,
      line.outcomeAt,
    );
    tl.call(
      () =>
        playHaptic({ id: line.isWinner ? 'revealWinnerFlash' : 'revealHold' }),
      undefined,
      // A loss counted up is certain only at the verdict: one after the other.
      Math.max(line.verdictAt, line.outcomeAt + 0.45),
    );
  });
  const revealRef = useRef(reveal);

  revealRef.current = reveal;

  // The panel is up, so the points held back for it can land
  // (docs/final-televote-reveal.md: the deferred-award guard).
  useEffect(() => {
    if (pending) commitPending();
  }, [pending, commitPending]);

  useEffect(() => {
    if (given === null || !isIn || startedRef.current) return;

    startedRef.current = true;
    revealRef.current(given);
  }, [given, isIn]);

  return { phase, isWinner };
};
