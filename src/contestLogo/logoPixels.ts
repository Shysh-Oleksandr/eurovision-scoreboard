/** Reads a logo's pixels (RGBA, 4 bytes each). */

/** Pixels fainter than this count as empty margin (0–255). */
const VISIBLE_ALPHA = 8;

export interface PixelBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The part that isn't transparent margin; null when nothing is drawn. */
export const drawnBounds = (
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
): PixelBounds | null => {
  let left = width;
  let right = -1;
  let top = -1;
  let bottom = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (rgba[(y * width + x) * 4 + 3] >= VISIBLE_ALPHA) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (top < 0) top = y;
        bottom = y;
      }
    }
  }

  return right < 0
    ? null
    : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
};

/** `width` × `height` scaled down (never up) to fit `side`. */
export const fitSide = (
  width: number,
  height: number,
  side: number,
): { width: number; height: number } => {
  const scale = Math.min(1, side / Math.max(width, height));

  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
};
