/* eslint-disable no-console */
import { openDB } from 'idb';

const DB_NAME = 'DouzePoints';

export const ASSETS_STORE_NAME = 'appAssets';
const PRESETS_STORE_NAME = 'presets';

/** Graphics studio drafts (`DesignRecord`, keyed by id) and uploaded images. */
export const GRAPHICS_DESIGNS_STORE_NAME = 'graphicsDesigns';
export const GRAPHICS_ASSETS_STORE_NAME = 'graphicsAssets';

/** Seasons' device copies (`src/seasons/seasonDevice.ts`), keyed by id. */
export const SEASONS_STORE_NAME = 'seasons';
export const SEASON_CONTESTS_STORE_NAME = 'seasonContests';

/** The theme editor's unsaved drafts (`custom-themes/draft/deviceDraft.ts`). */
export const THEME_DRAFTS_STORE_NAME = 'themeDrafts';

export const getDB = async () => {
  return openDB(DB_NAME, 6, {
    upgrade(db, oldVersion) {
      if (oldVersion < 2) {
        if (!db.objectStoreNames.contains(ASSETS_STORE_NAME)) {
          db.createObjectStore(ASSETS_STORE_NAME);
        }
      }

      if (oldVersion < 3) {
        if (!db.objectStoreNames.contains(PRESETS_STORE_NAME)) {
          db.createObjectStore(PRESETS_STORE_NAME, { keyPath: 'id' });
        }
      }

      if (oldVersion < 4) {
        if (!db.objectStoreNames.contains(GRAPHICS_DESIGNS_STORE_NAME)) {
          db.createObjectStore(GRAPHICS_DESIGNS_STORE_NAME, {
            keyPath: 'id',
          });
        }
        if (!db.objectStoreNames.contains(GRAPHICS_ASSETS_STORE_NAME)) {
          db.createObjectStore(GRAPHICS_ASSETS_STORE_NAME, { keyPath: 'id' });
        }
      }

      if (oldVersion < 5) {
        if (!db.objectStoreNames.contains(SEASONS_STORE_NAME)) {
          db.createObjectStore(SEASONS_STORE_NAME, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(SEASON_CONTESTS_STORE_NAME)) {
          const store = db.createObjectStore(SEASON_CONTESTS_STORE_NAME, {
            keyPath: 'id',
          });

          store.createIndex('seasonId', 'seasonId');
        }
      }

      if (oldVersion < 6) {
        if (!db.objectStoreNames.contains(THEME_DRAFTS_STORE_NAME)) {
          db.createObjectStore(THEME_DRAFTS_STORE_NAME, { keyPath: 'key' });
        }
      }
    },
    // A newer version of the app in another tab waits for this one to let go.
    blocking(_current, _blocked, event) {
      (event.target as IDBDatabase).close();
    },
  });
};

/**
 * A value kept on this device in `appAssets` (a plain key → value store):
 * the trivia data's offline copy (`src/trivia/triviaData.ts`). Resolves
 * undefined when there's none or IndexedDB isn't available.
 */
export const readAppAsset = async <T>(key: string): Promise<T | undefined> => {
  try {
    const db = await getDB();

    return (await db.get(ASSETS_STORE_NAME, key)) as T | undefined;
  } catch {
    return undefined;
  }
};

/** Stores a value in `appAssets`; a failure (private mode, quota) is ignored. */
export const writeAppAsset = async (key: string, value: unknown) => {
  try {
    const db = await getDB();

    await db.put(ASSETS_STORE_NAME, value, key);
  } catch {
    // The copy is a convenience: without it the data loads from the network.
  }
};

/** Deletes the `appAssets` values under `prefix`, except the keys in `keep`. */
export const deleteAppAssets = async (prefix: string, keep: Set<string>) => {
  try {
    const db = await getDB();
    const keys = await db.getAllKeys(ASSETS_STORE_NAME);

    await Promise.all(
      keys
        .filter(
          (key): key is string =>
            typeof key === 'string' && key.startsWith(prefix) && !keep.has(key),
        )
        .map((key) => db.delete(ASSETS_STORE_NAME, key)),
    );
  } catch {
    // Left for the next time.
  }
};

/**
 * Removes the image of the retired "custom background image" setting, which
 * lived under this key in `appAssets`.
 */
export const deleteLegacyCustomBgImage = async () => {
  try {
    const db = await getDB();

    await db.delete(ASSETS_STORE_NAME, 'customBgImage');
  } catch (err) {
    console.error(
      'Failed to delete custom background image from IndexedDB',
      err,
    );
  }
};
