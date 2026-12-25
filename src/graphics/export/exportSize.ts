/**
 * How big an export may be. On phones and tablets a large export can end the
 * page: the crash reports' crumbs show iPhones dying mid-export at 10–27
 * megapixels (`export:2236x1358@3`), and Android killing the renderer after
 * a 12 MP one. The capture holds the canvas, the decoded snapshot and the
 * data URL at once, so the scale is lowered until the image fits this many
 * pixels. That is still more than any network keeps (Instagram 1080 wide,
 * X 4096 on the long side).
 */

import { IS_NATIVE_APP } from '@/native/platform';

export const MAX_TOUCH_EXPORT_PIXELS = 8_000_000;

/**
 * The cap per level: a device whose app died in an export drops a level (the
 * crash watch raises it at the next launch, `raiseExportCapLevel`). One Redmi
 * died at 1080×1350@2 (5.8 MP, under the 8 MP cap) every time for three
 * weeks (ticket 10), so 8 MP isn't low enough on every phone, while most
 * export far bigger without trouble.
 */
export const TOUCH_EXPORT_PIXELS_BY_LEVEL = [
  MAX_TOUCH_EXPORT_PIXELS,
  4_000_000,
  2_000_000,
] as const;

export const EXPORT_CAP_LEVEL_KEY = 'dp:export-cap-level';

type LevelStorage = Pick<Storage, 'getItem' | 'setItem'>;

function levelStorage(): LevelStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** This device's level: 0 until one of its exports ended the app. */
export function readExportCapLevel(
  storage: LevelStorage | null = levelStorage(),
): number {
  const level = Number(storage?.getItem(EXPORT_CAP_LEVEL_KEY));

  return Number.isInteger(level)
    ? Math.min(Math.max(level, 0), TOUCH_EXPORT_PIXELS_BY_LEVEL.length - 1)
    : 0;
}

/** After an export ended the app: the next ones run a level smaller. */
export function raiseExportCapLevel(
  storage: LevelStorage | null = levelStorage(),
): number {
  const level = Math.min(
    readExportCapLevel(storage) + 1,
    TOUCH_EXPORT_PIXELS_BY_LEVEL.length - 1,
  );

  try {
    storage?.setItem(EXPORT_CAP_LEVEL_KEY, String(level));
  } catch {
    // Storage full: the cap stays where it was.
  }

  return level;
}

/** Phones and tablets (the apps, or a touch-first browser): null elsewhere. */
export function exportPixelLimit(): number | null {
  const touchLimit = TOUCH_EXPORT_PIXELS_BY_LEVEL[readExportCapLevel()];

  if (IS_NATIVE_APP) return touchLimit;
  if (typeof window === 'undefined' || !window.matchMedia) return null;

  return window.matchMedia('(pointer: coarse)').matches ? touchLimit : null;
}

/**
 * The scale an export of `width` × `height` design pixels runs at: the one
 * asked for, or less when that would pass `maxPixels`. Rounded down to a
 * hundredth so the result stays under the cap; never below 1 unless asked
 * (a design bigger than the cap is exported at its own size).
 */
export function cappedExportScale(
  width: number,
  height: number,
  scale: number,
  maxPixels: number | null = exportPixelLimit(),
): number {
  if (!maxPixels || width <= 0 || height <= 0) return scale;
  if (width * height * scale * scale <= maxPixels) return scale;

  const fitting =
    Math.floor(Math.sqrt(maxPixels / (width * height)) * 100) / 100;

  return Math.max(Math.min(scale, 1), fitting);
}
