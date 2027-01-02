import type { AllChoices } from '../page/all/rows';

import { ASSETS_STORE_NAME, getDB } from '@/helpers/indexedDB';

/**
 * What a fan set in the lists of "Make all" (docs/graphics-studio.md §16), on
 * this device: per design and contest, the last three. One value in the
 * key → value store every version of the app has, so nothing has to be
 * upgraded for it. The photos are in `graphicsAssets`, like every other one.
 */

const KEY = 'graphics-all-lists';
/**
 * Beside the lists, in localStorage: "Reset the app" empties that, and a list
 * without it is forgotten (docs/USER_DATA_CLEARING.md).
 */
const MARK = 'graphics-all-lists';
const MOST = 3;

export interface KeptList {
  /** The design and the contest. */
  key: string;
  at: number;
  choices: AllChoices;
}

const isKept = (value: unknown): value is KeptList => {
  const { key, choices } = (value ?? {}) as Partial<KeptList>;

  return (
    typeof key === 'string' &&
    !!choices &&
    [choices.off, choices.photos, choices.texts, choices.messages].every(
      (record) => !!record && typeof record === 'object',
    )
  );
};

const isReset = () => {
  try {
    return localStorage.getItem(MARK) === null;
  } catch {
    return false;
  }
};

const mark = () => {
  try {
    localStorage.setItem(MARK, '1');
  } catch {
    // Blocked: then it's never empty either.
  }
};

const listsIn = (value: unknown): KeptList[] =>
  Array.isArray(value) && !isReset() ? value.filter(isKept) : [];

export async function readAllLists(): Promise<KeptList[]> {
  try {
    const db = await getDB();

    return listsIn(await db.get(ASSETS_STORE_NAME, KEY));
  } catch {
    return [];
  }
}

export const readAllList = async (key: string): Promise<AllChoices | null> =>
  (await readAllLists()).find((list) => list.key === key)?.choices ?? null;

/** The lists after one changed: the newest first, the oldest gone. */
export const withList = (
  lists: readonly KeptList[],
  key: string,
  choices: AllChoices | null,
  at: number,
): KeptList[] =>
  [
    ...(choices ? [{ key, at, choices }] : []),
    ...lists.filter((list) => list.key !== key),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, MOST);

/**
 * Keeps a list, or forgets it (null). `isStored` is false where the browser
 * has no room or refuses; `hasDropped` says that an older one went for it, so
 * its photos can go too.
 */
export async function writeAllList(
  key: string,
  choices: AllChoices | null,
): Promise<{ isStored: boolean; hasDropped: boolean }> {
  try {
    const db = await getDB();
    const tx = db.transaction(ASSETS_STORE_NAME, 'readwrite');
    const lists = listsIn(await tx.store.get(KEY));
    const next = withList(lists, key, choices, Date.now());

    await tx.store.put(next, KEY);
    await tx.done;
    mark();

    return {
      isStored: true,
      hasDropped: lists.some(
        (l) => l.key !== key && !next.some((n) => n.key === l.key),
      ),
    };
  } catch {
    return { isStored: false, hasDropped: false };
  }
}

/** Every stored photo a kept list shows. */
export const keptAssetIds = async (): Promise<string[]> =>
  (await readAllLists()).flatMap(({ choices }) =>
    Object.values(choices.photos).flatMap(({ src }) =>
      src.startsWith('asset:') ? [src.slice('asset:'.length)] : [],
    ),
  );
