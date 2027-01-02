/**
 * A brake for layout effects that measure, set state and measure again (the
 * phone board's column fit). Each pass re-renders and commits before the
 * browser paints, so passes that keep feeding each other never let the frame
 * end: React gives up after 50 nested updates (minified error #185) and the
 * app lands on the error page. One report came from an iPhone with a
 * 393 × 267 window (2026-11-15), cause unknown.
 */

/**
 * Passes allowed in a row for one line-up. A normal fit takes at most two
 * per step, three steps, so this only stops a loop.
 */
export const MAX_FIT_PASSES = 16;
/**
 * Passes in one frame, all line-ups together; the rest go on in the next.
 * Settling a loop isn't enough: it sets state too, and when that changes the
 * space the board gets, the fit starts over in the same run of commits until
 * React gives up (three iPhones, 2026-12-30 and 31). React also counts
 * everyone else's commits in that run, so this stays well below its 50.
 */
export const MAX_FRAME_PASSES = 10;

/**
 * `run`: go ahead. `later`: set no state, try again in the next frame.
 * `loop`: this line-up used up its passes, settle. `rest`: it did before and
 * is at it again, set no state and try again after a pause.
 */
export type PassVerdict = 'run' | 'later' | 'loop' | 'rest';

/**
 * Counts passes, per frame and per line-up. `spend()` answers whether one
 * more may run. A line-up's count goes on over the frames it was put off to,
 * and starts over after a frame that put nothing off.
 */
export function createPassBudget(
  limit = MAX_FIT_PASSES,
  frameLimit = MAX_FRAME_PASSES,
  nextFrame: (callback: () => void) => void = (callback) =>
    window.requestAnimationFrame(callback),
) {
  const used = new Map<string, number>();
  let total = 0;
  let putOff = false;
  let isFrameAsked = false;

  const askFrame = () => {
    if (isFrameAsked) return;
    isFrameAsked = true;
    nextFrame(() => {
      isFrameAsked = false;
      total = 0;
      if (putOff) askFrame();
      else used.clear();
      putOff = false;
    });
  };

  return {
    spend(lineupKey: string): PassVerdict {
      askFrame();

      const passes = (used.get(lineupKey) ?? 0) + 1;

      if (passes > limit + 1) return 'rest';
      if (total >= frameLimit) {
        putOff = true;

        return 'later';
      }

      used.set(lineupKey, passes);
      total += 1;

      return passes > limit ? 'loop' : 'run';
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
  flagHeight?: number;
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

/**
 * The newest passes, kept for the crash page too: React's #185 names only
 * the update that crossed its limit.
 */
const trail: FitPass[] = [];
const MAX_TRAIL = 20;

export function noteFitPass(label: string): void {
  trail.push({ at: performance.now(), label });
  if (trail.length > MAX_TRAIL) trail.shift();
}

export const readFitPasses = (): string[] =>
  describePasses(trail, performance.now());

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
