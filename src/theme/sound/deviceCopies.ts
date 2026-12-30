import {
  deleteAppAssets,
  readAppAsset,
  writeAppAsset,
} from '@/helpers/indexedDB';
import { IS_NATIVE_APP } from '@/native/platform';

/*
 * The apps keep the effects of the themes they've shown, so a show without a
 * connection still has them (docs/sound-library.md §6). The website relies on
 * the browser's cache.
 */

const PREFIX = 'themeSound:';
const INDEX_KEY = 'themeSoundIndex';
const MAX_BYTES = 60 * 1024 * 1024;

/** URL → bytes and when it was last used. */
type Index = Record<string, { bytes: number; usedAt: number }>;

/** Writes one after another: several sounds arrive at once. */
let queue: Promise<void> = Promise.resolve();

const updateIndex = (change: (index: Index) => void) => {
  queue = queue.then(async () => {
    const index = (await readAppAsset<Index>(INDEX_KEY)) ?? {};

    change(index);

    // Longest unused first, until the rest fits.
    let total = Object.values(index).reduce((sum, { bytes }) => sum + bytes, 0);

    Object.entries(index)
      .sort(([, a], [, b]) => a.usedAt - b.usedAt)
      .forEach(([url, { bytes }]) => {
        if (total <= MAX_BYTES) return;
        delete index[url];
        total -= bytes;
      });

    await writeAppAsset(INDEX_KEY, index);
    await deleteAppAssets(
      PREFIX,
      new Set(Object.keys(index).map((url) => PREFIX + url)),
    );
  });

  return queue;
};

export const readSoundCopy = async (url: string): Promise<Blob | undefined> => {
  if (!IS_NATIVE_APP) return undefined;

  // Bytes, not a Blob: WebKit has lost Blobs kept in IndexedDB.
  const copy = await readAppAsset<{ data: ArrayBuffer; type: string }>(
    PREFIX + url,
  );

  if (!copy?.data) return undefined;

  void updateIndex((index) => {
    index[url] = { bytes: copy.data.byteLength, usedAt: Date.now() };
  });

  return new Blob([copy.data], { type: copy.type });
};

export const keepSoundCopy = async (url: string, blob: Blob) => {
  if (!IS_NATIVE_APP) return;

  const data = await blob.arrayBuffer();

  await writeAppAsset(PREFIX + url, { data, type: blob.type });
  await updateIndex((index) => {
    index[url] = { bytes: data.byteLength, usedAt: Date.now() };
  });
};

/** Taken away everywhere (the file is gone): the device forgets it too. */
export const dropSoundCopy = (url: string) => {
  if (!IS_NATIVE_APP) return Promise.resolve();

  return updateIndex((index) => {
    delete index[url];
  });
};
