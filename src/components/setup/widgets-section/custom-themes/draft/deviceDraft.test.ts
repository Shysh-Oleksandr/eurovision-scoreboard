import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  deleteAccountDeviceDrafts,
  deleteOldDeviceDrafts,
  type DeviceDraft,
  draftKey,
  fromDeviceDraft,
  isThemeChangedSince,
  readDeviceDraft,
  toDeviceDraft,
  writeDeviceDraft,
} from './deviceDraft';
import { createDraftKeeper } from './draftKeeper';
import { draftFromTheme, isDirty, type ThemeDraft } from './model';
import { createThemeDraftStore } from './store';

const { rows, state } = vi.hoisted(() => ({
  rows: new Map<string, unknown>(),
  state: { isBroken: false },
}));

vi.mock('@/helpers/indexedDB', () => ({
  THEME_DRAFTS_STORE_NAME: 'themeDrafts',
  getDB: async () => {
    if (state.isBroken) throw new Error('No storage');

    return {
      get: async (_: string, key: string) => rows.get(key),
      getAll: async () => [...rows.values()],
      put: async (_: string, row: { key: string }) =>
        void rows.set(row.key, structuredClone({ ...row, files: {} })),
      delete: async (_: string, key: string) => void rows.delete(key),
    };
  },
}));

// jsdom has no Blob.arrayBuffer.
Blob.prototype.arrayBuffer ??= function read(this: Blob) {
  return new Promise((resolve) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.readAsArrayBuffer(this);
  });
};

const start = () => draftFromTheme(null, 'new', '2026');
const file = (name: string, type: string) => new File([name], name, { type });
const image = file('bg.png', 'image/png');
const sound = file('douze.mp3', 'audio/mpeg');
const changed = (): ThemeDraft => {
  const draft = start();

  return {
    ...draft,
    name: 'Neon Nights',
    overrides: { 'countryItem.juryBg': '#ff0066' },
    backgrounds: { ...draft.backgrounds, image: { url: '', file: image } },
    sounds: { douzePoints: { url: '', file: sound, delayMs: 300 } },
  };
};

beforeEach(() => {
  rows.clear();
  state.isBroken = false;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a draft on the device', () => {
  it('comes back with every change and its picked files', async () => {
    const draft = changed();
    const back = fromDeviceDraft(
      await toDeviceDraft('me', 'new', draft, start()),
      start(),
    );

    expect(back.backgrounds.image.file).toMatchObject({
      name: 'bg.png',
      type: 'image/png',
      size: image.size,
    });
    expect(back.sounds.douzePoints).toMatchObject({ url: '', delayMs: 300 });
    expect(back.sounds.douzePoints?.file?.name).toBe('douze.mp3');
    expect({
      ...back,
      backgrounds: draft.backgrounds,
      sounds: draft.sounds,
    }).toEqual(draft);
  });

  it("leaves a picked video out and keeps the theme's own", async () => {
    const own = start();

    own.backgrounds.video = { url: 'https://x.test/own.mp4', file: null };

    const stored = await toDeviceDraft(
      'me',
      't1',
      {
        ...own,
        backgrounds: {
          ...own.backgrounds,
          video: { url: '', file: file('new.mp4', 'video/mp4') },
        },
      },
      own,
    );

    expect(stored.hasLostVideo).toBe(true);
    expect(fromDeviceDraft(stored, own).backgrounds.video).toEqual({
      url: 'https://x.test/own.mp4',
      file: null,
    });
  });

  it('tells a theme that was saved elsewhere since', async () => {
    const stored = await toDeviceDraft('me', 't1', changed(), start());

    expect(isThemeChangedSince(stored, start())).toBe(false);
    expect(isThemeChangedSince(stored, { ...start(), hue: 12 })).toBe(true);
  });

  it("doesn't take an option added since for a change", async () => {
    const stored = await toDeviceDraft('me', 't1', changed(), start());
    const before = structuredClone(stored);

    Reflect.deleteProperty(before.start.options, 'rowsTogether');
    expect(isThemeChangedSince(before, start())).toBe(false);
    expect(isThemeChangedSince(before, { ...start(), hue: 12 })).toBe(true);
  });

  it("isn't read by another account, nor after 30 days", async () => {
    const stored = await toDeviceDraft('me', 'new', changed(), start());

    await writeDeviceDraft(stored);
    expect(await readDeviceDraft('me', 'new')).not.toBeNull();
    expect(await readDeviceDraft('other', 'new')).toBeNull();

    await writeDeviceDraft({
      ...stored,
      writtenAt: Date.now() - 31 * 86_400_000,
    });
    expect(await readDeviceDraft('me', 'new')).toBeNull();
    await deleteOldDeviceDrafts();
    expect(rows.size).toBe(0);
  });

  it('goes with its account, and only with it', async () => {
    await writeDeviceDraft(
      await toDeviceDraft('me', 'new', changed(), start()),
    );
    await writeDeviceDraft(
      await toDeviceDraft('other', 'new', changed(), start()),
    );
    await deleteAccountDeviceDrafts('me');

    expect([...rows.keys()]).toEqual([draftKey('other', 'new')]);
  });

  it('is only missing when the device has no storage', async () => {
    state.isBroken = true;

    expect(await readDeviceDraft('me', 'new')).toBeNull();
    expect(
      await writeDeviceDraft(
        await toDeviceDraft('me', 'new', changed(), start()),
      ),
    ).toBe(false);
    await expect(deleteOldDeviceDrafts()).resolves.toBeUndefined();
  });
});

describe('the keeper', () => {
  const nameOf = (subject: string) =>
    (rows.get(draftKey('me', subject)) as DeviceDraft | undefined)?.draft.name;

  it('writes a second after the last change', async () => {
    vi.useFakeTimers();
    const store = createThemeDraftStore(start());
    const keeper = createDraftKeeper(store, 'me', 'new');

    store.getState().edit((d) => ({ ...d, name: 'A' }));
    await vi.advanceTimersByTimeAsync(700);
    store.getState().edit((d) => ({ ...d, name: 'B' }));
    await vi.advanceTimersByTimeAsync(700);
    expect(rows.size).toBe(0);
    await vi.advanceTimersByTimeAsync(400);
    expect(nameOf('new')).toBe('B');
    keeper.close();
  });

  it('takes the draft away once nothing differs', async () => {
    const store = createThemeDraftStore(start());
    const keeper = createDraftKeeper(store, 'me', 'new');

    store.getState().edit((d) => ({ ...d, name: 'A' }));
    await keeper.flush();
    expect(rows.size).toBe(1);
    store.getState().undo();
    expect(isDirty(store.getState().draft, store.getState().start)).toBe(false);
    await keeper.flush();
    expect(rows.size).toBe(0);
    keeper.close();
  });

  it('never brings back a discarded draft', async () => {
    const store = createThemeDraftStore(start());
    const keeper = createDraftKeeper(store, 'me', 'new');

    store.getState().edit((d) => ({ ...d, name: 'A' }));
    void keeper.flush();
    await keeper.discard();
    store.getState().edit((d) => ({ ...d, name: 'B' }));
    await keeper.flush();
    keeper.close();
    expect(rows.size).toBe(0);
  });

  it('moves to the theme a half-done save made', async () => {
    const store = createThemeDraftStore(start());
    const keeper = createDraftKeeper(store, 'me', 'new');

    store.getState().edit((d) => ({ ...d, name: 'A' }));
    await keeper.flush();
    keeper.moveTo('t9');
    await keeper.flush();
    expect([...rows.keys()]).toEqual([draftKey('me', 't9')]);
    keeper.close();
  });
});
