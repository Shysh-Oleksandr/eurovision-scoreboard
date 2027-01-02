import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NO_CHOICES } from '../page/all/rows';

import { keptAssetIds, readAllList, withList, writeAllList } from './allLists';

const store = vi.hoisted(() => ({
  value: undefined as unknown,
  isFull: false,
}));

vi.mock('@/helpers/indexedDB', () => ({
  ASSETS_STORE_NAME: 'appAssets',
  getDB: async () => ({
    get: async () => store.value,
    transaction: () => ({
      store: {
        get: async () => store.value,
        put: async (next: unknown) => {
          if (store.isFull) throw new DOMException('full', 'QuotaExceeded');
          store.value = next;
        },
      },
      done: Promise.resolve(),
    }),
  }),
}));

const list = (photo: string) => ({
  ...NO_CHOICES,
  photos: { GR: { src: `asset:${photo}`, thumb: '' } },
});

beforeEach(() => {
  store.value = undefined;
  store.isFull = false;
  localStorage.clear();
});

describe('the lists on the device', () => {
  it('are found by design and contest', async () => {
    await writeAllList('recap 2025', list('a'));
    await writeAllList('recap 2026', list('b'));

    expect(await readAllList('recap 2025')).toEqual(list('a'));
    expect(await readAllList('song 2025')).toBeNull();
    await writeAllList('recap 2025', null);
    expect(await readAllList('recap 2025')).toBeNull();
  });

  it('a fourth takes the place of the oldest', () => {
    const three = ['a', 'b', 'c'].reduce(
      (lists, key, i) => withList(lists, key, NO_CHOICES, i),
      [] as ReturnType<typeof withList>,
    );

    expect(withList(three, 'd', NO_CHOICES, 3).map((l) => l.key)).toEqual([
      'd',
      'c',
      'b',
    ]);
    // One that's there again isn't a fourth.
    expect(withList(three, 'a', NO_CHOICES, 3).map((l) => l.key)).toEqual([
      'a',
      'c',
      'b',
    ]);
  });

  it('say which photos are theirs, and when one went', async () => {
    for (const key of ['a', 'b', 'c']) {
      // eslint-disable-next-line no-await-in-loop
      expect((await writeAllList(key, list(key))).hasDropped).toBe(false);
    }
    expect((await writeAllList('d', list('d'))).hasDropped).toBe(true);
    // Its own, taken back a moment later, isn't dropped.
    expect((await writeAllList('c', null)).hasDropped).toBe(false);
    await writeAllList('c', list('c'));
    expect((await keptAssetIds()).sort()).toHaveLength(3);
    expect(await keptAssetIds()).toContain('d');
  });

  it('go with everything else when the app is reset', async () => {
    await writeAllList('a', list('a'));
    localStorage.clear();
    expect(await readAllList('a')).toBeNull();
    expect(await keptAssetIds()).toEqual([]);
    await writeAllList('b', list('b'));
    expect(await keptAssetIds()).toEqual(['b']);
  });

  it('a full device, or something else stored there', async () => {
    store.isFull = true;
    expect((await writeAllList('a', list('a'))).isStored).toBe(false);
    localStorage.setItem('graphics-all-lists', '1');
    store.value = [{ key: 'x' }, 'y'];
    expect(await readAllList('x')).toBeNull();
    store.value = 'broken';
    expect(await keptAssetIds()).toEqual([]);
  });
});
