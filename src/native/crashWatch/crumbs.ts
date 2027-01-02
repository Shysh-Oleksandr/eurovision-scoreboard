/**
 * Crumbs from anywhere in the app for the apps' crash reports
 * (docs/native-apps.md §14), for steps the five-second samples can't see:
 * an image export, the system share sheet. Held back (the newest few) until
 * the crash watch starts, never sent on the website, and free of imports,
 * so any module can call it without pulling the crash watch into its bundle.
 */

let sink: ((label: string) => void) | null = null;

/**
 * Crumbs from before the sink exists (the crash watch starts after the first
 * render, and a relaunch can mount the board first): the newest few, handed
 * over when it does. The website never sets a sink, hence the cap.
 */
const early: string[] = [];
const MAX_EARLY = 10;

/** Notes something that just happened, e.g. `share:sheet`. */
export function noteCrumb(label: string): void {
  try {
    if (sink) {
      sink(label);
    } else {
      early.push(label);
      if (early.length > MAX_EARLY) early.shift();
    }
  } catch {
    // A crumb must never break what it describes.
  }
}

/** Notes that the screen has been drawn: a crumb two frames from now. */
export function notePainted(label: string): void {
  requestAnimationFrame(() => requestAnimationFrame(() => noteCrumb(label)));
}

let introsPlayed = 0;

/**
 * Counts a title card (the intro before a vote, a card of the flag parade)
 * for the report's load. Not a crumb: between a show's 12s, one per voter
 * would push out everything else.
 */
export function noteIntroPlayed(): void {
  introsPlayed += 1;
}

export const readIntrosPlayed = (): number => introsPlayed;

/** Where crumbs go: this launch's session record (`./index.ts`). */
export function setCrumbSink(next: ((label: string) => void) | null): void {
  sink = next;
  if (next) early.splice(0).forEach(noteCrumb);
}
