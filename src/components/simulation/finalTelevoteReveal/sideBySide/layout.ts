import {
  DESKTOP_PANEL_H,
  MAX_PHONE_PANEL_H,
  MIN_PANEL_H,
} from '../ladder/ladderConstants';

/** The side's width the wide arrangement's sizes are given for. */
const WIDE_REF = 510;
/** Narrower sides put the total under the flag instead of on it. */
const NARROW_BELOW = 260;
const NARROW_REF = 182;
const MIN_SIDE = 90;
/** Flags keep this shape: a taller crop cuts off crosses and stars. */
const FLAG_RATIO = 1.5;

export interface SideLayout {
  /** The panel's height and where the two sides start in it. */
  height: number;
  top: number;
  /** The two sides' own height, from `top` down. */
  content: number;
  arrangement: 'wide' | 'narrow';
  /** Scales everything but the widths. */
  k: number;
  side: number;
  gap: number;
  teaser: number;
  label: number;
  flag: number;
  /** The total's own part of the box (narrow only). */
  total: number;
  rowGap: number;
  row: number;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

type Sizes = Omit<SideLayout, 'height' | 'top' | 'content' | 'side' | 'gap'>;

const narrowSizes = (side: number, hasTeaser: boolean): Sizes => {
  const k = clamp(side / NARROW_REF, 0.7, 1.3);

  return {
    arrangement: 'narrow',
    k,
    teaser: hasTeaser ? 46 * k : 0,
    // Two lines: "Needs 187 points to win" is long in most languages.
    label: 40 * k,
    flag: side / FLAG_RATIO,
    total: 92 * k,
    rowGap: 8,
    row: 50 * k,
  };
};

const wideSizes = (side: number, hasTeaser: boolean): Sizes => {
  const k = side / WIDE_REF;

  return {
    arrangement: 'wide',
    k,
    teaser: hasTeaser ? Math.max(24, 37 * k) : 0,
    label: Math.max(22, 38 * k),
    flag: side / FLAG_RATIO,
    total: 0,
    rowGap: Math.max(6, 12 * k),
    row: Math.max(26, 54 * k),
  };
};

/**
 * Everything's size from the room there is: as wide as it goes, smaller
 * while it's too tall. `align`: a little above the middle, in the middle, or
 * no taller than it needs (`hug`).
 */
export const fitSideBySide = (
  width: number,
  height: number,
  {
    hasTeaser,
    align,
  }: { hasTeaser: boolean; align: 'upper' | 'centre' | 'hug' },
): SideLayout => {
  const gap = clamp(width * 0.022, 10, 20);
  let side = Math.max(MIN_SIDE, (width - gap) / 2);
  // Decided once: a short screen makes a wide panel smaller, not a phone's.
  const sizesFor = side < NARROW_BELOW ? narrowSizes : wideSizes;
  let sizes = sizesFor(side, hasTeaser);
  const tall = () =>
    sizes.teaser +
    sizes.label +
    sizes.flag +
    sizes.total +
    sizes.rowGap +
    sizes.row;

  while (tall() > height && side > MIN_SIDE) {
    side -= 2;
    sizes = sizesFor(side, hasTeaser);
  }

  const content = tall();
  const spare = Math.max(0, height - content);

  return {
    ...sizes,
    height: align === 'hug' ? content : height,
    top: align === 'hug' ? 0 : spare * (align === 'centre' ? 0.5 : 0.36),
    content,
    side,
    gap,
  };
};

/** The panel's height in its own px (as the Ladder's, `useLadderLayout`). */
export const sidePanelHeight = (
  layout: 'desktop' | 'phone' | 'compact' | undefined,
  /** From the panel's (on desktop its host's) top to the window's end. */
  room: number,
  bottomReserve: number,
) => {
  if (layout === 'desktop') {
    // The board's zoom scales it up to the screen.
    return clamp((room - bottomReserve) * 0.96, MIN_PANEL_H, DESKTOP_PANEL_H);
  }
  if (layout === 'phone' || layout === 'compact') {
    return clamp(
      room - bottomReserve - 8,
      layout === 'phone' ? MIN_PANEL_H : 200,
      MAX_PHONE_PANEL_H,
    );
  }

  return clamp(room - 24, 400, 640);
};
