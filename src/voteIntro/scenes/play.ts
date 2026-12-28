import type { IntroScene } from './types';

export interface Playback {
  /** Jumps ahead to `seconds` of the scene, and goes on from there to its end. */
  skipTo: (seconds: number) => void;
  time: () => number;
  stop: () => void;
}

/**
 * Plays a scene by the clock on the wall. GSAP's own slows down after a long
 * frame, so on a slow phone the scene fell behind the show, which goes on at
 * its time: the way out began before the name had come in.
 */
export const playScene = (
  { timeline }: IntroScene,
  {
    from = 0,
    speed,
    holdAt,
    onFrame,
    onDone,
  }: {
    from?: number;
    speed: number;
    /** Stays here until `skipTo` goes past it (a card of the flag parade). */
    holdAt?: number;
    /** Before each frame. */
    onFrame?: (seconds: number) => void;
    onDone: () => void;
  },
): Playback => {
  let startedAt = performance.now() - (from * 1000) / speed;
  let frame = 0;
  let end = holdAt ?? Infinity;

  const time = () =>
    Math.min(end, ((performance.now() - startedAt) / 1000) * speed);
  const tick = () => {
    const at = time();

    onFrame?.(at);
    timeline.time(Math.min(at, timeline.duration()));
    if (at >= timeline.duration()) onDone();
    else frame = requestAnimationFrame(tick);
  };

  frame = requestAnimationFrame(tick);

  return {
    time,
    skipTo: (seconds) => {
      const at = time();

      if (seconds > end) end = Infinity;
      if (at < seconds) {
        startedAt = performance.now() - (seconds * 1000) / speed;
      }
    },
    stop: () => cancelAnimationFrame(frame),
  };
};
