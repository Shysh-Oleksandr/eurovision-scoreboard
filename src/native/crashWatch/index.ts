/**
 * Crash reports for the apps (docs/native-apps.md §14). A crash of the
 * WebView's renderer, or of the whole app, gives the page no chance to
 * report anything, so each launch keeps a record of its session
 * (`./core.ts`) and the next launch reports a crash to `/errors`, with what
 * the app showed and the last things that changed. On Android,
 * RendererCrashRecovery replaces a dead renderer instead of letting the app
 * crash, and `DouzeDiagnostics.takeLastExit` says how the last launch
 * ended.
 *
 * `localStorage['dp-crash-watch-debug'] = '1'` logs the record's changes and
 * the reports to the console.
 */

import {
  assessPreviousSession,
  buildCrashReport,
  buildRollbackReport,
  canSendReport,
  createSessionTracker,
  deviceKey,
  diedDuringExport,
  endedOnFlipBoard,
  flipBoardCrash,
  nextFlipBoardCrashes,
  NO_LAST_EXIT,
  noteReportSent,
  PAGE_SESSION_KEY,
  parseLastExit,
  queueReport,
  readFlipBoardCrashes,
  readPendingReports,
  readSessionRecord,
  removePendingReport,
  stampReport,
  withSentAt,
  writeFlipBoardCrashes,
  type KeyValueStorage,
  type LastExit,
  type LiveUpdateRollback,
  type SessionContext,
  type SessionLoad,
  type SessionRecord,
  type SessionState,
} from './core';
import { noteCrumb, readIntrosPlayed, setCrumbSink } from './crumbs';

import { raiseExportCapLevel } from '@/graphics/export/exportSize';
import { openOverlayCount } from '@/hooks/useBackHandler';
import { LIVE_BUNDLE_VERSION, liveUpdateBoot } from '@/native/liveUpdate';
import { IS_NATIVE_APP, nativePlatform } from '@/native/platform';
import { noteReviewSetback } from '@/native/review';
import { useSafeLaunchStore } from '@/native/safeLaunch';
import { isOffline, onReconnect } from '@/state/connectivityStore';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { resolveThemeSpecificsForGeneralState } from '@/theme/themeSpecifics';

/** How often the record notes what the app shows, while on screen. */
const SAMPLE_MS = 5000;
/** Reports wait for the launch to settle (and a live-update switch). */
const SEND_DELAY_MS = 5000;

type DouzeDiagnosticsPlugin = {
  takeLastExit(): Promise<unknown>;
};

let started = false;
/** The record of the session before this launch, once started. */
let previousRecord: SessionRecord | null = null;
let sending = false;
let waitingForReconnect = false;

const isDebug = () => {
  try {
    return localStorage.getItem('dp-crash-watch-debug') === '1';
  } catch {
    return false;
  }
};

const debugLog = (...args: unknown[]) => {
  if (isDebug()) console.info('[crash-watch]', ...args);
};

function getStorage(): KeyValueStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Labels of the open dialogs, innermost last. */
function dialogLabels(): string[] {
  return Array.from(
    document.querySelectorAll('[role="dialog"], [role="alertdialog"]'),
  )
    .map((element) => {
      const labelledBy = element.getAttribute('aria-labelledby')?.split(' ')[0];

      return (
        element.getAttribute('aria-label') ||
        (labelledBy && document.getElementById(labelledBy)?.textContent) ||
        element.id ||
        element.tagName.toLowerCase()
      )
        .trim()
        .slice(0, 40);
    })
    .slice(-3);
}

/** `performance.memory` is Chromium's (Android); WebKit has no equivalent. */
function readHeap(): { used: number | null; limit: number | null } {
  const { memory } = performance as {
    memory?: { usedJSHeapSize?: number; jsHeapSizeLimit?: number };
  };
  const toMB = (bytes: number | undefined) =>
    typeof bytes === 'number' ? Math.round(bytes / 1048576) : null;

  return {
    used: toMB(memory?.usedJSHeapSize),
    limit: toMB(memory?.jsHeapSizeLimit),
  };
}

/** What the page keeps alive, and the settings that change what it draws. */
function readLoad(): SessionLoad {
  const { settings, themeYear, customTheme } = useGeneralStore.getState();
  const specifics = resolveThemeSpecificsForGeneralState({
    themeYear,
    customTheme,
  });
  const heap = readHeap();
  const kept = document.querySelectorAll('[data-kept-modal]');
  let animations: number | null = null;

  try {
    animations = document.getAnimations().length;
  } catch {
    // Older WebViews have no document.getAnimations().
  }

  return {
    heapMB: heap.used,
    heapLimitMB: heap.limit,
    images: document.images.length,
    videos: document.getElementsByTagName('video').length,
    animations,
    keptModals: kept.length,
    keptModalsOpen: document.querySelectorAll('[data-kept-modal="open"]')
      .length,
    intros: readIntrosPlayed(),
    dpr: Math.round(window.devicePixelRatio * 100) / 100,
    settings: {
      blur: settings.blurModalBackground,
      winter: settings.winterEffects,
      snowfall: settings.winterSnowfall,
      snowCaps: settings.winterSnowCaps,
      bgVideo: settings.playBackgroundVideos,
      displaySize: settings.displaySize,
      // What the board draws (ticket 11): its animation, the douze overlay,
      // a custom background image, the font faces the page holds.
      boardMode: specifics.boardAnimationMode,
      douze: specifics.douzePointsAnimationMode,
      customBg: !!customTheme?.backgroundImageUrl,
      fonts: document.fonts?.size ?? 0,
      safe: useSafeLaunchStore.getState().mode,
      // What comes up once per voter in a presentation (ticket 17).
      presentation: settings.presentationModeEnabled,
      voteIntro: settings.voteIntro,
      flagParade: settings.flagParade,
      juryReveal: settings.juryPointsReveal,
      resultsSoFar: settings.resultsSoFar,
    },
  };
}

function readContext(): SessionContext {
  const scoreboard = useScoreboardStore.getState();
  const general = useGeneralStore.getState();
  const stage = Array.isArray(scoreboard.eventStages)
    ? scoreboard.eventStages.find(
        (item) => item?.id === scoreboard.currentStageId,
      )
    : undefined;
  const params = Array.from(new URLSearchParams(window.location.search).keys());

  return {
    path:
      window.location.pathname + (params.length ? `?${params.join('&')}` : ''),
    overlays: openOverlayCount(),
    dialogs: dialogLabels(),
    editor: !!document.querySelector('.gfx-editor'),
    stage: stage
      ? `${stage.name} (${stage.votingMode}${stage.isOver ? ', over' : ''})`
      : null,
    winner: !!scoreboard.winnerCountry,
    theme: general.customTheme ? 'custom' : String(general.themeYear),
    domNodes: document.getElementsByTagName('*').length,
    canvases: document.getElementsByTagName('canvas').length,
    load: readLoad(),
  };
}

/** This device's part of a report id (`deviceKey`). */
function thisDevice(): string {
  return deviceKey(
    `${navigator.userAgent}|${window.screen?.width}x${window.screen?.height}|${window.devicePixelRatio}`,
  );
}

function userDetails(): Record<string, unknown> {
  return {
    platform: navigator.platform,
    userAgent: navigator.userAgent,
    language: navigator.language,
    screenWidth: window.innerWidth,
    screenHeight: window.innerHeight,
    appBundle: LIVE_BUNDLE_VERSION || undefined,
    deviceMemoryGB: (navigator as { deviceMemory?: number }).deviceMemory,
    cpuCores: navigator.hardwareConcurrency,
  };
}

/** How the last launch ended, from the native side (Android). */
async function takeLastExit(): Promise<LastExit> {
  try {
    const { Capacitor, registerPlugin } = await import('@capacitor/core');

    // Binaries built before the plugin don't have it.
    if (
      Capacitor.getPlatform() !== 'android' ||
      !Capacitor.isPluginAvailable('DouzeDiagnostics')
    ) {
      return NO_LAST_EXIT;
    }

    const plugin = registerPlugin<DouzeDiagnosticsPlugin>('DouzeDiagnostics');

    return parseLastExit(await plugin.takeLastExit());
  } catch {
    return NO_LAST_EXIT;
  }
}

/**
 * Whether this page load replaces the previous one in the same WebView, and
 * notes this one for the next.
 */
function checkSameWebView(
  previous: SessionRecord | null,
  current: SessionRecord | null,
): boolean {
  try {
    const same =
      !!previous &&
      sessionStorage.getItem(PAGE_SESSION_KEY) === String(previous.startedAt);

    if (current) {
      sessionStorage.setItem(PAGE_SESSION_KEY, String(current.startedAt));
    }

    return same;
  } catch {
    return false;
  }
}

/** Sends the queued reports once the API answers again (one wait at a time). */
function sendOnReconnect(storage: KeyValueStorage) {
  if (waitingForReconnect) return;
  waitingForReconnect = true;

  const stop = onReconnect(() => {
    stop();
    waitingForReconnect = false;
    void sendPendingReports(storage);
  });
}

/**
 * Sends the queued reports. Without a connection they wait for it; any
 * other failure leaves them queued for the next launch.
 */
async function sendPendingReports(storage: KeyValueStorage): Promise<void> {
  if (sending || !readPendingReports(storage).length) return;

  if (isOffline()) {
    sendOnReconnect(storage);

    return;
  }

  sending = true;

  try {
    const { api } = await import('@/api/client');

    for (const pending of readPendingReports(storage)) {
      // Over the daily cap (a crash loop): drop rather than pile up.
      if (!canSendReport(storage, Date.now())) {
        removePendingReport(storage, pending.id);
        continue;
      }

      await api.post('/errors', withSentAt(pending.report, Date.now()));
      removePendingReport(storage, pending.id);
      noteReportSent(storage, Date.now());
      debugLog('sent', pending.report.message);
    }
  } catch (error) {
    // The failure makes the connectivity store check the API, so a lost
    // connection comes back as a reconnect.
    const { isNetworkError } = await import('@/api/client');

    debugLog('send failed', error);
    if (isNetworkError(error)) sendOnReconnect(storage);
  } finally {
    sending = false;
  }
}

async function reportPreviousSession(
  storage: KeyValueStorage,
  previous: SessionRecord | null,
  sameWebView: boolean,
): Promise<void> {
  const exit = await takeLastExit();
  const message = assessPreviousSession(
    previous,
    exit,
    sameWebView,
    LIVE_BUNDLE_VERSION || 'built-in',
  );

  debugLog('previous session', { previous, exit, sameWebView, message });

  if (message) {
    const id = String(previous?.startedAt ?? exit.renderer?.at ?? Date.now());

    queueReport(storage, {
      id,
      report: stampReport(
        buildCrashReport(message, previous, exit, userDetails()),
        `${id}:${thisDevice()}`,
        Date.now(),
      ),
    });
    // Android: only now is it sure that a flip board's session crashed. Kept
    // for the next launch's safe-launch decision (iOS saved its own there).
    if (
      nativePlatform() === 'android' &&
      endedOnFlipBoard(previous, LIVE_BUNDLE_VERSION || 'built-in')
    ) {
      writeFlipBoardCrashes(
        storage,
        nextFlipBoardCrashes(
          readFlipBoardCrashes(storage),
          flipBoardCrash(previous),
        ),
      );
    }
    // A crash: the apps won't ask for a store rating this session.
    noteReviewSetback();
    // It died in an image export: this device's exports go a size smaller.
    if (diedDuringExport(previous)) {
      noteCrumb(`export:cap${raiseExportCapLevel()}`);
    }
  }

  if (!readPendingReports(storage).length) return;

  // A launch that switches to a live update reloads the page: send after.
  await liveUpdateBoot();
  await new Promise((resolve) => window.setTimeout(resolve, SEND_DELAY_MS));
  await sendPendingReports(storage);
}

/**
 * Reports a live update the plugin rolled back (`liveUpdate.ts` calls it
 * once per bundle version), sent like the crash reports: after this
 * launch's live-update check, once online, within the daily cap. Without
 * it, a bundle that fails on users' phones would go unnoticed: the failed
 * page can't report anything itself.
 */
export function reportLiveUpdateRollback(rollback: LiveUpdateRollback): void {
  if (!IS_NATIVE_APP || typeof window === 'undefined') return;

  const storage = getStorage();

  if (!storage) return;

  // Before startCrashWatch() the saved record is still the last session's.
  const previous = started ? previousRecord : readSessionRecord(storage);

  const id = `rollback:${rollback.failedBundle}`;
  const queuedAt = Date.now();

  queueReport(storage, {
    id,
    report: stampReport(
      buildRollbackReport(rollback, previous, userDetails()),
      `${id}:${rollback.downloadedAt ?? queuedAt}:${thisDevice()}`,
      queuedAt,
    ),
  });
  debugLog('rollback', rollback);

  void liveUpdateBoot()
    .then(
      () => new Promise((resolve) => window.setTimeout(resolve, SEND_DELAY_MS)),
    )
    .then(() => sendPendingReports(storage))
    .catch((error) => debugLog('rollback report failed', error));
}

/** Starts this launch's session record (apps only, once per page load). */
export function startCrashWatch(): void {
  if (started || !IS_NATIVE_APP || typeof window === 'undefined') return;
  started = true;

  const storage = getStorage();

  if (!storage) return;

  const tracker = createSessionTracker({
    storage,
    readContext,
    bundle: LIVE_BUNDLE_VERSION || 'built-in',
  });
  const visibility = (): SessionState =>
    document.visibilityState === 'hidden' ? 'hidden' : 'visible';
  const setState = (state: SessionState) => {
    tracker.setState(state);
    debugLog('state', state);
  };
  const previous = tracker.start(visibility());

  previousRecord = previous;
  const sameWebView = checkSameWebView(previous, tracker.current());

  setCrumbSink((label) => {
    tracker.note(label);
    debugLog('crumb', label);
  });

  // A safe relaunch (ticket 11): note it and when the board goes on.
  const safe = useSafeLaunchStore.getState();

  if (safe.reason) {
    tracker.note(`safe:${safe.mode} ${safe.reason}`);
    useSafeLaunchStore.subscribe((state, prev) => {
      if (state.mode !== prev.mode) tracker.note(`safe:${state.mode}`);
    });
  }

  document.addEventListener('visibilitychange', () => setState(visibility()));
  // Unloads (reloads, live-update switches) are clean ends too.
  window.addEventListener('pagehide', () => setState('closed'));
  window.addEventListener('pageshow', () => setState(visibility()));
  // The WebView reports "hidden" seconds after the app leaves the screen
  // (Android); the app's pause comes at once, and also covers sheets and
  // dialogs of the system over the app.
  void import('@capacitor/app')
    .then(async ({ App }) => {
      await App.addListener('pause', () => setState('hidden'));
      await App.addListener('resume', () => setState(visibility()));
    })
    .catch(() => undefined);
  window.setInterval(() => {
    if (document.visibilityState !== 'hidden') tracker.sample();
  }, SAMPLE_MS);
  // A new stage or the winner: note it now, not at the next sample.
  useScoreboardStore.subscribe((state, prev) => {
    if (
      state.currentStageId !== prev.currentStageId ||
      !!state.winnerCountry !== !!prev.winnerCountry
    ) {
      tracker.sample();
      // The new stage's board mounts after this write: read it again once it
      // has, so a death a few seconds later still shows the load.
      window.setTimeout(tracker.sample, 2000);
    }
  });

  void reportPreviousSession(storage, previous, sameWebView).catch((error) =>
    debugLog('report failed', error),
  );
}
