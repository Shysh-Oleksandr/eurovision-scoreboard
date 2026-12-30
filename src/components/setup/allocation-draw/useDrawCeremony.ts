'use client';
import gsap from 'gsap';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { DrawCopyContext } from './drawCopy';
import { captionFor, groupLabel, groupText, liveText } from './drawCopy';

import { playHaptic, type HapticCue } from '@/native/haptics';
import { solve } from '@/state/allocationDraw/engine';
import { newDrawCode } from '@/state/allocationDraw/rng';
import type {
  DrawEntrantStep,
  DrawError,
  DrawGroupStep,
  DrawInput,
  DrawPlan,
  DrawPreqStep,
  DrawStep,
} from '@/state/allocationDraw/types';

export const DRAW_SPEEDS = [0.5, 0.75, 1, 2, 5] as const;
export const DRAW_SPEED_LABELS = ['0.5×', '0.75×', '1×', '2×', '5×'] as const;
/** Index of 1× in `DRAW_SPEEDS`. */
export const DEFAULT_SPEED_INDEX = 2;

export type DrawPhase = 'ready' | 'drawing' | 'done' | 'error';

export interface Placement {
  stageId: string;
  half: 0 | 1 | 2;
  pos: number;
  lane: string;
  slot: number;
  fixed: boolean;
}

export interface CeremonyState {
  phase: DrawPhase;
  code: string;
  plan: DrawPlan | null;
  error: DrawError | null;
  at: number;
  placed: Record<string, Placement>;
  votes: Record<string, string[]>;
  group: DrawGroupStep | null;
  last: DrawPreqStep | DrawEntrantStep | null;
  auto: boolean;
  speedIndex: number;
}

export const laneKeyFor = (
  plan: DrawPlan,
  stageId: string,
  half: 0 | 1 | 2,
): string => `${stageId}-${plan.order === 'halves' ? half : 0}`;

const placeEntrant = (
  state: CeremonyState,
  plan: DrawPlan,
  step: Pick<DrawEntrantStep, 'code' | 'stageId' | 'half' | 'pos' | 'fixed'>,
): Record<string, Placement> => {
  const lane = laneKeyFor(plan, step.stageId, step.half);
  const slot =
    plan.order === 'positions'
      ? step.pos - 1
      : Object.values(state.placed).filter((p) => p.lane === lane).length;

  return {
    ...state.placed,
    [step.code]: {
      stageId: step.stageId,
      half: step.half,
      pos: step.pos,
      lane,
      slot,
      fixed: step.fixed,
    },
  };
};

const applyStep = (state: CeremonyState, step: DrawStep): CeremonyState => {
  if (!state.plan) return state;
  if (step.t === 'group') return { ...state, group: step };
  if (step.t === 'preq') {
    return {
      ...state,
      votes: {
        ...state.votes,
        [step.stageId]: [...(state.votes[step.stageId] ?? []), step.code],
      },
      last: step,
    };
  }

  return {
    ...state,
    placed: placeEntrant(state, state.plan, step),
    last: step,
  };
};

const initialPlacement = (plan: DrawPlan | null, input: DrawInput) => {
  const votes: Record<string, string[]> = {};
  let placed: Record<string, Placement> = {};

  if (!plan) return { votes, placed };

  Object.entries(plan.semis).forEach(([id, semi]) => {
    votes[id] = semi.voters.filter((v) => v.fixed).map((v) => v.code);
  });

  if (plan.order === 'none') {
    const base: CeremonyState = {
      phase: 'ready',
      code: plan.code,
      plan,
      error: null,
      at: 0,
      placed,
      votes,
      group: null,
      last: null,
      auto: false,
      speedIndex: DEFAULT_SPEED_INDEX,
    };

    input.entrants
      .filter((e) => e.fixed)
      .forEach((e) => {
        placed = placeEntrant({ ...base, placed }, plan, {
          code: e.code,
          stageId: e.fixed!,
          half: 0,
          pos: 0,
          fixed: true,
        });
      });
  }

  return { votes, placed };
};

export interface DrawDom {
  root: () => HTMLElement | null;
  fly: () => HTMLElement | null;
  live: () => HTMLElement | null;
}

const TRANSPARENT_PIXEL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export const SLOT_GHOST_SRC = TRANSPARENT_PIXEL;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Where an `object-contain` picture really is inside its box: boxes of
 * different shapes hold the same flag with different margins, so a flight
 * between them has to go from picture to picture, not from box to box.
 */
export const containedRect = (box: Rect, ratio: number): Rect => {
  const w = Math.min(box.w, box.h * ratio);
  const h = w / ratio;

  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
};

/** The transform (origin at the top left) that puts `box`'s picture on `to`'s. */
export const flightBetween = (box: Rect, to: Rect, ratio: number) => {
  const a = containedRect(box, ratio);
  const b = containedRect(to, ratio);
  const scale = b.w / a.w;

  return {
    x: b.x - box.x - (a.x - box.x) * scale,
    y: b.y - box.y - (a.y - box.y) * scale,
    scale,
  };
};

/** Puts back what a reveal cut short leaves on nodes React doesn't re-render. */
const clearReveal = (root: HTMLElement | null) => {
  if (!root) return;

  root.querySelectorAll('.is-hl').forEach((el) => el.classList.remove('is-hl'));
  root
    .querySelectorAll<HTMLElement>('[data-vl-pending]')
    .forEach((el) => (el.style.display = 'none'));

  const rows = root.querySelectorAll('[data-slot-row]');

  if (rows.length) gsap.set(rows, { clearProps: 'clipPath' });
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface UseDrawCeremonyArgs {
  open: boolean;
  input: DrawInput;
  copy: DrawCopyContext;
  flagSrcOf: (code: string) => string;
  dom: DrawDom;
}

/**
 * The draw ceremony: solves the plan for a code, steps through it with one
 * GSAP timeline per reveal (auto-play or Draw next), and keeps the placed
 * countries in React state between reveals. The timelines only mutate
 * attributes, text and classes of React-rendered nodes (never their
 * structure), so the re-render after each step lands on the same DOM.
 */
export const useDrawCeremony = ({
  open,
  input,
  copy,
  flagSrcOf,
  dom,
}: UseDrawCeremonyArgs) => {
  const [state, setStateRaw] = useState<CeremonyState>(() => ({
    phase: 'ready',
    code: '',
    plan: null,
    error: null,
    at: 0,
    placed: {},
    votes: {},
    group: null,
    last: null,
    auto: false,
    speedIndex: DEFAULT_SPEED_INDEX,
  }));
  const stateRef = useRef(state);
  const setState = useCallback(
    (
      updater:
        | Partial<CeremonyState>
        | ((prev: CeremonyState) => Partial<CeremonyState>),
    ) => {
      const patch =
        typeof updater === 'function' ? updater(stateRef.current) : updater;
      const next = { ...stateRef.current, ...patch };

      stateRef.current = next;
      setStateRaw(next);
    },
    [],
  );

  const inputRef = useRef(input);

  inputRef.current = input;

  const copyRef = useRef(copy);

  copyRef.current = copy;

  const timeline = useRef<gsap.core.Timeline | null>(null);
  const autoCall = useRef<gsap.core.Tween | null>(null);
  const finishCall = useRef<gsap.core.Tween | null>(null);
  /** "Draw next" jumping a reveal to its end: its haptics are skipped. */
  const isJumpingRef = useRef(false);

  /**
   * Places a haptic in a step's timeline (docs/haptics.md). Durations a cue
   * spans are given at 1× and divided by the timeline's current speed.
   */
  const feel = useCallback(
    (tl: gsap.core.Timeline, at: number, cue: (speed: number) => HapticCue) => {
      tl.call(
        () => {
          if (!isJumpingRef.current) playHaptic(cue(tl.timeScale() || 1));
        },
        undefined,
        at,
      );
    },
    [],
  );

  const q = useCallback(
    <T extends HTMLElement = HTMLElement>(selector: string): T | null =>
      dom.root()?.querySelector<T>(selector) ?? null,
    [dom],
  );

  const announce = useCallback(
    (text: string) => {
      const el = dom.live();

      if (!el) return;
      el.textContent = '';
      window.setTimeout(() => {
        el.textContent = text;
      }, 30);
    },
    [dom],
  );

  const killAuto = () => {
    autoCall.current?.kill();
    autoCall.current = null;
  };

  const stopAll = useCallback(() => {
    killAuto();
    finishCall.current?.kill();
    finishCall.current = null;
    timeline.current?.kill();
    timeline.current = null;
    dom
      .fly()
      ?.querySelectorAll('[data-flyer]')
      .forEach((f) => f.remove());
    clearReveal(dom.root());
  }, [dom]);

  /** Solve for a code (a new random one, or the current one when rules change). */
  const resolve = useCallback(
    (codeOverride?: string | null) => {
      const inp = inputRef.current;
      const finalCode = codeOverride || stateRef.current.code || newDrawCode();
      const result = solve(inp, finalCode);
      const plan = result.ok ? result.plan : null;
      const { votes, placed } = initialPlacement(plan, inp);

      setState({
        phase: result.ok ? 'ready' : 'error',
        code: finalCode,
        plan,
        error: result.ok ? null : result.error,
        at: 0,
        placed,
        votes,
        group: null,
        last: null,
        auto: false,
      });
    },
    [setState],
  );

  // (Re)solve when the window opens and whenever the input (rules) changes.
  const openedRef = useRef(false);

  useEffect(() => {
    if (!open) {
      openedRef.current = false;
      stopAll();

      return;
    }

    stopAll();

    const first = !openedRef.current;

    openedRef.current = true;

    resolve(first ? newDrawCode() : stateRef.current.code);
  }, [open, input, resolve, stopAll]);

  useEffect(() => () => stopAll(), [stopAll]);

  const buildStepTimeline = useCallback(
    (step: DrawStep): gsap.core.Timeline => {
      const tl = gsap.timeline({ paused: true });
      const ctx = copyRef.current;
      const inp = inputRef.current;
      const plan = stateRef.current.plan!;
      const groupEl = q('[data-spot="group"]');
      const stageEl = q('[data-spot="stage"]');
      const groupName = q('[data-spot="group-name"]');
      const groupTextEl = q('[data-spot="group-text"]');
      const flagEl = q<HTMLImageElement>('[data-spot="flag"]');
      const nameEl = q('[data-spot="name"]');
      const capEl = q('[data-spot="cap"]');
      const semiChip = q('[data-spot="cap-semi"]');
      const halfChip = q('[data-spot="cap-half"]');
      const reduced = prefersReducedMotion();

      if (step.t === 'group') {
        tl.call(() => {
          dom
            .root()
            ?.querySelectorAll<HTMLElement>('[data-pg]')
            .forEach((pg) =>
              pg.classList.toggle('is-active', pg.dataset.pg === step.key),
            );
          announce(
            `${groupLabel(ctx, step, inp.rules)}. ${groupText(ctx, step, inp)}`,
          );
        });
        tl.to([groupEl, nameEl, capEl, flagEl].filter(Boolean), {
          opacity: 0,
          duration: 0.15,
        });
        tl.call(() => {
          if (groupName)
            groupName.textContent = groupLabel(ctx, step, inp.rules);
          if (groupTextEl) groupTextEl.textContent = groupText(ctx, step, inp);
        });
        if (groupEl) {
          tl.fromTo(
            groupEl,
            { opacity: 0, y: 6 },
            { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' },
          );
        }

        // Phones scroll the pots sideways: bring this one into view, so its
        // flags take off from the screen.
        const pots = q('[data-pots]');
        const pg = q(`[data-pg="${step.key}"]`);

        if (pots && pg && pots.scrollWidth > pots.clientWidth) {
          const left =
            pg.getBoundingClientRect().left -
            pots.getBoundingClientRect().left +
            pots.scrollLeft;

          pots.scrollTo({
            left: left - (pots.clientWidth - pg.offsetWidth) / 2,
            behavior: reduced ? 'auto' : 'smooth',
          });
        }

        tl.to({}, { duration: 0.45 });
        feel(tl, 0.15, () => ({ id: 'drawPot' }));

        return tl;
      }

      const name = ctx.nameOf(step.code);
      const src = flagSrcOf(step.code);
      const [capSemi, capHalf] = captionFor(ctx, step);
      const sourceEl = q(
        step.t === 'entrant' && step.fixed
          ? `[data-fx="${step.code}"]`
          : `[data-pc="${step.code}"]`,
      );
      const sourceFlag = sourceEl?.querySelector<HTMLElement>('img') ?? null;
      const panel = q(`[data-panel="${step.stageId}"]`);
      let lane: HTMLElement | null = null;
      let target: HTMLElement | null = null;
      let targetFlag: HTMLElement | null = null;
      const targetRow = () =>
        target?.querySelector<HTMLElement>('[data-slot-row]') ?? null;

      if (step.t === 'preq') {
        lane = q(`[data-vl="${step.stageId}"]`);
        target = lane?.querySelector<HTMLElement>('[data-vl-pending]') ?? null;
        lane?.querySelectorAll<HTMLElement>('[data-vl-empty]').forEach((el) => {
          el.style.display = 'none';
        });
        if (target) {
          target.style.display = '';
          target.style.opacity = '0';
          const img = target.querySelector<HTMLImageElement>('img');
          const label = target.querySelector<HTMLElement>('[data-vl-name]');

          if (img) img.src = src;
          if (label) label.textContent = name;
          targetFlag = img;
        }
      } else {
        const laneKey = laneKeyFor(plan, step.stageId, step.half);
        const slot =
          plan.order === 'positions'
            ? step.pos - 1
            : Object.values(stateRef.current.placed).filter(
                (p) => p.lane === laneKey,
              ).length;

        lane = q(`[data-lane="${laneKey}"]`);
        target = q(`[data-slot="${laneKey}-${slot}"]`);
        targetFlag = target?.querySelector<HTMLElement>('img') ?? null;
      }

      const fill = () => {
        if (!target) return;
        if (step.t === 'preq') {
          target.style.opacity = '1';

          return;
        }
        target.classList.add('is-on');
        if (step.fixed) target.classList.add('is-fx');
        const img = target.querySelector<HTMLImageElement>('img');
        const label = target.querySelector<HTMLElement>('[data-slot-name]');
        const pin = target.querySelector<HTMLElement>('[data-slot-pin]');

        if (img) img.src = src;
        if (label) label.textContent = name;
        if (pin) pin.style.display = step.fixed ? '' : 'none';
      };
      const setSpot = () => {
        if (flagEl) {
          flagEl.src = src;
          flagEl.style.opacity = '1';
        }
        if (nameEl) nameEl.textContent = name;
        if (semiChip) semiChip.textContent = capSemi;
        if (halfChip) {
          halfChip.textContent = capHalf;
          halfChip.style.display = capHalf ? '' : 'none';
        }
        if (capEl) capEl.style.opacity = '1';
      };
      const highlight = (on: boolean) => {
        panel?.classList.toggle('is-hl', on);
        lane?.classList.toggle(
          'is-hl',
          on && step.t === 'entrant' && !!capHalf,
        );
      };

      // The last country fades out as a copy: its own nodes already show the
      // next one, which the measuring below needs.
      const leaving =
        !reduced && stageEl && flagEl && Number(flagEl.style.opacity) > 0
          ? (stageEl.cloneNode(true) as HTMLElement)
          : null;
      const leavingRect = leaving ? stageEl!.getBoundingClientRect() : null;

      setSpot();

      if (reduced) {
        gsap.set([flagEl, nameEl, capEl].filter(Boolean), { opacity: 0 });
        tl.call(() => {
          sourceEl?.classList.add('is-taken');
          highlight(true);
          announce(liveText(ctx, step));
        });
        tl.to([flagEl, nameEl, capEl].filter(Boolean), {
          opacity: 1,
          duration: 0.15,
        });
        tl.call(fill, undefined, '+=0.25');
        feel(tl, tl.duration(), () => ({ id: 'dragDrop' }));
        if (target) {
          tl.fromTo(target, { opacity: 0 }, { opacity: 1, duration: 0.2 });
        }
        tl.to({}, { duration: 0.5 });
        tl.call(() => highlight(false));
        feel(tl, 0, () => ({ id: 'drawChip' }));

        return tl;
      }

      const root = dom.root();
      const fly = dom.fly();
      const relRect = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        // The layer the flyers are in, not the window: that has a border.
        const R = fly!.getBoundingClientRect();

        return {
          x: r.left - R.left,
          y: r.top - R.top,
          w: r.width,
          h: r.height,
        };
      };

      if (!root || !fly || !flagEl) {
        tl.call(() => {
          sourceEl?.classList.add('is-taken');
          fill();
          announce(liveText(ctx, step));
        });

        return tl;
      }

      if (leaving && leavingRect) {
        const R = fly.getBoundingClientRect();

        leaving.setAttribute('data-flyer', '');
        [leaving, ...leaving.querySelectorAll('[data-spot]')].forEach((el) =>
          el.removeAttribute('data-spot'),
        );
        Object.assign(leaving.style, {
          position: 'absolute',
          left: `${leavingRect.left - R.left}px`,
          top: `${leavingRect.top - R.top}px`,
          width: `${leavingRect.width}px`,
        });
        fly.appendChild(leaving);
        tl.to(leaving, { opacity: 0, duration: 0.18 }, 0);
        tl.call(() => leaving.remove(), undefined, 0.18);
      }

      // One picture all the way, always drawn at the spotlight's size and
      // scaled *down* where it's small: a flag scaled up from the pot is a
      // blurred one, and swapping pictures mid-way shows as a jump.
      gsap.set(flagEl, { x: 0, y: 0, scale: 1, transformOrigin: '0 0' });

      const spotRect = relRect(flagEl);
      const pictureOf = sourceFlag as HTMLImageElement | null;
      const ratio =
        pictureOf?.naturalWidth && pictureOf.naturalHeight
          ? pictureOf.naturalWidth / pictureOf.naturalHeight
          : spotRect.w / spotRect.h;
      const fromRect = sourceFlag ? relRect(sourceFlag) : spotRect;
      const toRect = targetFlag ? relRect(targetFlag) : spotRect;
      const flyer = document.createElement('img');

      flyer.src = src;
      flyer.alt = '';
      flyer.decoding = 'sync';
      flyer.setAttribute('data-flyer', '');
      flyer.className =
        'absolute object-contain pointer-events-none will-change-transform';
      Object.assign(flyer.style, {
        left: `${spotRect.x}px`,
        top: `${spotRect.y}px`,
        width: `${spotRect.w}px`,
        height: `${spotRect.h}px`,
      });
      fly.appendChild(flyer);

      const flyAt = step.t === 'preq' ? 1.78 : 2.08;
      const landAt = flyAt + 0.6;

      gsap.set(flyer, { opacity: 0, transformOrigin: '0 0' });
      if (nameEl) gsap.set(nameEl, { opacity: 0 });
      if (capEl) gsap.set(capEl, { opacity: 1 });
      gsap.set([semiChip, halfChip].filter(Boolean), { opacity: 0 });

      // The flag leaves its pot: the pot's own copy goes the moment it does.
      tl.call(() => sourceEl?.classList.add('is-taken'), undefined, 0);
      tl.fromTo(
        flagEl,
        flightBetween(spotRect, fromRect, ratio),
        { x: 0, y: 0, scale: 1, duration: 0.55, ease: 'power3.out' },
        0,
      );
      if (nameEl) {
        tl.fromTo(
          nameEl,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.25,
            ease: 'power2.out',
            immediateRender: false,
          },
          0.32,
        );
      }
      if (semiChip) {
        tl.fromTo(
          semiChip,
          { opacity: 0, x: -10 },
          {
            opacity: 1,
            x: 0,
            duration: 0.3,
            ease: 'power3.out',
            immediateRender: false,
          },
          0.88,
        );
      }
      tl.call(
        () => {
          panel?.classList.add('is-hl');
          if (!capHalf) announce(liveText(ctx, step));
        },
        undefined,
        0.88,
      );
      if (capHalf && halfChip) {
        tl.fromTo(
          halfChip,
          { opacity: 0, x: -8 },
          {
            opacity: 1,
            x: 0,
            duration: 0.25,
            ease: 'power2.out',
            immediateRender: false,
          },
          1.33,
        );
        tl.call(
          () => {
            highlight(true);
            announce(liveText(ctx, step));
          },
          undefined,
          1.33,
        );
      }
      tl.set(flyer, { opacity: 1 }, flyAt);
      tl.to(
        flyer,
        {
          ...flightBetween(spotRect, toRect, ratio),
          duration: 0.6,
          ease: 'power2.inOut',
        },
        flyAt,
      );
      // The slot's own flag is under it, on the same pixels.
      tl.call(fill, undefined, landAt);
      tl.to(flyer, { opacity: 0, duration: 0.12 }, landAt + 0.02);
      tl.call(() => flyer.remove(), undefined, landAt + 0.14);

      const row = targetRow();

      if (row) {
        // The board row opens from the flag to the right.
        tl.fromTo(
          row,
          { clipPath: 'inset(0% 100% 0% 0%)' },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            duration: 0.34,
            ease: 'power3.out',
            immediateRender: false,
          },
          landAt,
        );
        tl.set(row, { clearProps: 'clipPath' });
      }
      tl.call(() => highlight(false), undefined, landAt + 0.22);

      // Out of the pot into the spotlight (0.55 s), the semi-final chip, the
      // half chip, then the flight to the slot (0.6 s) and its landing.
      feel(tl, 0, (speed) => ({ id: 'drawPick', durationMs: 550 / speed }));
      feel(tl, 0.88, () => ({ id: 'drawChip' }));
      if (capHalf && halfChip) feel(tl, 1.33, () => ({ id: 'drawChip' }));
      feel(tl, flyAt, (speed) => ({
        id: 'drawFlight',
        durationMs: 600 / speed,
      }));

      return tl;
    },
    [announce, dom, feel, flagSrcOf, q],
  );

  const finish = useCallback(() => {
    const { current } = stateRef;

    if (current.phase === 'done' || !current.plan) return;

    stopAll();

    let next = current;

    while (next.at < next.plan!.steps.length) {
      next = { ...applyStep(next, next.plan!.steps[next.at]), at: next.at + 1 };
    }

    setState({ ...next, phase: 'done', auto: false });
    announce(copyRef.current.t('liveComplete'));
    playHaptic({ id: 'drawDone' });
  }, [announce, setState, stopAll]);

  const runStepRef = useRef<() => void>(() => undefined);

  const finishStep = useCallback(
    (step: DrawStep) => {
      const { current } = stateRef;
      const { plan } = current;

      if (!plan) return;

      // Hide the pending voter chip before React renders the real one.
      if (step.t === 'preq') {
        const pending = q(`[data-vl="${step.stageId}"] [data-vl-pending]`);

        if (pending) pending.style.display = 'none';
      }

      const next = { ...applyStep(current, step), at: current.at + 1 };

      setState(next);

      if (next.at >= plan.steps.length) {
        finishCall.current = gsap.delayedCall(
          0.6 / DRAW_SPEEDS[next.speedIndex],
          finish,
        );

        return;
      }

      if (next.auto) {
        autoCall.current = gsap.delayedCall(
          0.3 / DRAW_SPEEDS[next.speedIndex],
          () => runStepRef.current(),
        );
      }
    },
    [finish, q, setState],
  );

  const runStep = useCallback(() => {
    // One reveal at a time: a stray auto-play or "Draw next" call while a
    // timeline is still running would start a second flyer for the next step.
    if (timeline.current) return;

    const { current } = stateRef;
    const step = current.plan?.steps[current.at];

    if (!step) {
      finish();

      return;
    }

    const tl = buildStepTimeline(step);

    timeline.current = tl;
    tl.timeScale(DRAW_SPEEDS[current.speedIndex]);
    tl.eventCallback('onComplete', () => {
      if (timeline.current === tl) timeline.current = null;
      finishStep(step);
    });
    tl.play();
  }, [buildStepTimeline, finish, finishStep]);

  runStepRef.current = runStep;

  const start = useCallback(
    (auto: boolean) => {
      if (stateRef.current.phase !== 'ready') return;

      setState({ phase: 'drawing', auto });
      // Let React paint the drawing layout before the first timeline measures it.
      gsap.delayedCall(0.03, () => runStepRef.current());
    },
    [setState],
  );

  const next = useCallback(() => {
    const { current } = stateRef;

    if (current.phase === 'ready') {
      start(false);

      return;
    }
    if (current.phase !== 'drawing') return;

    killAuto();

    if (timeline.current) {
      const tl = timeline.current;

      const jumpedStep = current.plan?.steps[current.at];

      timeline.current = null;
      isJumpingRef.current = true;
      tl.progress(1); // fires onComplete → finishStep
      isJumpingRef.current = false;
      // The reveal's own cues were skipped: the country just lands.
      if (jumpedStep && jumpedStep.t !== 'group') {
        playHaptic({ id: 'drawFlight', durationMs: 80 });
      }
      // finishStep re-arms auto-play after the gap; this call owns the
      // follow-up instead, so the next reveal is scheduled exactly once.
      killAuto();
    }

    if (stateRef.current.phase === 'drawing') {
      // After the state commit, so the re-render lands before the next reveal mutates the DOM.
      gsap.delayedCall(0.03, () => {
        if (stateRef.current.phase === 'drawing') runStepRef.current();
      });
    }
  }, [start]);

  const setAuto = useCallback(
    (auto: boolean) => {
      setState({ auto });
      if (auto) {
        if (!timeline.current && stateRef.current.phase === 'drawing') {
          runStepRef.current();
        }
      } else {
        killAuto();
      }
    },
    [setState],
  );

  const setSpeedIndex = useCallback(
    (speedIndex: number) => {
      setState({ speedIndex });
      timeline.current?.timeScale(DRAW_SPEEDS[speedIndex]);
    },
    [setState],
  );

  const instant = useCallback(() => {
    if (stateRef.current.phase !== 'ready') return;
    setState({ phase: 'drawing', auto: false });
    finish();
  }, [finish, setState]);

  const redraw = useCallback(() => {
    stopAll();
    resolve(newDrawCode());
  }, [resolve, stopAll]);

  const progress = useMemo(() => {
    if (!state.plan) return { done: 0, total: 0 };

    return {
      done: state.plan.steps.slice(0, state.at).filter((s) => s.t !== 'group')
        .length,
      total: state.plan.total,
    };
  }, [state.plan, state.at]);

  return {
    state,
    progress,
    start,
    next,
    finish,
    instant,
    redraw,
    setAuto,
    setSpeedIndex,
    stopAll,
  };
};
