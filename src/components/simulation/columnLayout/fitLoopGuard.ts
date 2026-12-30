/**
 * A brake for layout effects that measure, set state and measure again (the
 * phone board's column fit). Each pass re-renders and commits before the
 * browser paints, so passes that keep feeding each other never let the frame
 * end: React gives up after 50 nested updates (minified error #185) and the
 * app lands on the error page. One report came from an iPhone with a
 * 393 × 267 window (2026-11-15), cause unknown.
 */

/**
 * Passes allowed per frame for one line-up. A normal fit takes at most two
 * per step, three steps, so this only stops a loop, well before React's 50.
 */
export const MAX_FIT_PASSES_PER_FRAME = 16;
/**
 * And for all line-ups together. A Quick result in Pick qualifiers mode runs
 * every stage left on the board within a frame, each with a fit of its own:
 * not a loop, but React counts those passes too.
 */
export const MAX_FRAME_PASSES = 40;

/**
 * `run`: go ahead. `loop`: this line-up used up its passes. `busy`: many
 * line-ups did together, so none of them loops.
 */
export type PassVerdict = 'run' | 'loop' | 'busy';

/**
 * Counts passes in the current frame, per line-up. `spend()` answers whether
 * one more may run; the counts start over at the next animation frame.
 */
export function createFramePassBudget(
  limit = MAX_FIT_PASSES_PER_FRAME,
  frameLimit = MAX_FRAME_PASSES,
  nextFrame: (callback: () => void) => void = (callback) =>
    window.requestAnimationFrame(callback),
) {
  const used = new Map<string, number>();
  let total = 0;
  let resetScheduled = false;

  return {
    spend(lineupKey: string): PassVerdict {
      if (!resetScheduled) {
        resetScheduled = true;
        nextFrame(() => {
          used.clear();
          total = 0;
          resetScheduled = false;
        });
      }

      const passes = (used.get(lineupKey) ?? 0) + 1;

      used.set(lineupKey, passes);
      total += 1;

      if (passes > limit) return 'loop';

      return total > frameLimit ? 'busy' : 'run';
    },
  };
}

/** Times a stopped fit runs again, once the moment that looped has passed. */
export const MAX_FIT_RETRIES = 2;
/** How long after a stop the fit runs again, ms. */
export const FIT_RETRY_MS = 400;

export type StoppedFit = {
  key: string;
  step: number;
  phase: 'rows' | 'names' | 'done';
  rowHeight?: number;
  flagWidth?: number;
  rowGap?: number;
};

/**
 * The layout a stopped fit settles on: the last finished one while it was
 * for the same stage and rows (`lineupKey` starts the fit's key), else the
 * step it was trying at the natural row size. A stop at a stage switch used
 * to keep the previous stage's sizes: a heat's six tall rows' height for a
 * Second Chance of ten (2026-12-28 reports, ticket 13).
 */
export function settleAfterStop(
  fit: StoppedFit,
  lastDone: StoppedFit | null,
  key: string,
  lineupKey: string,
): StoppedFit {
  if (lastDone?.key.startsWith(`${lineupKey}|`)) {
    return { ...lastDone, key, phase: 'done' };
  }

  return { key, step: fit.step, phase: 'done' };
}

/** A fit pass, for the report: when (ms, `performance.now()`) and what. */
export type FitPass = { at: number; label: string };

export function passLabel(fit: StoppedFit, key: string): string {
  return `${fit.phase[0]}${fit.step} ${key}`.slice(0, 60);
}

/**
 * The passes before a stop (newest last) with how long before it each ran,
 * so a report shows the cycle and whether it all happened in one frame:
 * `-12ms r0 SF1|18|…`.
 */
export function describePasses(passes: FitPass[], now: number): string[] {
  return passes.map(({ at, label }) => `${Math.round(at - now)}ms ${label}`);
}

let reported = false;

/**
 * Posts the state a stopped loop was in, once per page load, so the cause
 * can be found. Not a crash: the board keeps its last layout.
 */
export function reportFitLoop(details: Record<string, unknown>): void {
  if (reported) return;
  reported = true;

  void import('@/api/client')
    .then(({ api }) =>
      api.post('/errors', {
        message: 'Board fit loop stopped (phone)',
        userDetails: {
          platform: navigator.platform,
          userAgent: navigator.userAgent,
          language: navigator.language,
          screenWidth: window.innerWidth,
          screenHeight: window.innerHeight,
        },
        generalInfo: {
          ...details,
          // A hidden page gets no frames, so the counts never start over.
          visibility: document.visibilityState,
          visualViewport: window.visualViewport && {
            width: Math.round(window.visualViewport.width),
            height: Math.round(window.visualViewport.height),
            scale: window.visualViewport.scale,
          },
        },
      }),
    )
    .catch(() => {});
}
