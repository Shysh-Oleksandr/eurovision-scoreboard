import { describe, expect, it } from 'vitest';

import {
  assessPreviousSession,
  buildCrashReport,
  buildRollbackReport,
  canSendReport,
  contextCrumbs,
  deviceKey,
  diedDuringExport,
  diedOnFlipBoard,
  endedOnFlipBoard,
  isSecondFlipBoardCrash,
  FLIP_CRASHES_KEY,
  nextFlipBoardCrashes,
  readFlipBoardCrashes,
  writeFlipBoardCrashes,
  loadNote,
  createSessionTracker,
  MAX_SENT_PER_DAY,
  NO_LAST_EXIT,
  noteReportSent,
  parseLastExit,
  PENDING_KEY,
  queueReport,
  readPendingReports,
  readSessionRecord,
  removePendingReport,
  SESSION_KEY,
  stageEntryCrash,
  stampReport,
  withSentAt,
  type KeyValueStorage,
  type LastExit,
  type LiveUpdateRollback,
  type RendererGone,
  type SessionContext,
  type SessionRecord,
} from './core';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: KeyValueStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };

  return { storage, data };
}

const context = (overrides: Partial<SessionContext> = {}): SessionContext => ({
  path: '/',
  overlays: 0,
  dialogs: [],
  editor: false,
  stage: null,
  winner: false,
  theme: '2026',
  domNodes: 1000,
  canvases: 0,
  ...overrides,
});

const record = (overrides: Partial<SessionRecord> = {}): SessionRecord => ({
  v: 1,
  startedAt: 1_000_000,
  updatedAt: 1_060_000,
  bundle: 'built-in',
  state: 'visible',
  ctx: context(),
  peakDomNodes: 1000,
  crumbs: [],
  ...overrides,
});

const renderer = (overrides: Partial<RendererGone> = {}): RendererGone => ({
  at: 1_060_000,
  didCrash: true,
  rendererPriority: 2,
  visible: true,
  recovered: true,
  recentRecoveries: 0,
  ...overrides,
});

const exit = (overrides: Partial<LastExit> = {}): LastExit => ({
  ...NO_LAST_EXIT,
  ...overrides,
});

describe('assessPreviousSession', () => {
  it('reports a session that ended on screen while the app was in front', () => {
    expect(
      assessPreviousSession(record(), exit({ foreground: true }), false),
    ).toBe('App crash: app ended on screen');
  });

  it('needs native evidence for a session that ended on screen', () => {
    // The page's record lags: a swipe-away right after leaving looks the same.
    expect(
      assessPreviousSession(record(), exit({ foreground: false }), false),
    ).toBeNull();
    // iOS, or a binary without the plugin.
    expect(assessPreviousSession(record(), NO_LAST_EXIT, false)).toBeNull();
  });

  it('reports a page the same WebView loaded again without unloading it', () => {
    expect(assessPreviousSession(record(), NO_LAST_EXIT, true)).toBe(
      'App crash: web content process ended on screen',
    );
  });

  it('ignores a reload into another bundle (a live-update switch)', () => {
    const previous = record({
      bundle: '20261114.184129',
      updatedAt: 1_000_000,
    });

    expect(
      assessPreviousSession(previous, NO_LAST_EXIT, true, '20261117.133153'),
    ).toBeNull();
    // The same bundle again is the web content process dying.
    expect(
      assessPreviousSession(previous, NO_LAST_EXIT, true, '20261114.184129'),
    ).toBe('App crash: web content process ended on screen');
  });

  it('still reports an Android renderer crash across a switch', () => {
    expect(
      assessPreviousSession(
        record({ bundle: 'a' }),
        exit({ renderer: renderer() }),
        true,
        'b',
      ),
    ).toBe('App crash: Android renderer crashed on screen');
  });

  it('ignores sessions that went to the background or unloaded', () => {
    const foreground = exit({ foreground: true });

    expect(
      assessPreviousSession(record({ state: 'hidden' }), foreground, true),
    ).toBeNull();
    expect(
      assessPreviousSession(record({ state: 'closed' }), foreground, true),
    ).toBeNull();
    expect(assessPreviousSession(null, foreground, false)).toBeNull();
  });

  it('names a renderer death the app recovered from', () => {
    expect(
      assessPreviousSession(record(), exit({ renderer: renderer() }), false),
    ).toBe('App crash: Android renderer crashed on screen');
    expect(
      assessPreviousSession(
        record({ state: 'hidden' }),
        exit({ renderer: renderer({ visible: false }) }),
        false,
      ),
    ).toBe('App crash: Android renderer crashed in the background');
    expect(
      assessPreviousSession(
        record(),
        exit({ renderer: renderer({ didCrash: false }) }),
        false,
      ),
    ).toBe('App crash: Android renderer was killed on screen');
  });

  it('flags the crash loop the native guard let through', () => {
    expect(
      assessPreviousSession(
        record(),
        exit({ foreground: true, renderer: renderer({ recovered: false }) }),
        false,
      ),
    ).toBe('App crash: Android renderer crashed on screen (crash loop)');
  });

  it('ignores a renderer Android killed in the background', () => {
    expect(
      assessPreviousSession(
        record({ state: 'hidden' }),
        exit({ renderer: renderer({ didCrash: false, visible: false }) }),
        false,
      ),
    ).toBeNull();
  });
});

describe('buildCrashReport', () => {
  it('carries the session and how it ended', () => {
    const report = buildCrashReport(
      'App crash: Android renderer crashed on screen',
      record({ crumbs: [[0, 'start:visible']] }),
      exit({ foreground: false, renderer: renderer() }),
      { platform: 'Linux' },
    );

    expect(report.message).toBe(
      'App crash: Android renderer crashed on screen',
    );
    expect(report.userDetails).toEqual({ platform: 'Linux' });
    expect(report.generalInfo).toMatchObject({
      kind: 'app-crash',
      previousSession: {
        durationS: 60,
        bundle: 'built-in',
        crumbs: [[0, 'start:visible']],
        lastSeenAt: new Date(1_060_000).toISOString(),
      },
      foregroundAtExit: false,
      renderer: { didCrash: true, at: new Date(1_060_000).toISOString() },
    });
  });
});

describe('buildRollbackReport', () => {
  const rollback: LiveUpdateRollback = {
    failedBundle: '20261118.171120',
    downloadedAt: '2026-11-18T17:34:53.143Z',
    runningBundle: 'built-in',
    platform: 'android',
    runtime: 'be43745f2e9d268c',
    appVersion: '1.3 (3)',
  };

  it('carries the session that ran the failed bundle', () => {
    const report = buildRollbackReport(
      rollback,
      record({ bundle: '20261118.171120', crumbs: [[0, 'start:visible']] }),
      { platform: 'Linux' },
    );

    expect(report.message).toBe('Live update rolled back');
    expect(report.userDetails).toEqual({ platform: 'Linux' });
    expect(report.generalInfo).toMatchObject({
      kind: 'live-update-rollback',
      failedBundle: '20261118.171120',
      runningBundle: 'built-in',
      appVersion: '1.3 (3)',
      failedBundleRan: true,
      previousSession: {
        bundle: '20261118.171120',
        crumbs: [[0, 'start:visible']],
      },
    });
  });

  it('says the bundle never ran when the last session was another bundle', () => {
    const report = buildRollbackReport(rollback, record(), {});

    expect(report.generalInfo).toMatchObject({
      failedBundleRan: false,
      previousSession: null,
    });
  });

  it('copes with no session record at all', () => {
    expect(buildRollbackReport(rollback, null, {}).generalInfo).toMatchObject({
      failedBundleRan: false,
      previousSession: null,
    });
  });
});

describe('contextCrumbs', () => {
  it('notes what changed', () => {
    expect(
      contextCrumbs(
        context(),
        context({
          path: '/?contest',
          overlays: 1,
          dialogs: ['Event setup'],
          editor: true,
          stage: 'Final (televote)',
          winner: true,
          theme: 'custom',
        }),
      ),
    ).toEqual([
      'path:/?contest',
      'overlays:1',
      'dialog:Event setup',
      'editor:open',
      'stage:Final (televote)',
      'winner',
      'theme:custom',
    ]);
  });

  it('adds the load to the overlay and stage crumbs', () => {
    const load = {
      heapMB: 42,
      heapLimitMB: 512,
      images: 310,
      videos: 0,
      animations: 5,
      keptModals: 3,
      keptModalsOpen: 1,
      dpr: 2.75,
      settings: {},
    };
    const longStage =
      'Grand Final with a very long custom name (JURY_AND_TELEVOTE, over)';

    expect(
      contextCrumbs(
        context(),
        context({ overlays: 2, stage: longStage, domNodes: 4100, load }),
      ),
    ).toEqual([
      'overlays:2 h42 i310 d4100 k3',
      `stage:${longStage.slice(0, 44)} h42 i310 d4100 k3`,
    ]);
    // Without a heap reading (WebKit) the note leaves it out.
    expect(
      loadNote(context({ domNodes: 900, load: { ...load, heapMB: null } })),
    ).toBe(' i310 d900 k3');
    expect(loadNote(context())).toBe('');
  });

  it('notes nothing on the first sample or without changes', () => {
    expect(contextCrumbs(null, context())).toEqual([]);
    expect(contextCrumbs(context(), context({ domNodes: 5000 }))).toEqual([]);
  });
});

describe('createSessionTracker', () => {
  it('returns the previous record and writes the new one at once', () => {
    const { storage, data } = memoryStorage({
      [SESSION_KEY]: JSON.stringify(record()),
    });
    let now = 2_000_000;
    const tracker = createSessionTracker({
      storage,
      readContext: () => context(),
      bundle: '20261113120000',
      now: () => now,
    });

    expect(tracker.start('visible')).toEqual(record());

    const saved = JSON.parse(data.get(SESSION_KEY)!);

    expect(saved).toMatchObject({
      startedAt: 2_000_000,
      state: 'visible',
      bundle: '20261113120000',
      ctx: context(),
      crumbs: [[0, 'start:visible']],
    });

    now += 12_000;
    tracker.setState('hidden');
    expect(readSessionRecord(storage)).toMatchObject({
      state: 'hidden',
      updatedAt: 2_012_000,
      crumbs: [
        [0, 'start:visible'],
        [12, 'hidden'],
      ],
    });
  });

  it('samples the screen, keeps the DOM peak and the newest crumbs', () => {
    const { storage } = memoryStorage();
    let ctx = context();
    const tracker = createSessionTracker({
      storage,
      readContext: () => ctx,
      bundle: 'built-in',
    });

    tracker.start('visible');

    for (let index = 0; index < 40; index += 1) {
      ctx = context({ overlays: index % 2, domNodes: 1000 + index });
      tracker.sample();
    }

    const saved = readSessionRecord(storage)!;

    expect(saved.crumbs).toHaveLength(30);
    expect(saved.crumbs[29][1]).toBe('overlays:1');
    expect(saved.peakDomNodes).toBe(1039);
  });

  it('merges a crumb that repeats, so a fast show keeps its history', () => {
    const { storage } = memoryStorage();
    let now = 1_000_000;
    const tracker = createSessionTracker({
      storage,
      readContext: () => context(),
      bundle: 'built-in',
      now: () => now,
    });

    tracker.start('visible');
    tracker.note('board:entered');

    for (let index = 0; index < 40; index += 1) {
      tracker.note('douze:start year2023 flip');
      now += 1000;
    }
    tracker.note('board:entered');
    tracker.note('douze:start year2023 flip');

    expect(readSessionRecord(storage)!.crumbs).toEqual([
      [0, 'start:visible'],
      [0, 'board:entered'],
      [39, 'douze:start year2023 flip ×40 in 39s'],
      [40, 'board:entered'],
      [40, 'douze:start year2023 flip'],
    ]);
  });

  it('keeps the highest heap reading', () => {
    const { storage, data } = memoryStorage();
    const load = (heapMB: number | null) => ({
      heapMB,
      heapLimitMB: null,
      images: 0,
      videos: 0,
      animations: null,
      keptModals: 0,
      keptModalsOpen: 0,
      dpr: 1,
      settings: {},
    });
    let heap: number | null = 80;
    const tracker = createSessionTracker({
      storage,
      readContext: () => context({ load: load(heap) }),
      bundle: 'built-in',
    });

    tracker.start('visible');
    heap = 120;
    tracker.sample();
    heap = 60;
    tracker.sample();
    heap = null;
    tracker.sample();

    expect(JSON.parse(data.get(SESSION_KEY) as string).peakHeapMB).toBe(120);
  });

  it('keeps recording when the context throws', () => {
    const { storage } = memoryStorage();
    const tracker = createSessionTracker({
      storage,
      readContext: () => {
        throw new Error('broken store');
      },
      bundle: 'built-in',
    });

    expect(tracker.start('visible')).toBeNull();
    tracker.setState('closed');
    expect(readSessionRecord(storage)).toMatchObject({
      state: 'closed',
      ctx: null,
    });
  });

  it('saves a crumb noted from outside at once', () => {
    const { storage } = memoryStorage();
    let now = 3_000_000;
    const tracker = createSessionTracker({
      storage,
      readContext: () => context(),
      bundle: 'built-in',
      now: () => now,
    });

    tracker.start('visible');
    now += 7_000;
    tracker.note('share:sheet');
    expect(readSessionRecord(storage)).toMatchObject({
      updatedAt: 3_007_000,
      crumbs: [
        [0, 'start:visible'],
        [7, 'share:sheet'],
      ],
    });
  });

  it('ignores a malformed saved record', () => {
    const { storage } = memoryStorage({ [SESSION_KEY]: '{"v":1}' });

    expect(readSessionRecord(storage)).toBeNull();
    expect(
      readSessionRecord(memoryStorage({ [SESSION_KEY]: 'nope' }).storage),
    ).toBeNull();
  });
});

describe('parseLastExit', () => {
  it('reads the plugin answer', () => {
    expect(
      parseLastExit({
        foreground: true,
        rendererGone: {
          at: 5,
          didCrash: true,
          rendererPriority: 2,
          visible: true,
          recovered: true,
          recentRecoveries: 1,
        },
      }),
    ).toEqual({
      foreground: true,
      renderer: {
        at: 5,
        didCrash: true,
        rendererPriority: 2,
        visible: true,
        recovered: true,
        recentRecoveries: 1,
      },
    });
  });

  it('reads what is missing as no evidence', () => {
    expect(parseLastExit({})).toEqual(NO_LAST_EXIT);
    expect(parseLastExit(undefined)).toEqual(NO_LAST_EXIT);
    expect(
      parseLastExit({ foreground: 'yes', rendererGone: { didCrash: true } }),
    ).toEqual(NO_LAST_EXIT);
  });
});

describe('report queue', () => {
  const pending = (id: string) => ({ id, report: { message: id } });

  it('keeps the three newest reports until they are sent', () => {
    const { storage } = memoryStorage();

    ['a', 'b', 'c', 'd'].forEach((id) => queueReport(storage, pending(id)));
    queueReport(storage, pending('c'));
    expect(readPendingReports(storage).map((item) => item.id)).toEqual([
      'b',
      'd',
      'c',
    ]);

    removePendingReport(storage, 'd');
    expect(readPendingReports(storage).map((item) => item.id)).toEqual([
      'b',
      'c',
    ]);
  });

  it('survives a malformed queue', () => {
    const { storage } = memoryStorage({ [PENDING_KEY]: '[1,{"id":2}]' });

    expect(readPendingReports(storage)).toEqual([]);
  });

  it('caps reports per device per day', () => {
    const { storage } = memoryStorage();
    const day = 24 * 60 * 60 * 1000;

    for (let index = 0; index < MAX_SENT_PER_DAY; index += 1) {
      expect(canSendReport(storage, index)).toBe(true);
      noteReportSent(storage, index);
    }
    expect(canSendReport(storage, MAX_SENT_PER_DAY)).toBe(false);
    expect(canSendReport(storage, day + 1)).toBe(true);
  });
});

describe('stageEntryCrash', () => {
  // The 12-21 iPhone: the Grand Final started at 288 s, the last sample came
  // 2 s later, and the 5 s one never did.
  const entry = record({
    startedAt: 0,
    updatedAt: 290_000,
    ctx: context({ stage: 'Grand Final (JURY_AND_TELEVOTE)' }),
    crumbs: [
      [270, 'dialog:Grand Final'],
      [288, 'overlays:0 i29 d772 k0'],
      [288, 'stage:Grand Final (JURY_AND_TELEVOTE) i29 d772 k0'],
    ],
  });

  it('finds a death seconds after a stage started', () => {
    expect(stageEntryCrash(entry, true, 'built-in')).toBe('stage-entry');
  });

  it('finds a relaunch dying before its first sample', () => {
    const relaunch = record({
      startedAt: 0,
      updatedAt: 0,
      ctx: context({ stage: 'Grand Final (JURY_AND_TELEVOTE)', domNodes: 87 }),
      crumbs: [[0, 'start:visible']],
    });

    expect(stageEntryCrash(relaunch, true, 'built-in')).toBe('relaunch');
    // A launch death with no stage on isn't the board.
    expect(
      stageEntryCrash({ ...relaunch, ctx: context() }, true, 'built-in'),
    ).toBe(null);
  });

  it('needs the crash evidence: same WebView, same bundle, still on screen', () => {
    expect(stageEntryCrash(entry, false, 'built-in')).toBe(null);
    expect(stageEntryCrash(entry, true, '20261224.120000')).toBe(null);
    expect(
      stageEntryCrash({ ...entry, state: 'hidden' }, true, 'built-in'),
    ).toBe(null);
    expect(stageEntryCrash(null, true, 'built-in')).toBe(null);
  });

  it('ignores deaths long after the stage started, or away from the board', () => {
    expect(
      stageEntryCrash({ ...entry, updatedAt: 400_000 }, true, 'built-in'),
    ).toBe(null);
    expect(
      stageEntryCrash(
        {
          ...entry,
          crumbs: [...entry.crumbs, [289, 'stage:null i29 d772 k0']],
        },
        true,
        'built-in',
      ),
    ).toBe(null);
  });
});

describe('diedDuringExport', () => {
  const crashed = (crumbs: [number, string][], seconds = 1240) =>
    record({ startedAt: 0, updatedAt: seconds * 1000, crumbs });

  it('finds an export that never finished', () => {
    expect(
      diedDuringExport(
        crashed([
          [1240, 'dialog:Export'],
          [1240, 'export:1080x1350@2'],
        ]),
      ),
    ).toBe(true);
    // A crumb after the export (an overlay) doesn't clear it.
    expect(
      diedDuringExport(
        crashed(
          [
            [1597, 'export:1080x1350@2'],
            [1597, 'overlays:4'],
          ],
          1597,
        ),
      ),
    ).toBe(true);
  });

  it('ignores finished, failed and old exports', () => {
    expect(
      diedDuringExport(
        crashed(
          [
            [100, 'export:800x800@2'],
            [101, 'export:done 1600x1600 435KB 618ms'],
            [102, 'save:file'],
          ],
          102,
        ),
      ),
    ).toBe(false);
    expect(
      diedDuringExport(
        crashed(
          [
            [100, 'export:800x800@2'],
            [101, 'export:failed'],
          ],
          101,
        ),
      ),
    ).toBe(false);
    expect(diedDuringExport(crashed([[100, 'export:800x800@2']], 600))).toBe(
      false,
    );
    expect(diedDuringExport(null)).toBe(false);
  });
});

describe('report ids', () => {
  it('gives a device a stable key of its own', () => {
    const a = deviceKey('Mozilla/5.0 (iPhone)|390x844|3');

    expect(a).toBe(deviceKey('Mozilla/5.0 (iPhone)|390x844|3'));
    expect(a).not.toBe(deviceKey('Mozilla/5.0 (iPhone)|393x852|3'));
    expect(a).toMatch(/^[0-9a-z]+$/);
  });

  it('stamps the id and times without touching the rest', () => {
    const report = {
      message: 'App crash: app ended on screen',
      generalInfo: { kind: 'app-crash', foregroundAtExit: true },
    };
    const stamped = stampReport(report, '1000000:abc', 0);
    const sent = withSentAt(stamped, 60_000);

    expect(sent).toEqual({
      message: 'App crash: app ended on screen',
      generalInfo: {
        kind: 'app-crash',
        foregroundAtExit: true,
        reportId: '1000000:abc',
        queuedAt: '1970-01-01T00:00:00.000Z',
        sentAt: '1970-01-01T00:01:00.000Z',
      },
    });
    expect(report.generalInfo).not.toHaveProperty('reportId');
  });
});

describe('crashes on a flip board', () => {
  const flipLoad = (boardMode: string) => ({
    heapMB: null,
    heapLimitMB: null,
    images: 0,
    videos: 0,
    animations: 0,
    keptModals: 0,
    keptModalsOpen: 0,
    dpr: 3,
    settings: { boardMode },
  });
  // The 2026-12-27 iPhone: 64 s into the Grand Final, on a flip board.
  const crashed = record({
    startedAt: 0,
    updatedAt: 280_000,
    ctx: context({
      stage: 'Grand Final (JURY_AND_TELEVOTE)',
      load: flipLoad('flip'),
    }),
  });

  it('finds a crash on a flip board', () => {
    expect(diedOnFlipBoard(crashed, true, 'built-in')).toBe(true);
  });

  it('needs a stage, the flip board and the crash evidence', () => {
    expect(
      diedOnFlipBoard(
        { ...crashed, ctx: { ...crashed.ctx!, load: flipLoad('teleport') } },
        true,
        'built-in',
      ),
    ).toBe(false);
    expect(
      diedOnFlipBoard(
        { ...crashed, ctx: { ...crashed.ctx!, stage: null } },
        true,
        'built-in',
      ),
    ).toBe(false);
    // Records from before the field existed.
    expect(
      diedOnFlipBoard(
        { ...crashed, ctx: { ...crashed.ctx!, load: undefined } },
        true,
        'built-in',
      ),
    ).toBe(false);
    expect(diedOnFlipBoard(crashed, false, 'built-in')).toBe(false);
    expect(
      diedOnFlipBoard({ ...crashed, state: 'hidden' }, true, 'built-in'),
    ).toBe(false);
  });

  it("takes Android's record only after a confirmed crash", () => {
    const minute = 60_000;
    // The 2026-12-28 Fire tablet: 33 s, on the board it was relaunched into.
    const second = {
      ...crashed,
      startedAt: 5 * minute,
      updatedAt: 5 * minute + 33_000,
    };
    const first = { startedAt: 0, at: 4 * minute };

    // No sessionStorage evidence there, just the record.
    expect(endedOnFlipBoard(second, 'built-in')).toBe(true);
    expect(isSecondFlipBoardCrash([], second, 'built-in')).toBe(false);
    expect(isSecondFlipBoardCrash([first], second, 'built-in')).toBe(true);
    // The same session, confirmed before a reload: still one crash.
    expect(
      isSecondFlipBoardCrash(
        [{ startedAt: second.startedAt, at: second.updatedAt }],
        second,
        'built-in',
      ),
    ).toBe(false);
    // Long ago, a clean end, or another bundle.
    expect(
      isSecondFlipBoardCrash(
        [first],
        { ...second, updatedAt: 40 * minute },
        'built-in',
      ),
    ).toBe(false);
    expect(
      isSecondFlipBoardCrash(
        [first],
        { ...second, state: 'hidden' },
        'built-in',
      ),
    ).toBe(false);
    expect(isSecondFlipBoardCrash([first], second, '20261230.1')).toBe(false);
    expect(isSecondFlipBoardCrash([first], null, 'built-in')).toBe(false);
  });

  it('keeps the crashes of the last 30 minutes, each once', () => {
    const minute = 60_000;
    const first = { startedAt: 1, at: 10 * minute };
    const second = { startedAt: 2, at: 25 * minute };

    expect(nextFlipBoardCrashes([], first)).toEqual([first]);
    expect(nextFlipBoardCrashes([first], second)).toEqual([first, second]);
    // A reload of the same launch: counted once.
    expect(nextFlipBoardCrashes([first], first)).toEqual([first]);
    // Over 30 minutes apart: the old one drops.
    expect(
      nextFlipBoardCrashes([first], { startedAt: 3, at: 41 * minute }),
    ).toEqual([{ startedAt: 3, at: 41 * minute }]);
    expect(nextFlipBoardCrashes([first], null)).toEqual([first]);
  });

  it('saves and reads them back, ignoring anything broken', () => {
    const { storage } = memoryStorage();

    writeFlipBoardCrashes(storage, [{ startedAt: 1, at: 2 }]);
    expect(readFlipBoardCrashes(storage)).toEqual([{ startedAt: 1, at: 2 }]);
    expect(
      readFlipBoardCrashes(
        memoryStorage({ [FLIP_CRASHES_KEY]: '[{"startedAt":1},3,"x"]' })
          .storage,
      ),
    ).toEqual([]);
  });
});
