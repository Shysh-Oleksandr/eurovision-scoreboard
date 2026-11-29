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

/** Phones and tablets (the apps, or a touch-first browser): null elsewhere. */
export function exportPixelLimit(): number | null {
  if (IS_NATIVE_APP) return MAX_TOUCH_EXPORT_PIXELS;
  if (typeof window === 'undefined' || !window.matchMedia) return null;

  return window.matchMedia('(pointer: coarse)').matches
    ? MAX_TOUCH_EXPORT_PIXELS
    : null;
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
