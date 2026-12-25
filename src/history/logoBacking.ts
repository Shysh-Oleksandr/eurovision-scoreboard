/**
 * Which edition logos get a light backing in History (docs/history.md,
 * .scratch/history/spec.md §2). Logos sit on the tile's own fill; one drawn
 * in dark ink, or in thin faint lines, on a transparent background would
 * vanish on a dark theme, so it gets a light backing behind it.
 *
 * `yarn history:logos` measures every logo with `needsLogoBacking` and
 * writes the result to `logoBacking.generated.ts`.
 */

/** Pixels at least this opaque count as drawn (0–255). */
const OPAQUE_ALPHA = 128;
/** A logo with fewer drawn pixels than this share has a transparent background. */
const TRANSPARENT_BELOW = 0.9;
/** Drawn pixels darker than this relative luminance count as dark ink. */
const DARK_LUMINANCE = 0.38;
/** A transparent logo whose drawn pixels are at least this dark needs a backing. */
const DARK_SHARE = 0.22;
/** A transparent logo drawing less than this share of its box is faint: it needs one too. */
const FAINT_BELOW = 0.2;

export type LogoMeasure = {
  /** Share of the box that's drawn. */
  cover: number;
  /** Share of the drawn pixels that's dark. */
  dark: number;
};

/** Measures RGBA pixels (4 bytes each), e.g. sharp's raw output. */
export const measureLogo = (rgba: Uint8Array): LogoMeasure => {
  let pixels = 0;
  let drawn = 0;
  let dark = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    pixels += 1;
    if (rgba[i + 3] < OPAQUE_ALPHA) continue;
    drawn += 1;

    const luminance =
      (0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]) / 255;

    if (luminance < DARK_LUMINANCE) dark += 1;
  }

  return {
    cover: pixels ? drawn / pixels : 0,
    dark: drawn ? dark / drawn : 0,
  };
};

export const needsLogoBacking = ({ cover, dark }: LogoMeasure) =>
  cover < TRANSPARENT_BELOW && (dark >= DARK_SHARE || cover < FAINT_BELOW);
