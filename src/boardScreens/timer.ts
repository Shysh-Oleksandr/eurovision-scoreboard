/** One timeout at a time that can pause and go on (a presentation's Pause). */
export const createPausableTimer = () => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let endsAt = 0;
  let run: (() => void) | null = null;
  /** What was left when it paused. */
  let pausedMs: number | null = null;

  const clear = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    pausedMs = null;
  };

  const set = (ms: number, next: () => void) => {
    clear();
    run = next;
    endsAt = Date.now() + ms;
    timer = setTimeout(() => {
      timer = null;
      next();
    }, ms);
  };

  return {
    set,
    clear,
    /** It has a time set, or paused. */
    isSet: () => timer !== null || pausedMs !== null,
    pause: () => {
      if (!timer) return;

      const left = Math.max(0, endsAt - Date.now());

      clear();
      pausedMs = left;
    },
    /** Goes on with what was left, at least `minMs`. Not paused: nothing. */
    resume: (minMs: number) => {
      if (pausedMs === null || !run) return;

      set(Math.max(minMs, pausedMs), run);
    },
  };
};
