/**
 * Sharing and saving files in the native apps (see docs/native-apps.md §6).
 *
 * WKWebView ignores `<a download>`, and Android's WebView has no Web Share
 * API, so the apps write the file to the cache directory
 * (`@capacitor/filesystem`) and open the system share sheet
 * (`@capacitor/share`) on it. On iOS that sheet is also how a file is saved
 * ("Save Image" to Photos, "Save to Files"). Android's sheet has no save
 * action, so saving there goes through the app's own `MediaSaver` plugin
 * (android/…/MediaSaverPlugin.java): images to Pictures/DouzePoints, other
 * files to Download/DouzePoints.
 *
 * Plugins are imported lazily so they stay out of the website's bundle; only
 * call these when `Capacitor.isNativePlatform()`.
 */

import { noteCrumb } from './crashWatch/crumbs';

/** Subfolder of the cache directory; emptied before each new file. */
const EXPORT_DIR = 'exports';

export interface NativeShareFile {
  /** A data URL, or a Blob (read into base64 here). */
  data: string | Blob;
  fileName: string;
  title?: string;
  text?: string;
  url?: string;
}

const blobToBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

const toBase64 = (data: string | Blob): Promise<string> =>
  typeof data === 'string'
    ? Promise.resolve(data.slice(data.indexOf(',') + 1))
    : blobToBase64(data);

/** Both platforms reject a share sheet the user dismisses. */
const isCancel = (error: unknown) =>
  /cancel/i.test(String((error as Error)?.message ?? error));

/** Earlier exports are no longer needed once their sheet has closed. */
async function emptyExports(): Promise<void> {
  const { Directory, Filesystem } = await import('@capacitor/filesystem');

  await Filesystem.rmdir({
    path: EXPORT_DIR,
    directory: Directory.Cache,
    recursive: true,
  }).catch(() => undefined);
}

async function writeExport(fileName: string, data: string): Promise<string> {
  const { Directory, Filesystem } = await import('@capacitor/filesystem');
  const { uri } = await Filesystem.writeFile({
    path: `${EXPORT_DIR}/${safeFileName(fileName)}`,
    data,
    directory: Directory.Cache,
    recursive: true,
  });

  return uri;
}

/** What iOS calls "Save Image". */
const TO_PHOTOS = 'com.apple.UIKit.activity.SaveToCameraRoll';

/** Opens the sheet; null when the user dismissed it, else where it went. */
async function openSheet(options: {
  title?: string;
  text?: string;
  url?: string;
  files: string[];
}): Promise<{ activity?: string } | null> {
  const { Share } = await import('@capacitor/share');

  try {
    noteCrumb('share:sheet');
    const { activityType } = await Share.share(options);

    noteCrumb('share:done');

    return { activity: activityType };
  } catch (error) {
    noteCrumb(isCancel(error) ? 'share:cancelled' : 'share:failed');
    if (isCancel(error)) return null;
    throw error;
  }
}

/**
 * Writes the file to the cache and shares it. Resolves `false` when the user
 * dismissed the sheet; throws on real failures.
 */
export async function shareFileNatively(
  file: NativeShareFile,
): Promise<boolean> {
  await emptyExports();

  const data = await toBase64(file.data);

  // The apps' crash reports: the sheet often hands over to another app.
  noteCrumb(`share:file ${Math.round((data.length * 3) / 4 / 1024)}KB`);

  const sent = await openSheet({
    title: file.title,
    text: file.text,
    url: file.url,
    files: [await writeExport(file.fileName, data)],
  });

  return !!sent;
}

/** One of many files for one sheet, or for the gallery. */
interface NativeFile {
  name: string;
  blob: Blob;
}

const noteMany = (what: string, files: readonly NativeFile[]) =>
  noteCrumb(
    `${what} ${files.length}, ${Math.round(
      files.reduce((sum, { blob }) => sum + blob.size, 0) / 1024 / 1024,
    )}MB`,
  );

/**
 * Many files in one sheet: the folder is emptied once, before the first, and
 * only one file at a time is held as text.
 */
export async function shareFilesNatively(
  files: readonly NativeFile[],
): Promise<'photos' | 'shared' | 'cancelled'> {
  noteMany('share:files', files);
  await emptyExports();
  const uris: string[] = [];

  for (const { name, blob } of files) {
    // eslint-disable-next-line no-await-in-loop
    uris.push(await writeExport(name, await blobToBase64(blob)));
  }

  const sent = await openSheet({ files: uris });

  if (!sent) return 'cancelled';

  return sent.activity === TO_PHOTOS ? 'photos' : 'shared';
}

interface MediaSaverPlugin {
  save(options: {
    data: string;
    fileName: string;
    mimeType: string;
  }): Promise<{ uri: string; folder: string }>;
}

const isUnavailable = (error: unknown) =>
  (error as { code?: string })?.code === 'UNAVAILABLE';

const mimeTypeOf = (data: string | Blob): string =>
  (typeof data === 'string' ? /^data:([^;,]+)/.exec(data)?.[1] : data.type) ||
  'application/octet-stream';

export type NativeSaveResult =
  | { kind: 'saved'; folder: string }
  | { kind: 'shared' }
  | { kind: 'cancelled' };

/**
 * Saves the file: to shared storage on Android 10+, through the share sheet
 * elsewhere (iOS, older Android).
 */
export async function saveFileNatively(
  file: NativeShareFile,
): Promise<NativeSaveResult> {
  const { Capacitor, registerPlugin } = await import('@capacitor/core');

  if (Capacitor.getPlatform() === 'android') {
    const MediaSaver = registerPlugin<MediaSaverPlugin>('MediaSaver');

    try {
      noteCrumb('save:file');

      const { folder } = await MediaSaver.save({
        data: await toBase64(file.data),
        fileName: safeFileName(file.fileName),
        mimeType: mimeTypeOf(file.data),
      });

      return { kind: 'saved', folder };
    } catch (error) {
      // Android 9 and older: no MediaStore without a storage permission.
      if (!isUnavailable(error)) throw error;
    }
  }

  return (await shareFileNatively(file))
    ? { kind: 'shared' }
    : { kind: 'cancelled' };
}

/**
 * Saves files one after the other: to the gallery on Android 10+, all in one
 * share sheet on older ones. Stops at the first that isn't taken, which is
 * what a full phone does: `failed`, with how many are saved.
 */
export async function saveFilesNatively(
  files: readonly NativeFile[],
  {
    onSaved,
    shouldStop,
  }: { onSaved?: (count: number) => void; shouldStop?: () => boolean },
): Promise<
  | {
      kind: 'gallery';
      folder: string;
      saved: number;
      failed: boolean;
      isFull: boolean;
    }
  | { kind: 'shared' }
  | { kind: 'cancelled' }
> {
  const { registerPlugin } = await import('@capacitor/core');
  const MediaSaver = registerPlugin<MediaSaverPlugin>('MediaSaver');
  let saved = 0;
  let folder = '';

  noteMany('save:files', files);
  for (const { name, blob } of files) {
    if (shouldStop?.()) break;
    try {
      // eslint-disable-next-line no-await-in-loop
      ({ folder } = await MediaSaver.save({
        // eslint-disable-next-line no-await-in-loop
        data: await blobToBase64(blob),
        fileName: safeFileName(name),
        mimeType: mimeTypeOf(blob),
      }));
    } catch (error) {
      // Android 9 and older: no MediaStore without a storage permission.
      if (saved === 0 && isUnavailable(error)) {
        // eslint-disable-next-line no-await-in-loop
        const result = await shareFilesNatively(files);

        return { kind: result === 'cancelled' ? result : 'shared' };
      }
      console.error('Save failed:', error);
      noteCrumb(`save:failed after ${saved}`);

      return {
        kind: 'gallery',
        folder,
        saved,
        failed: true,
        // "Could not write the file": seen with a full phone (ENOSPC). A file
        // that couldn't even be created is something else.
        isFull: /write/i.test(String((error as Error)?.message)),
      };
    }
    saved += 1;
    onSaved?.(saved);
  }
  noteCrumb(`save:done ${saved}`);

  return { kind: 'gallery', folder, saved, failed: false, isFull: false };
}

/** Shares a link. Resolves `false` when the user dismissed the sheet. */
export async function shareLinkNatively(
  url: string,
  title?: string,
): Promise<boolean> {
  const { Share } = await import('@capacitor/share');

  try {
    await Share.share({ title, url });

    return true;
  } catch (error) {
    if (isCancel(error)) return false;
    throw error;
  }
}

/** Shares text. Resolves `false` when the user dismissed the sheet. */
export async function shareTextNatively(text: string): Promise<boolean> {
  const { Share } = await import('@capacitor/share');

  try {
    await Share.share({ text });

    return true;
  } catch (error) {
    if (isCancel(error)) return false;
    throw error;
  }
}

/** File names end up in a path: no separators or reserved characters. */
function safeFileName(name: string): string {
  return name.replace(/[/\\?%*:|"<>]+/g, '-').trim() || 'DouzePoints';
}
