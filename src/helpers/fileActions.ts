import { storedZip } from './storedZip';

import { detectDevicePlatform } from '@/components/appPromo/appPromoPolicy';
import { IS_NATIVE_APP } from '@/native/platform';

/**
 * Saving and sharing generated files (share images, stats, design backups)
 * and links, on the website and in the native apps. The apps have no
 * downloads and (on Android) no Web Share API: sharing opens the system share
 * sheet, and saving writes to shared storage on Android or opens the sheet
 * on iOS, whose sheet offers saving (`src/native/nativeShare.ts`). Callers
 * confirm a `saved` result with the `common.savedTo` toast.
 */

/**
 * `saved`: written to the device's shared storage (Android app), `folder`
 * says where. `shared`: the share sheet was used (iOS app).
 */
export type SaveFileResult =
  | { kind: 'downloaded' }
  | { kind: 'saved'; folder: string }
  | { kind: 'shared' }
  | { kind: 'cancelled' };
export type ShareResult = 'shared' | 'cancelled' | 'unsupported';
export type ShareLinkResult = ShareResult | 'copied';

const nativeShare = () => import('@/native/nativeShare');

/** True inside the iOS/Android shell (not `yarn dev:native` in a browser). */
async function isNativeShell(): Promise<boolean> {
  if (!IS_NATIVE_APP) return false;
  const { Capacitor } = await import('@capacitor/core');

  return Capacitor.isNativePlatform();
}

const dataToBlob = async (data: string | Blob): Promise<Blob> =>
  typeof data === 'string' ? (await fetch(data)).blob() : data;

/**
 * Downloads the file on the website; in the apps, saves it to shared storage
 * (Android) or opens the share sheet (iOS). `data` is a data URL or a Blob.
 * Throws when the native save or share fails.
 */
export async function saveFile(
  data: string | Blob,
  fileName: string,
): Promise<SaveFileResult> {
  if (await isNativeShell()) {
    return (await nativeShare()).saveFileNatively({
      data,
      fileName,
      title: fileName,
    });
  }

  const href = typeof data === 'string' ? data : URL.createObjectURL(data);
  const link = document.createElement('a');

  link.download = fileName;
  link.href = href;
  link.click();
  if (typeof data !== 'string') {
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  return { kind: 'downloaded' };
}

/** Shares a file (with optional text and link) through the share sheet. */
export async function shareFile(options: {
  data: string | Blob;
  fileName: string;
  title?: string;
  text?: string;
  url?: string;
}): Promise<ShareResult> {
  if (await isNativeShell()) {
    return (await (await nativeShare()).shareFileNatively(options))
      ? 'shared'
      : 'cancelled';
  }

  const blob = await dataToBlob(options.data);
  const file = new File([blob], options.fileName, {
    type: blob.type || 'image/png',
  });
  const shareData: ShareData = {
    title: options.title,
    text: options.text,
    url: options.url,
    files: [file],
  };

  if (!navigator.canShare?.(shareData)) return 'unsupported';
  try {
    await navigator.share(shareData);

    return 'shared';
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') return 'cancelled';
    throw error;
  }
}

/**
 * Shares a link through the share sheet, or copies it where there is none
 * (desktop browsers).
 */
export async function shareLink(
  url: string,
  title?: string,
): Promise<ShareLinkResult> {
  if (await isNativeShell()) {
    return (await (await nativeShare()).shareLinkNatively(url, title))
      ? 'shared'
      : 'cancelled';
  }

  const shareData: ShareData = { title, url };

  if (navigator.canShare?.(shareData)) {
    try {
      await navigator.share(shareData);

      return 'shared';
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') return 'cancelled';
      throw error;
    }
  }
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(url);

    return 'copied';
  }

  return 'unsupported';
}

/**
 * Shares text through the share sheet, or copies it where there is none
 * (desktop browsers). Trivia's result.
 */
export async function shareText(text: string): Promise<ShareLinkResult> {
  if (await isNativeShell()) {
    return (await (await nativeShare()).shareTextNatively(text))
      ? 'shared'
      : 'cancelled';
  }

  // Phones' browsers have a share sheet; desktops copy instead.
  if (navigator.canShare?.({ text })) {
    try {
      await navigator.share({ text });

      return 'shared';
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') return 'cancelled';
      throw error;
    }
  }
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text);

    return 'copied';
  }

  return 'unsupported';
}

/**
 * Copies text, in the apps too: a WebView may not offer the clipboard API,
 * and a clipboard plugin would need a store build. Call it from a tap.
 */
export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);

      return;
    } catch {
      // Refused (a WebView without the permission): the old way.
    }
  }

  const field = document.createElement('textarea');

  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();

  const copied = document.execCommand('copy');

  field.remove();
  if (!copied) throw new Error('Copy was refused');
}

/** One of many files saved together. */
export interface SavedFile {
  name: string;
  blob: Blob;
  /** CRC-32, for the zip: worked out when the file was made. */
  crc: number;
}

/**
 * How many files at once are saved here: a computer gets one zip, an iPhone's
 * or iPad's share sheet takes them all ("Save 26 Images"), Android's gallery
 * gets one after the other, and its browsers download them one by one.
 */
export type SaveManyWay = 'zip' | 'sheet' | 'gallery' | 'downloads';

const asFiles = (files: readonly SavedFile[]) =>
  files.map(({ name, blob }) => new File([blob], name, { type: blob.type }));

export async function saveManyWay(
  files: readonly SavedFile[],
): Promise<SaveManyWay> {
  if (await isNativeShell()) {
    const { Capacitor } = await import('@capacitor/core');

    return Capacitor.getPlatform() === 'android' ? 'gallery' : 'sheet';
  }
  const platform = detectDevicePlatform(
    navigator.userAgent,
    navigator.maxTouchPoints,
  );

  if (platform === 'android') return 'downloads';

  return platform === 'ios' && navigator.canShare?.({ files: asFiles(files) })
    ? 'sheet'
    : 'zip';
}

/**
 * `saved` of them are where they belong; fewer than asked for when it was
 * stopped, or when the phone wouldn't take more (`failed`; `isFull` when it
 * has no room).
 */
export type SaveManyResult =
  | { kind: 'zip'; fileName: string }
  | { kind: 'downloaded'; saved: number }
  | {
      kind: 'gallery';
      folder: string;
      saved: number;
      failed: boolean;
      isFull: boolean;
    }
  /** `toPhotos`: iOS says they went to Photos; elsewhere nobody knows. */
  | { kind: 'shared'; toPhotos?: boolean }
  | { kind: 'cancelled' };

/** Between two downloads: browsers drop the ones that come too fast. */
const DOWNLOAD_GAP_MS = 350;

/**
 * Saves many files together. Call it from a press: a browser opens no share
 * sheet without one. Throws when nothing could be saved.
 */
export async function saveFiles(
  files: readonly SavedFile[],
  {
    zipName,
    onSaved,
    shouldStop,
  }: {
    /** The zip's whole name. */
    zipName: string;
    /** After each, where they're saved one by one. */
    onSaved?: (count: number) => void;
    shouldStop?: () => boolean;
  },
): Promise<SaveManyResult> {
  const way = await saveManyWay(files);

  if (way === 'gallery') {
    return (await nativeShare()).saveFilesNatively(files, {
      onSaved,
      shouldStop,
    });
  }
  if (way === 'sheet') {
    if (await isNativeShell()) {
      const sent = await (await nativeShare()).shareFilesNatively(files);

      return sent === 'cancelled'
        ? { kind: sent }
        : { kind: 'shared', toPhotos: sent === 'photos' };
    }

    return {
      kind: (await shareFiles(files)) === 'shared' ? 'shared' : 'cancelled',
    };
  }
  if (way === 'zip') {
    await saveFile(storedZip(files), zipName);

    return { kind: 'zip', fileName: zipName };
  }
  let saved = 0;

  for (const { name, blob } of files) {
    if (shouldStop?.()) break;
    // eslint-disable-next-line no-await-in-loop
    await saveFile(blob, name);
    saved += 1;
    onSaved?.(saved);
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => {
      setTimeout(resolve, DOWNLOAD_GAP_MS);
    });
  }

  return { kind: 'downloaded', saved };
}

/** Shares many files in one sheet. */
export async function shareFiles(
  files: readonly SavedFile[],
): Promise<ShareResult> {
  if (await isNativeShell()) {
    const sent = await (await nativeShare()).shareFilesNatively(files);

    return sent === 'cancelled' ? sent : 'shared';
  }
  const data: ShareData = { files: asFiles(files) };

  if (!navigator.canShare?.(data)) return 'unsupported';
  try {
    await navigator.share(data);

    return 'shared';
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') return 'cancelled';
    throw error;
  }
}
