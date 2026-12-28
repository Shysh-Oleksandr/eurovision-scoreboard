import { useEffect, useState } from 'react';

import type { DraftLogo } from './model';

import {
  deleteAppAssets,
  readAppAsset,
  writeAppAsset,
} from '@/helpers/indexedDB';

/**
 * Logo images that aren't uploaded yet, as data URLs in IndexedDB
 * (`appAssets`): too big for the persisted stores, which only keep the key
 * (`DraftLogo`).
 */
const PREFIX = 'contestLogo:';

/** Kept in memory too, so a picked logo shows at once. */
const cache = new Map<string, string>();

/** Keeps an image; `inUse` are the drafts whose images must stay. */
export const putDraftImage = async (
  dataUrl: string,
  inUse: Array<DraftLogo | null | undefined>,
): Promise<string> => {
  const key = `${PREFIX}${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  cache.set(key, dataUrl);
  const keep = new Set([key]);

  inUse.forEach((draft) => {
    if (draft?.kind === 'image') keep.add(draft.key);
  });
  [...cache.keys()].forEach((k) => {
    if (!keep.has(k)) cache.delete(k);
  });
  await writeAppAsset(key, dataUrl);
  // Images no draft points at any more.
  await deleteAppAssets(PREFIX, keep);

  return key;
};

/** Null when it's gone (site data cleared, or it never got stored). */
export const readDraftImage = async (key: string): Promise<string | null> => {
  const cached = cache.get(key);

  if (cached) return cached;
  const stored = await readAppAsset<string>(key);

  if (stored) cache.set(key, stored);

  return stored ?? null;
};

/** The image's data URL; undefined while it's read, null when it's gone. */
export const useDraftImage = (
  key: string | null,
): string | null | undefined => {
  const [read, setRead] = useState<{ key: string; url: string | null }>();

  useEffect(() => {
    if (!key || cache.has(key)) return undefined;
    let cancelled = false;

    void readDraftImage(key).then((url) => {
      if (!cancelled) setRead({ key, url });
    });

    return () => {
      cancelled = true;
    };
  }, [key]);

  if (!key) return null;

  return cache.get(key) ?? (read?.key === key ? read.url : undefined);
};
