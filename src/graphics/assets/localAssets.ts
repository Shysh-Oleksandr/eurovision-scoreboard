'use client';
import { useEffect, useState } from 'react';

import { ASSET_PREFIX, assetIdFromSrc, isAssetSrc } from '../model/assetRefs';
import { MAX_IMAGE_BYTES } from '../model/presets';
import {
  deleteAsset,
  getAsset,
  newRecordId,
  putAsset,
} from '../storage/designsDb';

import { blobToDataUrl } from '@/helpers/imageDataUrl';

/**
 * Image sources in a design are plain URLs, or one of two conventions:
 *   `asset:<id>`  an image the user uploaded (IndexedDB `graphicsAssets`)
 *   `theme:bg`    the active theme's background image
 * `useResolvedImageSrc` turns either into something an `<img>` can load.
 */

export {
  ASSET_PREFIX,
  assetIdFromSrc,
  CONTEST_LOGO_SRC,
  isAssetSrc,
  THEME_BG_SRC,
} from '../model/assetRefs';

/** Module cache: id → data URL. Seeded on upload so the first paint is sync. */
const cache = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();

export function getCachedAsset(id: string): string | undefined {
  return cache.get(id);
}

export function loadAsset(id: string): Promise<string | null> {
  const hit = cache.get(id);

  if (hit) return Promise.resolve(hit);
  const inflight = pending.get(id);

  if (inflight) return inflight;
  const p = getAsset(id)
    .then((rec) => {
      if (rec) cache.set(id, rec.dataUrl);

      return rec?.dataUrl ?? null;
    })
    .finally(() => pending.delete(id));

  pending.set(id, p);

  return p;
}

export class ImageTooLargeError extends Error {
  constructor(public readonly fileName: string, public readonly size: number) {
    super('image-too-large');
  }
}

/** Store an image; returns the `asset:<id>` source. */
export async function storeImage(image: Blob, name: string): Promise<string> {
  if (image.size > MAX_IMAGE_BYTES) {
    throw new ImageTooLargeError(name, image.size);
  }
  const dataUrl = await blobToDataUrl(image);
  const id = newRecordId('a');

  await putAsset({
    id,
    dataUrl,
    name,
    size: image.size,
    createdAt: Date.now(),
  });
  cache.set(id, dataUrl);

  return `${ASSET_PREFIX}${id}`;
}

/**
 * The same, where a device without room is no reason to refuse: the image is
 * there while the app is open. `isStored` says whether it stays.
 */
export async function holdImage(
  image: Blob,
  name: string,
): Promise<{ src: string; isStored: boolean }> {
  try {
    return { src: await storeImage(image, name), isStored: true };
  } catch (err) {
    if (err instanceof ImageTooLargeError) throw err;
    console.error('Image not stored', err);
    const id = newRecordId('a');

    cache.set(id, await blobToDataUrl(image));

    return { src: `${ASSET_PREFIX}${id}`, isStored: false };
  }
}

/** An uploaded file, stored as it is. */
export const storeUploadedImage = (file: File): Promise<string> =>
  storeImage(file, file.name);

/** Deletes an image nothing can show again. */
export function dropImage(src: string): void {
  if (!isAssetSrc(src)) return;
  const id = assetIdFromSrc(src);

  cache.delete(id);
  deleteAsset(id).catch(() => {
    // The next sweep takes it.
  });
}

/**
 * Resolve an element/fill image source for rendering. Local assets resolve
 * asynchronously the first time (then from the cache); `null` while loading.
 */
export function useLocalAssetUrl(src: string): string | null {
  const isAsset = isAssetSrc(src);
  const id = isAsset ? assetIdFromSrc(src) : '';
  // The one it was loaded for: another source never shows the last one's.
  const [loaded, setLoaded] = useState<{ id: string; url: string } | null>(
    null,
  );

  const url = isAsset
    ? cache.get(id) ?? (loaded?.id === id ? loaded.url : null)
    : src;
  const isMissing = url === null;

  useEffect(() => {
    if (!isMissing) return undefined;
    let cancelled = false;

    loadAsset(id).then((found) => {
      if (!cancelled && found) setLoaded({ id, url: found });
    });

    return () => {
      cancelled = true;
    };
  }, [isMissing, id]);

  return url;
}

export const formatBytes = (bytes: number): string =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.round(bytes / 1024)} KB`;
