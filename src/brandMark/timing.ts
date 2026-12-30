import { LETTERS, type Letter } from './shapes.generated';

/*
 * The brand mark's animation as a function of time (docs/brand-mark.md §2):
 * the ribbons are painted, the mic rises, and the pen that painted the front
 * ribbon goes on into the name. `BrandMark` puts a moment on the shapes.
 */

const clamp = (value: number) => Math.min(1, Math.max(0, value));
/** How far along `t` is between `from` and `from + duration`. */
const share = (t: number, from: number, duration: number) =>
  clamp((t - from) / duration);
const easeOut = (p: number) => 1 - (1 - p) ** 4;
const easeInOut = (p: number) =>
  p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
/** A brush: slower where it touches down and lifts, never standing still. */
const brush = (p: number) => {
  const mixed = (easeInOut(p) + p) / 2;

  return clamp(mixed - Math.sin(2 * Math.PI * mixed) * 0.09);
};

/**
 * When each ribbon is painted, in the order of `RIBBONS`. `fromTop`: from the
 * upper tip, so against its pen.
 */
export const RIBBON_TIMES = [
  { from: 250, duration: 540, fromTop: true },
  { from: 330, duration: 380, fromTop: false },
  { from: 110, duration: 480, fromTop: true },
  { from: 0, duration: 480, fromTop: true },
  { from: 540, duration: 560, fromTop: false },
] as const;

const MIC_FROM = 320;
const MIC_DURATION = 620;
/** The front ribbon is still being finished when the pen starts the D. */
const NAME_FROM = 930;
const NAME_DURATION = 1250;
/** What lifting the pen takes, as a length of line. */
const PEN_LIFT = 90;

export const BRAND_MARK_MS = NAME_FROM + NAME_DURATION;

export interface BrandMarkFrame {
  /** How much of each ribbon is painted, 0–1. */
  ribbons: number[];
  mic: { drop: number; scale: number; opacity: number };
  /** How much of each stroke of the name is written, letter after letter. */
  strokes: number[];
}

/** The letters of "DouzePoints", without ".app". */
export const NAME_LETTERS: readonly Letter[] = LETTERS.slice(
  0,
  LETTERS.findIndex((letter) => letter.char === '.'),
);

/** Each stroke's part of the writing time: as long as its line is. */
const planStrokes = (letters: readonly Letter[]) => {
  const lengths = letters.flatMap((letter) =>
    letter.pens.map((pen) => pen.length + PEN_LIFT),
  );
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let before = 0;

  return lengths.map((length) => {
    const from = before / total;

    before += length;

    return { from, duration: length / total };
  });
};

/** The animation for a mark that has these letters (none: the mark alone). */
export const createBrandMarkFrames = (letters: readonly Letter[]) => {
  const plan = planStrokes(letters);

  return (t: number): BrandMarkFrame => {
    const mic = easeOut(share(t, MIC_FROM, MIC_DURATION));
    const written = share(t, NAME_FROM, NAME_DURATION);

    return {
      ribbons: RIBBON_TIMES.map(({ from, duration }) =>
        brush(share(t, from, duration)),
      ),
      mic: {
        drop: (1 - mic) * 210,
        scale: 0.72 + 0.28 * mic,
        opacity: clamp(mic * 1.6),
      },
      strokes: plan.map(({ from, duration }) => share(written, from, duration)),
    };
  };
};
