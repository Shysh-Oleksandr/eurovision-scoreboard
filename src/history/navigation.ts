import { isHistoryPath } from './route';

/**
 * Moving around History without leaving the page underneath
 * (docs/history.md, .scratch/history/spec.md §3).
 *
 * Inside the app History is a layer over the scoreboard: every History page
 * is a browser history entry made with `pushState`, which Next's router
 * follows (`usePathname` changes) without rendering another route, so the
 * scoreboard and any show in progress stay mounted underneath. Each entry
 * remembers how deep into History it is, so Close can step back over all of
 * them at once and land exactly where History was opened from.
 *
 * Opened straight from a link (the website's /history pages) the same
 * entries are made; Close then goes to the app's main page.
 */

type HistoryState = {
  douzeHistoryDepth?: number;
  /** An entry opened from its edition page: that page's path. */
  douzeEntryOver?: string;
  /** The stage an edition page opens on (On this day's shows). */
  douzeStage?: string;
  /** Opened from a window above History's own layer (a fan's profile). */
  douzeOnTop?: boolean;
} | null;

const stateNow = () => window.history.state as HistoryState;

const depthNow = (): number =>
  isHistoryPath(window.location.pathname)
    ? stateNow()?.douzeHistoryDepth ?? 0
    : 0;

/**
 * Goes to a History page as a new history entry. `over`: the edition page
 * an entry is opened over, so closing the entry can step back to it.
 * `stage`: the stage an edition page opens on.
 */
export const pushHistoryPath = (
  path: string,
  over?: string,
  stage?: string,
  onTop = false,
) => {
  if (path === window.location.pathname) return;
  // Every page opened from there stays above that window.
  const isOnTop = onTop || isHistoryOnTop();

  window.history.pushState(
    {
      douzeHistoryDepth: depthNow() + 1,
      ...(isOnTop ? { douzeOnTop: true } : {}),
      ...(over ? { douzeEntryOver: over } : {}),
      ...(stage ? { douzeStage: stage } : {}),
    },
    '',
    path,
  );
};

/** Whether History covers the window it was opened from (`openHistory`). */
export const isHistoryOnTop = (): boolean =>
  depthNow() > 0 && !!stateNow()?.douzeOnTop;

/** The stage the current edition page was opened on, if one was asked for. */
export const stageAskedFor = (): string | undefined =>
  typeof window === 'undefined' ? undefined : stateNow()?.douzeStage;

/** Swaps the current History page for another (no new entry). */
export const replaceHistoryPath = (path: string) => {
  const over = stateNow()?.douzeEntryOver;

  window.history.replaceState(
    {
      douzeHistoryDepth: depthNow(),
      ...(isHistoryOnTop() ? { douzeOnTop: true } : {}),
      ...(over ? { douzeEntryOver: over } : {}),
    },
    '',
    path,
  );
};

/**
 * Closes an open entry: back to its edition page when the entry was opened
 * over it, else the edition page takes the entry's place.
 */
export const closeHistoryEntry = (editionPath: string) => {
  if (stateNow()?.douzeEntryOver === editionPath) window.history.back();
  else replaceHistoryPath(editionPath);
};

/**
 * Opens History over the app, at the front page or any History path. `onTop`:
 * from a fan's profile, which stays open under it for Back.
 */
export const openHistory = (path = '/history', { onTop = false } = {}) =>
  pushHistoryPath(path, undefined, undefined, onTop);

/**
 * Leaves History for the page it was opened from: back over every History
 * entry. With none to go back over (the app reopened on a History URL), the
 * current entry becomes the main page.
 */
export const closeHistoryLayer = () => {
  const depth = depthNow();

  if (depth > 0) window.history.go(-depth);
  else window.history.replaceState(null, '', '/');
};
