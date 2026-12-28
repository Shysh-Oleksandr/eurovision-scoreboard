import {
  contrastRatio,
  oklchFromRgb,
  oklchLuminance,
  parseCssColorToRgb,
} from '@/theme/oklch';

/** White names run over the track, so it has to stay this dark. */
const MIN_INK_CONTRAST = 4.5;
/** A bar this far from its track reads at a glance. */
const MIN_BAR_CONTRAST = 2.1;
/** The leader's outline against the track, else it turns white. */
const MIN_OUTLINE_CONTRAST = 1.8;
/** New points against the track, else they get a light edge. */
const MIN_NEW_CONTRAST = 2.1;

/** The interface surfaces' numbers (`--prim-*`, design-system/tokens.css). */
export interface SurfaceTokens {
  hue: number;
  lightness: number;
  chroma: number;
}

const luminanceOf = (colour: string | undefined) => {
  const rgb = colour ? parseCssColorToRgb(colour) : null;

  if (!rgb) return null;

  const { L, C, H } = oklchFromRgb(rgb);

  return oklchLuminance(L, C, H ?? 0);
};

/** `--p-950` and `--p-750` as tokens.css works them out. */
const surfaceLuminance = (
  { hue, lightness, chroma }: SurfaceTokens,
  step: number,
  chromaShare: number,
) =>
  oklchLuminance(
    Math.min(40, Math.max(17, lightness)) + 4.2 * step,
    Math.min(0.12, Math.max(0.035, chroma)) * chromaShare,
    hue,
  );

/**
 * The part of a bar still to be climbed. Themes pair the row's colour with
 * the points box's (white and navy in 2026), so that's the first choice;
 * where the two are alike, or white names wouldn't read on it, a surface of
 * the theme or black, whichever sets the bar off. Works for themes users
 * make, whatever they pick.
 *
 * The colours laid over it are checked against it too: an outline that
 * wouldn't show is dropped, and new points too close to it (2026's indigo on
 * navy) are marked for an edge in their text colour.
 */
export const pickTrack = ({
  bar,
  points,
  outline,
  lastPoints,
  douze,
  surfaces,
}: {
  bar?: string;
  points?: string;
  outline?: string;
  lastPoints?: string;
  douze?: string;
  surfaces: SurfaceTokens;
}): {
  track: string;
  outline: string | null;
  lastPointsNeedEdge: boolean;
  douzeNeedsEdge: boolean;
} => {
  const barY = luminanceOf(bar) ?? 1;
  const pointsY = luminanceOf(points);
  const candidates = [
    ...(points && pointsY !== null ? [{ css: points, y: pointsY }] : []),
    { css: 'var(--p-950)', y: surfaceLuminance(surfaces, -0.9, 0.8) },
    { css: 'var(--p-750)', y: surfaceLuminance(surfaces, 2, 1.22) },
    { css: '#000', y: 0 },
  ].filter(({ y }) => contrastRatio(1, y) >= MIN_INK_CONTRAST);
  const track =
    candidates.find(({ y }) => contrastRatio(barY, y) >= MIN_BAR_CONTRAST) ??
    candidates.reduce((best, candidate) =>
      contrastRatio(barY, candidate.y) > contrastRatio(barY, best.y)
        ? candidate
        : best,
    );
  const outlineY = luminanceOf(outline);
  const needsEdge = (colour: string | undefined) => {
    const y = luminanceOf(colour);

    return y !== null && contrastRatio(y, track.y) < MIN_NEW_CONTRAST;
  };

  return {
    track: track.css,
    outline:
      outline &&
      outlineY !== null &&
      contrastRatio(outlineY, track.y) >= MIN_OUTLINE_CONTRAST
        ? outline
        : null,
    lastPointsNeedEdge: needsEdge(lastPoints),
    douzeNeedsEdge: needsEdge(douze),
  };
};
