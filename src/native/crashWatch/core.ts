/**
 * The storage and decisions behind the apps' crash reports, kept free of the
 * app's stores and Capacitor so they can be tested (the wiring is in
 * `./index.ts`; docs/native-apps.md §14).
 *
 * Each launch keeps a record of its session in localStorage: whether the app
 * is on screen, what it shows, and the last few things that changed. A
 * session whose record still says "on screen" at the next launch may have
 * crashed, but the record alone can't tell: the WebView reports "hidden"
 * about two seconds after the app leaves the screen, and its localStorage
 * reaches the disk later still, so a swipe-away right after leaving looks
 * the same. A crash is only reported with native evidence:
 *
 * - Android: DouzeDiagnostics says the app was in the foreground when its
 *   process ended, or RendererCrashRecovery recorded a renderer death;
 * - iOS: the same WebView loaded the page again (sessionStorage survived)
 *   without unloading it first, which is Capacitor reloading after the
 *   WebContent process died. Untested on a device.
 */

import type { CreateErrorInput } from '@/api/errors';

export const SESSION_KEY = 'dp:app-session';
export const PENDING_KEY = 'dp:app-crash-reports';
export const SENT_KEY = 'dp:app-crash-sent';
/** The page's session, in sessionStorage: survives reloads, not relaunches. */
export const PAGE_SESSION_KEY = 'dp:app-session-page';

const MAX_CRUMBS = 30;
const MAX_LABEL = 80;
const MAX_PENDING = 3;

/** Reports per device per day; a crash loop must not flood `/errors`. */
export const MAX_SENT_PER_DAY = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

/** `hidden` and `closed` (unloaded) are clean ends; `visible` is not. */
export type SessionState = 'visible' | 'hidden' | 'closed';

/** Seconds since the session started, and what happened. */
export type Crumb = [number, string];

/** What the app showed at the last sample. */
export type SessionContext = {
  /** Path plus the names (not values) of the query parameters. */
  path: string;
  /** Dismissable overlays open: modals, menus, popovers. */
  overlays: number;
  /** Labels of the open `role="dialog"` elements, innermost last. */
  dialogs: string[];
  /** The graphics editor is open. */
  editor: boolean;
  /** The current stage: name, voting mode, whether it's over. */
  stage: string | null;
  winner: boolean;
  theme: string;
  domNodes: number;
  canvases: number;
  /**
   * What the page holds on to, to tell a memory death from the rest (the
   * 2026-12 renderer crashes: ticket 04). Absent in records of older bundles.
   */
  load?: SessionLoad;
};

/** Counts that grow with what the page keeps alive. */
export type SessionLoad = {
  /** `performance.memory` (Chromium: Android only), MB; null elsewhere. */
  heapMB: number | null;
  heapLimitMB: number | null;
  /** `<img>` elements, hidden trees included. */
  images: number;
  videos: number;
  /** Running CSS/Web animations (`document.getAnimations()`). */
  animations: number | null;
  /** Modals kept mounted after a close (`keepMounted`), and the open ones. */
  keptModals: number;
  keptModalsOpen: number;
  /**
   * Title cards drawn since the launch, each on a canvas of its own (ticket
   * 17). Absent in records from before 2027-01-02.
   */
  intros?: number;
  /** Device pixel ratio. */
  dpr: number;
  /** The settings that change what is drawn (see `index.ts`). */
  settings: Record<string, string | number | boolean>;
};

export type SessionRecord = {
  v: 1;
  startedAt: number;
  updatedAt: number;
  /** The live-update bundle, or `built-in`. */
  bundle: string;
  state: SessionState;
  ctx: SessionContext | null;
  peakDomNodes: number;
  /** The highest JS heap sampled, MB (absent before this field existed). */
  peakHeapMB?: number;
  crumbs: Crumb[];
};

/** A renderer death RendererCrashRecovery recorded (Android). */
export type RendererGone = {
  at: number;
  /** Crashed, as opposed to killed by Android to free memory. */
  didCrash: boolean;
  /** 0 waived, 1 bound, 2 important (Android's RENDERER_PRIORITY_*). */
  rendererPriority: number | null;
  /** The app was on screen. */
  visible: boolean;
  /** False once the loop guard gave up and let the app crash. */
  recovered: boolean;
  recentRecoveries: number | null;
};

/** How the previous launch ended, from the native side (Android). */
export type LastExit = {
  /** In the foreground when its process ended; null when unknown. */
  foreground: boolean | null;
  renderer: RendererGone | null;
};

export const NO_LAST_EXIT: LastExit = { foreground: null, renderer: null };

export type PendingReport = { id: string; report: CreateErrorInput };

/** localStorage, or what a test passes instead. */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

// ---------------------------------------------------------------- decisions

/**
 * The report message for how the previous session ended, or null when it
 * ended cleanly or there's no native evidence of a crash. A renderer killed
 * in the background is Android freeing memory, not a crash.
 * `sameWebView`: this page load found the previous one's sessionStorage.
 * `bundle`: this page's live-update bundle. The same WebView on another
 * bundle is a live-update switch (`CapacitorUpdater.set()` reloads the
 * WebView without a `pagehide` the record sees), not a crash: a dead web
 * content process is reloaded into the bundle it was running. Those
 * switches were 316 of the 397 iOS crash reports, 2026-11-17 to 11-29.
 */
export function assessPreviousSession(
  previous: SessionRecord | null,
  exit: LastExit,
  sameWebView: boolean,
  bundle?: string,
): string | null {
  const { renderer } = exit;

  if (renderer && (renderer.didCrash || renderer.visible)) {
    const what = renderer.didCrash ? 'crashed' : 'was killed';
    const where = renderer.visible ? 'on screen' : 'in the background';
    const loop = renderer.recovered ? '' : ' (crash loop)';

    return `App crash: Android renderer ${what} ${where}${loop}`;
  }

  if (previous?.state !== 'visible') return null;
  if (sameWebView) {
    if (bundle !== undefined && previous.bundle !== bundle) return null;

    return 'App crash: web content process ended on screen';
  }
  if (exit.foreground === true) return 'App crash: app ended on screen';

  return null;
}

/** A death this soon after a new stage counts as the stage's board killing the page. */
export const STAGE_ENTRY_DEATH_S = 12;
/** A death this soon after launch, with a stage on, is a relaunch dying too. */
export const LAUNCH_DEATH_S = 6;

/** How a crash ended a stage's start (ticket 11). */
export type StageEntryCrash = 'stage-entry' | 'relaunch';

const sessionSeconds = (record: SessionRecord) =>
  (record.updatedAt - record.startedAt) / 1000;

/**
 * Whether the previous page died while a stage's board was mounting: iOS
 * reports show the web content process ending 2–10 s after the Grand Final
 * starts, and every relaunch, which restores the same board, dying again
 * within its first sample. Read at launch from the record alone (the same
 * evidence as `assessPreviousSession`'s iOS case: the same WebView loaded
 * the page again, on the same bundle), so the board can be held back before
 * it mounts. Null for anything else.
 */
export function stageEntryCrash(
  previous: SessionRecord | null,
  sameWebView: boolean,
  bundle: string,
): StageEntryCrash | null {
  if (
    !previous ||
    previous.state !== 'visible' ||
    !sameWebView ||
    previous.bundle !== bundle
  ) {
    return null;
  }

  const seconds = sessionSeconds(previous);

  if (seconds <= LAUNCH_DEATH_S && previous.ctx?.stage) return 'relaunch';

  for (let index = previous.crumbs.length - 1; index >= 0; index -= 1) {
    const [at, label] = previous.crumbs[index];

    if (!label.startsWith('stage:')) continue;
    // The last stage change took the board away (a stage dialog).
    if (label.startsWith('stage:null')) return null;

    return seconds - at <= STAGE_ENTRY_DEATH_S ? 'stage-entry' : null;
  }

  return null;
}

/** Where the recent crashes on a flip board are kept (`nextFlipBoardCrashes`). */
export const FLIP_CRASHES_KEY = 'dp:flip-board-crashes';
/** Two crashes on a flip board this close together make the next launch lite. */
export const FLIP_CRASH_WINDOW_MS = 30 * 60 * 1000;

/** A crash on a flip board: the session it ended, and when. */
export type FlipBoardCrash = { startedAt: number; at: number };

/**
 * Whether the previous session's record stops with a flip board on screen.
 * That alone doesn't say it crashed: see `diedOnFlipBoard` (iOS) and
 * `isSecondFlipBoardCrash` (Android). Records from before 2026-12-24 have no
 * `boardMode` and never count.
 */
export function endedOnFlipBoard(
  previous: SessionRecord | null,
  bundle: string,
): previous is SessionRecord {
  return (
    !!previous &&
    previous.state === 'visible' &&
    previous.bundle === bundle &&
    !!previous.ctx?.stage &&
    previous.ctx.load?.settings?.boardMode === 'flip'
  );
}

/**
 * Whether the previous page died showing a flip board, with the same iOS
 * evidence as `stageEntryCrash`.
 */
export function diedOnFlipBoard(
  previous: SessionRecord | null,
  sameWebView: boolean,
  bundle: string,
): boolean {
  return sameWebView && endedOnFlipBoard(previous, bundle);
}

/** A session as the list of crashes keeps it. */
export const flipBoardCrash = (previous: SessionRecord): FlipBoardCrash => ({
  startedAt: previous.startedAt,
  at: previous.updatedAt,
});

/**
 * Android's version of the second-crash check. A process death takes the
 * WebView's sessionStorage with it, and the native side's answer (was the app
 * on screen?) comes too late to hold the board back, so the crash just before
 * this launch goes by the record alone. The one before it must have been
 * confirmed natively (`crashWatch/index.ts` saves it then), so swiping the
 * app away right after leaving it, which can look like a crash (the record
 * reaches the disk late), never makes a launch lite by itself. Added
 * 2026-12-30: a Fire tablet died four times on the same board (ticket 10).
 */
export function isSecondFlipBoardCrash(
  confirmed: FlipBoardCrash[],
  previous: SessionRecord | null,
  bundle: string,
): boolean {
  return (
    endedOnFlipBoard(previous, bundle) &&
    nextFlipBoardCrashes(confirmed, flipBoardCrash(previous)).length >= 2
  );
}

/**
 * The crashes on a flip board within the window, this one added once
 * (a reload of the same launch doesn't count it twice). The 2026-12-27
 * iPhone died 30–300 s into the Grand Final, again and again, outside
 * `stageEntryCrash`'s 12 s (ticket 11): its second crash in 30 minutes makes
 * the next launch lite.
 */
export function nextFlipBoardCrashes(
  history: FlipBoardCrash[],
  crash: FlipBoardCrash | null,
): FlipBoardCrash[] {
  if (!crash) return history;

  const kept = history.filter(
    (item) =>
      crash.at - item.at < FLIP_CRASH_WINDOW_MS &&
      item.startedAt !== crash.startedAt,
  );

  return [...kept, crash];
}

/** The saved crashes on a flip board; anything unreadable is none. */
export function readFlipBoardCrashes(
  storage: KeyValueStorage,
): FlipBoardCrash[] {
  const value = readJson(storage, FLIP_CRASHES_KEY);

  return Array.isArray(value)
    ? value.filter(
        (item): item is FlipBoardCrash =>
          isObject(item) &&
          typeof item.startedAt === 'number' &&
          typeof item.at === 'number',
      )
    : [];
}

export function writeFlipBoardCrashes(
  storage: KeyValueStorage,
  crashes: FlipBoardCrash[],
) {
  writeJson(storage, FLIP_CRASHES_KEY, crashes);
}

/** How long an export may run before the death no longer counts as its. */
const EXPORT_DEATH_S = 30;

/**
 * Whether a crashed session died in an image export: its last `export:`
 * crumb (`export:1080x1350@2`) never got its `export:done` or
 * `export:failed`, and came just before the end (ticket 10).
 */
export function diedDuringExport(previous: SessionRecord | null): boolean {
  if (!previous) return false;

  for (let index = previous.crumbs.length - 1; index >= 0; index -= 1) {
    const [at, label] = previous.crumbs[index];

    if (label.startsWith('export:done') || label.startsWith('export:failed')) {
      return false;
    }
    if (label.startsWith('export:')) {
      return sessionSeconds(previous) - at <= EXPORT_DEATH_S;
    }
  }

  return false;
}

const iso = (ms: number) => new Date(ms).toISOString();

/** A session record as it goes into a report. */
function sessionSummary(previous: SessionRecord) {
  return {
    startedAt: iso(previous.startedAt),
    lastSeenAt: iso(previous.updatedAt),
    durationS: Math.round((previous.updatedAt - previous.startedAt) / 1000),
    bundle: previous.bundle,
    state: previous.state,
    context: previous.ctx,
    peakDomNodes: previous.peakDomNodes,
    peakHeapMB: previous.peakHeapMB,
    crumbs: previous.crumbs,
  };
}

/** The `/errors` body for a crash `assessPreviousSession` found. */
export function buildCrashReport(
  message: string,
  previous: SessionRecord | null,
  exit: LastExit,
  userDetails: Record<string, unknown>,
): CreateErrorInput {
  const { renderer } = exit;

  return {
    message,
    userDetails,
    generalInfo: {
      kind: 'app-crash',
      previousSession: previous && sessionSummary(previous),
      foregroundAtExit: exit.foreground,
      renderer: renderer && { ...renderer, at: iso(renderer.at) },
    },
  };
}

/**
 * A short, stable key for this device (FNV-1a of its user agent, screen and
 * pixel ratio): with the session's start time it makes a report id no other
 * device will share.
 */
export function deviceKey(parts: string): string {
  let hash = 0x811c9dc5;

  for (let i = 0; i < parts.length; i += 1) {
    hash ^= parts.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }

  return (hash >>> 0).toString(36);
}

/**
 * The report with the id the backend stores it under once, and when it was
 * queued. A report can be sent more than once: the app that sent it may die
 * before its queue's removal reaches the disk, and then the next launch sends
 * it again (ticket 12: up to four copies). The id comes from the session, so
 * a session queued twice gets the same one too.
 */
export function stampReport(
  report: CreateErrorInput,
  reportId: string,
  queuedAt: number,
): CreateErrorInput {
  return {
    ...report,
    generalInfo: { ...report.generalInfo, reportId, queuedAt: iso(queuedAt) },
  };
}

/** The report as it goes out: when it was sent, to tell late ones apart. */
export function withSentAt(
  report: CreateErrorInput,
  sentAt: number,
): CreateErrorInput {
  return {
    ...report,
    generalInfo: { ...report.generalInfo, sentAt: iso(sentAt) },
  };
}

/** A live update the plugin rolled back: it never confirmed it had started. */
export type LiveUpdateRollback = {
  /** The bundle that was rolled back. */
  failedBundle: string;
  /** When this device downloaded it (ISO), if the plugin says. */
  downloadedAt: string | null;
  /** The bundle the app went back to and runs now (or `built-in`). */
  runningBundle: string;
  platform: string;
  /** The native runtime fingerprint the bundle was published for. */
  runtime: string;
  /** The binary: version (build). */
  appVersion: string | null;
};

/**
 * The `/errors` body for a rolled-back live update. When the last session
 * ran the failed bundle, its record comes along: the bundle's code started
 * but the main view never mounted in time. When it didn't, the bundle never
 * ran at all (a page that didn't load).
 */
export function buildRollbackReport(
  rollback: LiveUpdateRollback,
  previous: SessionRecord | null,
  userDetails: Record<string, unknown>,
): CreateErrorInput {
  const failedBundleRan = previous?.bundle === rollback.failedBundle;

  return {
    message: 'Live update rolled back',
    userDetails,
    generalInfo: {
      kind: 'live-update-rollback',
      ...rollback,
      failedBundleRan,
      previousSession: failedBundleRan ? sessionSummary(previous) : null,
    },
  };
}

/**
 * ` h42 i310 d4100 k3`: JS heap MB, images, DOM nodes, kept-mounted modals.
 * Appended to the crumbs where memory is the question (an overlay opening, a
 * new stage), so the crumbs before a death show how the load grew.
 */
export function loadNote(ctx: SessionContext): string {
  const { load } = ctx;

  if (!load) return '';

  return (
    (load.heapMB === null ? '' : ` h${load.heapMB}`) +
    ` i${load.images} d${ctx.domNodes} k${load.keptModals}`
  );
}

/** What changed between two samples, as crumbs. */
export function contextCrumbs(
  before: SessionContext | null,
  after: SessionContext,
): string[] {
  if (!before) return [];

  const crumbs: string[] = [];

  if (after.path !== before.path) crumbs.push(`path:${after.path}`);
  if (after.overlays !== before.overlays) {
    crumbs.push(`overlays:${after.overlays}${loadNote(after)}`);
  }

  const dialog = after.dialogs[after.dialogs.length - 1];

  if (dialog && dialog !== before.dialogs[before.dialogs.length - 1]) {
    crumbs.push(`dialog:${dialog}`);
  }
  if (after.editor !== before.editor) {
    crumbs.push(after.editor ? 'editor:open' : 'editor:closed');
  }
  if (after.stage !== before.stage) {
    // The name is cut so the load note after it survives the label limit.
    crumbs.push(`stage:${String(after.stage).slice(0, 44)}${loadNote(after)}`);
  }
  if (after.winner && !before.winner) crumbs.push('winner');
  if (after.theme !== before.theme) crumbs.push(`theme:${after.theme}`);

  return crumbs;
}

// ---------------------------------------------------------------- parsing

function readJson(storage: KeyValueStorage, key: string): unknown {
  try {
    const raw = storage.getItem(key);

    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(storage: KeyValueStorage, key: string, value: unknown) {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: this launch goes unrecorded.
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The saved record, or null when there is none or it isn't one. */
export function readSessionRecord(
  storage: KeyValueStorage,
): SessionRecord | null {
  const value = readJson(storage, SESSION_KEY);

  if (
    !isObject(value) ||
    value.v !== 1 ||
    typeof value.startedAt !== 'number' ||
    typeof value.updatedAt !== 'number' ||
    !['visible', 'hidden', 'closed'].includes(value.state as string)
  ) {
    return null;
  }

  return {
    ...(value as SessionRecord),
    crumbs: Array.isArray(value.crumbs) ? (value.crumbs as Crumb[]) : [],
  };
}

/** The plugin's answer; whatever is missing reads as "no evidence". */
export function parseLastExit(result: unknown): LastExit {
  if (!isObject(result)) return NO_LAST_EXIT;

  const event = result.rendererGone;
  const numberOrNull = (value: unknown) =>
    typeof value === 'number' ? value : null;
  const renderer: RendererGone | null =
    isObject(event) && typeof event.at === 'number'
      ? {
          at: event.at,
          didCrash: event.didCrash === true,
          rendererPriority: numberOrNull(event.rendererPriority),
          visible: event.visible === true,
          recovered: event.recovered !== false,
          recentRecoveries: numberOrNull(event.recentRecoveries),
        }
      : null;

  return {
    foreground:
      typeof result.foreground === 'boolean' ? result.foreground : null,
    renderer,
  };
}

// ---------------------------------------------------------------- session

/**
 * `douze:start year2023 flip ×12 in 48s`: a crumb that came 12 times in a
 * row, the first 48 s before the last. `in 0s` is a burst.
 */
export const mergedLabel = (label: string, count: number, seconds: number) =>
  `${label} ×${count} in ${seconds}s`;

/**
 * This launch's record. Every change is written at once: a crash gives no
 * warning, so the record on disk must always be the latest.
 */
export function createSessionTracker({
  storage,
  readContext,
  bundle,
  now = Date.now,
}: {
  storage: KeyValueStorage;
  readContext: () => SessionContext;
  bundle: string;
  now?: () => number;
}) {
  let record: SessionRecord | null = null;
  /** The newest crumb's label, how often it came in a row, and since when. */
  let run = { label: '', count: 0, since: 0 };

  const save = () => {
    if (!record) return;
    record.updatedAt = now();
    writeJson(storage, SESSION_KEY, record);
  };

  /**
   * The same crumb again joins the one before it (`mergedLabel`), at its
   * newest time: a fast show's 12s used to fill all 30 places and push out
   * how the session got there.
   */
  const addCrumb = (rawLabel: string) => {
    if (!record) return;

    const label = rawLabel.slice(0, MAX_LABEL);
    const at = Math.round((now() - record.startedAt) / 1000);

    if (run.count > 0 && run.label === label) {
      run.count += 1;
      record.crumbs[record.crumbs.length - 1] = [
        at,
        mergedLabel(label, run.count, at - run.since),
      ];

      return;
    }

    run = { label, count: 1, since: at };
    record.crumbs.push([at, label]);
    if (record.crumbs.length > MAX_CRUMBS) {
      record.crumbs.splice(0, record.crumbs.length - MAX_CRUMBS);
    }
  };

  /** Reads what the app shows; notes what changed since the last time. */
  const sample = () => {
    if (!record) return;

    let ctx: SessionContext | null = null;

    try {
      ctx = readContext();
    } catch {
      // A broken store must not stop the record.
    }

    if (ctx) {
      contextCrumbs(record.ctx, ctx).forEach(addCrumb);
      record.ctx = ctx;
      record.peakDomNodes = Math.max(record.peakDomNodes, ctx.domNodes);
      if (typeof ctx.load?.heapMB === 'number') {
        record.peakHeapMB = Math.max(record.peakHeapMB ?? 0, ctx.load.heapMB);
      }
    }
    save();
  };

  return {
    /** Starts this launch's record and returns the previous launch's. */
    start(state: SessionState): SessionRecord | null {
      const previous = readSessionRecord(storage);
      const at = now();

      run = { label: '', count: 0, since: 0 };
      record = {
        v: 1,
        startedAt: at,
        updatedAt: at,
        bundle,
        state,
        ctx: null,
        peakDomNodes: 0,
        crumbs: [],
      };
      addCrumb(`start:${state}`);
      sample();

      return previous;
    },
    setState(state: SessionState) {
      if (!record || record.state === state) return;
      record.state = state;
      addCrumb(state);
      // Coming back: the screen may have changed while hidden.
      if (state === 'visible') sample();
      else save();
    },
    sample,
    /** A crumb from outside the samples (`./crumbs.ts`), saved at once. */
    note(label: string) {
      addCrumb(label);
      save();
    },
    current: () => record,
  };
}

// ---------------------------------------------------------------- queue

/** Reports waiting to be sent, oldest first. */
export function readPendingReports(storage: KeyValueStorage): PendingReport[] {
  const value = readJson(storage, PENDING_KEY);

  return Array.isArray(value)
    ? value.filter(
        (item): item is PendingReport =>
          isObject(item) &&
          typeof item.id === 'string' &&
          isObject(item.report),
      )
    : [];
}

/** Queues a report until it's sent; a long offline spell keeps the newest. */
export function queueReport(storage: KeyValueStorage, pending: PendingReport) {
  const queue = readPendingReports(storage).filter(
    (item) => item.id !== pending.id,
  );

  queue.push(pending);
  writeJson(storage, PENDING_KEY, queue.slice(-MAX_PENDING));
}

export function removePendingReport(storage: KeyValueStorage, id: string) {
  writeJson(
    storage,
    PENDING_KEY,
    readPendingReports(storage).filter((item) => item.id !== id),
  );
}

function sentTimes(storage: KeyValueStorage, at: number): number[] {
  const value = readJson(storage, SENT_KEY);

  return Array.isArray(value)
    ? value.filter(
        (time): time is number =>
          typeof time === 'number' && at - time < DAY_MS,
      )
    : [];
}

/** Whether this device may send another report today. */
export function canSendReport(storage: KeyValueStorage, at: number): boolean {
  return sentTimes(storage, at).length < MAX_SENT_PER_DAY;
}

export function noteReportSent(storage: KeyValueStorage, at: number) {
  writeJson(storage, SENT_KEY, [...sentTimes(storage, at), at]);
}
