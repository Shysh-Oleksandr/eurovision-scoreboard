import { isDirty, type ThemeDraft } from './model';

import { getDB, THEME_DRAFTS_STORE_NAME } from '@/helpers/indexedDB';

/*
 * Themes with unsaved changes, kept on this device (IndexedDB
 * `themeDrafts`): one per theme and one for a new one, each under its
 * account. A convenience: anything that goes wrong only means there's no
 * draft; docs/theme-editor.md.
 */

export const DRAFT_DAYS = 30;
/** Another tab with an older version of the app can block the database. */
const READ_TIMEOUT_MS = 1000;
const VERSION = 1;

/** A picked file as bytes: a `File` may point at one that's gone later. */
interface StoredFile {
  name: string;
  blob: Blob;
}

export interface DeviceDraft {
  key: string;
  userId: string;
  version: number;
  writtenAt: number;
  /** The theme it was made from: another save since is worth saying. */
  start: ThemeDraft;
  draft: ThemeDraft;
  /** Picked files by where they belong: `image`, `sound:douzePoints`. */
  files: Record<string, StoredFile>;
  /** A picked video isn't kept. */
  hasLostVideo: boolean;
}

/** What a draft belongs to: a theme's id, `remix:<id>` or `new`. */
export const draftKey = (userId: string, subject: string) =>
  `${userId}:${subject}`;

const copies = new WeakMap<File, Promise<StoredFile>>();

/** Read once per file, however often the draft is written. */
const copyOf = (file: File): Promise<StoredFile> => {
  let copy = copies.get(file);

  if (!copy) {
    copy = file.arrayBuffer().then((bytes) => ({
      name: file.name,
      blob: new Blob([bytes], { type: file.type }),
    }));
    copies.set(file, copy);
    // Read again next time.
    copy.catch(() => copies.delete(file));
  }

  return copy;
};

/** The draft without its files, which go beside it. */
const withoutFiles = (draft: ThemeDraft, start: ThemeDraft) => {
  const files: Record<string, File> = {};
  const backgrounds = { ...draft.backgrounds };
  const sounds = { ...draft.sounds };

  (['image', 'portrait'] as const).forEach((slot) => {
    const { file } = backgrounds[slot];

    if (file) {
      files[slot] = file;
      backgrounds[slot] = { url: '', file: null };
    }
  });

  const hasLostVideo = !!backgrounds.video.file;

  // The theme's own video again: without a link a save would remove it.
  if (hasLostVideo) {
    backgrounds.video = { url: start.backgrounds.video.url, file: null };
  }

  (Object.keys(sounds) as (keyof typeof sounds)[]).forEach((moment) => {
    const slot = sounds[moment];

    if (slot?.file) {
      files[`sound:${moment}`] = slot.file;
      sounds[moment] = { ...slot, file: undefined };
    }
  });

  return { draft: { ...draft, backgrounds, sounds }, files, hasLostVideo };
};

export const toDeviceDraft = async (
  userId: string,
  subject: string,
  draft: ThemeDraft,
  start: ThemeDraft,
): Promise<DeviceDraft> => {
  const { files, ...stored } = withoutFiles(draft, start);

  return {
    key: draftKey(userId, subject),
    userId,
    version: VERSION,
    writtenAt: Date.now(),
    start: withoutFiles(start, start).draft,
    ...stored,
    files: Object.fromEntries(
      await Promise.all(
        Object.entries(files).map(async ([slot, file]) => [
          slot,
          await copyOf(file),
        ]),
      ),
    ),
  };
};

/** The draft with its files back; what it doesn't know is the theme's. */
export const fromDeviceDraft = (
  { draft, files }: DeviceDraft,
  fresh: ThemeDraft,
): ThemeDraft => {
  const backgrounds = { ...fresh.backgrounds, ...draft.backgrounds };
  const sounds = { ...draft.sounds };

  Object.entries(files).forEach(([slot, { name, blob }]) => {
    const file = new File([blob], name, { type: blob.type });

    if (slot === 'image' || slot === 'portrait') {
      backgrounds[slot] = { url: '', file };

      return;
    }

    const moment = slot.slice('sound:'.length) as keyof typeof sounds;

    sounds[moment] = { ...sounds[moment], url: '', file };
  });

  return {
    ...fresh,
    ...draft,
    options: { ...fresh.options, ...draft.options },
    backgrounds,
    sounds,
  };
};

/** The theme was saved elsewhere after the draft was started. */
export const isThemeChangedSince = (
  { start }: DeviceDraft,
  fresh: ThemeDraft,
) =>
  isDirty(
    {
      ...fresh,
      ...start,
      // An option the editor got since isn't a change.
      options: { ...fresh.options, ...start.options },
    },
    fresh,
  );

const isExpired = ({ writtenAt }: DeviceDraft) =>
  Date.now() - writtenAt > DRAFT_DAYS * 86_400_000;

export const readDeviceDraft = async (
  userId: string,
  subject: string,
): Promise<DeviceDraft | null> => {
  const read = async () => {
    const stored = (await (
      await getDB()
    ).get(THEME_DRAFTS_STORE_NAME, draftKey(userId, subject))) as
      | DeviceDraft
      | undefined;

    return stored?.version === VERSION && !isExpired(stored) ? stored : null;
  };

  try {
    return await Promise.race([
      read(),
      new Promise<null>((resolve) => {
        setTimeout(() => resolve(null), READ_TIMEOUT_MS);
      }),
    ]);
  } catch {
    return null;
  }
};

/** False when the device didn't take it (full, a private window). */
export const writeDeviceDraft = async (
  draft: DeviceDraft,
): Promise<boolean> => {
  try {
    await (await getDB()).put(THEME_DRAFTS_STORE_NAME, draft);

    return true;
  } catch {
    return false;
  }
};

const deleteWhere = async (isGone: (draft: DeviceDraft) => boolean) => {
  try {
    const db = await getDB();
    const drafts = (await db.getAll(THEME_DRAFTS_STORE_NAME)) as DeviceDraft[];

    await Promise.all(
      drafts
        .filter(isGone)
        .map(({ key }) => db.delete(THEME_DRAFTS_STORE_NAME, key)),
    );
  } catch {
    // Left for the next time.
  }
};

export const deleteDeviceDraft = async (userId: string, subject: string) => {
  try {
    await (
      await getDB()
    ).delete(THEME_DRAFTS_STORE_NAME, draftKey(userId, subject));
  } catch {
    // It expires.
  }
};

/** Drafts nobody came back to. */
export const deleteOldDeviceDrafts = () => deleteWhere(isExpired);

/** The account is gone. */
export const deleteAccountDeviceDrafts = (userId: string) =>
  deleteWhere((draft) => draft.userId === userId);
