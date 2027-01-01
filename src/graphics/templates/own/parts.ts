import type {
  BrandingElement,
  Design,
  DesignElement,
  Fill,
  FlagElement,
  ImageElement,
  OneCountryParts,
  ShapeElement,
  StackElement,
  TextElement,
} from '../../model/design';
import {
  DesignColorVar,
  designColors,
  withShownColors,
} from '../../model/designColors';
import { designThemeToScope } from '../../model/designTheme';
import { newElementId } from '../../model/serialize';
import type { FillEntry } from '../countryParts';

import type { OwnBackground, OwnInput } from './types';

import { getFlagColors } from '@/data/countries/flagColors';
import { resolveThemeSpecificsForGeneralState } from '@/theme/themeSpecifics';

/** What our designs are made of: short ways to write elements. */

/** A colour that follows the country or the theme; its fallback comes later. */
export const color = (name: DesignColorVar): string => `var(${name})`;
export const INK = color('--design-ink');
export const BG = color('--design-bg');
export const ACCENT = color('--design-accent');

const base = {
  x: 0,
  y: 0,
  rotation: 0,
  opacity: 1,
  locked: false,
  hidden: false,
};

export const text = (
  id: string,
  words: string,
  fontSize: number,
  over: Partial<TextElement> = {},
): TextElement => ({
  ...base,
  id,
  type: 'text',
  text: words,
  fontSize,
  fontWeight: 700,
  color: INK,
  align: 'left',
  uppercase: false,
  shadow: null,
  lineHeight: 1.05,
  fontSlot: 'ui',
  marginTop: 0,
  fit: 'shrink',
  ...over,
});

const solid = (value: string): Fill => ({ kind: 'color', value, opacity: 1 });

export const rect = (
  id: string,
  box: { x: number; y: number; w: number; h: number },
  value: string,
  over: Partial<ShapeElement> = {},
): ShapeElement => ({
  ...base,
  id,
  type: 'shape',
  kind: 'rect',
  ...box,
  fill: solid(value),
  radius: 0,
  strokeWidth: 0,
  shadow: false,
  ...over,
});

/** Flat colours behind everything: locked, and called what they are. */
export const backdrop = (...args: Parameters<typeof rect>): ShapeElement => ({
  ...rect(...args),
  name: 'Background',
  locked: true,
});

/** The only gradients there are: a photo fading into the background. */
export const fade = (
  id: string,
  box: { x: number; y: number; w: number; h: number },
  gradient: string,
): ShapeElement => ({
  ...backdrop(id, box, ''),
  name: 'Fade',
  fill: { kind: 'gradient', value: gradient, opacity: 1 },
});

export const heart = (
  entry: Pick<FillEntry, 'code' | 'flag' | 'flagCode'>,
  x: number,
  y: number,
  size: number,
  white: boolean,
  id = 'flag',
): FlagElement => ({
  ...base,
  id,
  type: 'flag',
  x,
  y,
  w: size,
  h: size,
  countryCode: entry.flagCode ?? entry.code,
  ...(entry.flag ? { flag: entry.flag } : {}),
  shape: 'heart',
  use2026WhiteHeart: white,
});

export const image = (
  id: string,
  src: string,
  box: { x: number; y: number; w: number; h: number },
  over: Partial<ImageElement> = {},
): ImageElement => ({
  ...base,
  id,
  type: 'image',
  src,
  ...box,
  fit: 'cover',
  radius: 0,
  mask: 'none',
  ...over,
});

export const stack = (
  id: string,
  box: { x?: number; y?: number; w: number; h: number },
  children: DesignElement[],
  over: Partial<StackElement> = {},
): StackElement => ({
  ...base,
  id,
  type: 'stack',
  ...box,
  direction: 'column',
  gap: 0,
  paddingX: 0,
  paddingY: 0,
  align: 'start',
  justify: 'start',
  fillCanvas: false,
  children,
  ...over,
});

const BRAND_SIZE = 28;

/** The brand mark, as wide as its words, its bottom `bottom` px up. */
export const brand = (
  x: number,
  canvasHeight: number,
  bottom: number,
): BrandingElement => ({
  ...base,
  id: 'branding',
  name: 'Branding',
  type: 'branding',
  x,
  y: canvasHeight - bottom - 35,
  fontSize: BRAND_SIZE,
  fontWeight: 600,
  color: INK,
  shadow: false,
});

/* ------------------------------------------------------------------ */
/* The points scale                                                    */
/* ------------------------------------------------------------------ */

const SCALE = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];
/** Between two bars, as a share of a bar and its gap. */
const GAP = 0.12;

export const FLAG_BARS = [
  color('--flag-1'),
  color('--flag-2'),
  color('--flag-3'),
] as const;
export const THEME_BARS = [
  color('--design-bar-1'),
  color('--design-bar-2'),
  color('--design-bar-3'),
] as const;

interface ScaleOptions {
  /** The edge they grow from. `bottom`: they stand on a floor, with flat feet. */
  from: 'right' | 'left' | 'bottom';
  /** The 12 is as long as this box, all ten take its other side. */
  box: { x: number; y: number; w: number; h: number };
  /** For the 12–8, the 7–5 and the 4–1. */
  colors: readonly [string, string, string];
  /** The theme's rows are pills: round free ends. */
  isRound: boolean;
}

/**
 * Ten bars as long as the points a country gives: what all our designs have
 * behind them. On a floor they rise to the right.
 */
export function pointsScale({
  from,
  box: { x, y, w, h },
  colors,
  isRound,
}: ScaleOptions): ShapeElement[] {
  const stands = from === 'bottom';
  const pitch = (stands ? w : h) / SCALE.length;
  const thick = pitch * (1 - GAP);
  const radius = isRound ? thick / 2 : Math.min(8, thick * 0.1);
  // The other end runs off the edge.
  const past = radius + 2;

  return (stands ? [...SCALE].reverse() : SCALE).flatMap((points, i) => {
    const id = `bar-${points}`;
    const fill = colors[points >= 8 ? 0 : points >= 5 ? 1 : 2];
    const length = ((stands ? h : w) * points) / 12;

    if (from === 'right') {
      return [
        backdrop(
          id,
          { x: x + w - length, y: y + i * pitch, w: length + past, h: thick },
          fill,
          { radius },
        ),
      ];
    }
    if (from === 'left') {
      return [
        backdrop(
          id,
          { x: x - past, y: y + i * pitch, w: length + past, h: thick },
          fill,
          { radius },
        ),
      ];
    }
    const left = x + i * pitch;
    const top = y + h - length;
    const foot = Math.min(radius, length / 2);

    return [
      backdrop(id, { x: left, y: top, w: thick, h: length }, fill, { radius }),
      backdrop(
        `${id}-foot`,
        { x: left, y: top + foot, w: thick, h: length - foot },
        fill,
      ),
    ];
  });
}

/* ------------------------------------------------------------------ */
/* The document                                                        */
/* ------------------------------------------------------------------ */

const PALETTE = {
  flag: 'flag',
  theme: 'dark',
  dark: 'dark',
  bright: 'bright',
  picture: 'dark',
} as const;

/** What the theme's picture lies under, so white words read on any. */
const DIM = 'rgba(6, 4, 14, 0.5)';

const backgroundOf = (background: OwnBackground): Fill[] =>
  background === 'picture'
    ? [{ kind: 'theme-bg', opacity: 1 }, solid(DIM)]
    : [solid(BG)];

/** The theme draws its rows as pills. */
export const isRoundTheme = ({ choices }: OwnInput): boolean =>
  !!resolveThemeSpecificsForGeneralState(designThemeToScope(choices.theme))
    .roundedCountryContainer;

/** The colours of an entry's flag, when they're known without reading it. */
const flagColorsOf = (entry: FillEntry | null, isWhiteHeart: boolean) =>
  entry && !entry.flag
    ? getFlagColors(entry.flagCode ?? entry.code, isWhiteHeart)
    : null;

export const SIZES = {
  portrait: { width: 1080, height: 1350 },
  wide: { width: 1920, height: 1080 },
} as const;

interface Content {
  elements: DesignElement[];
  data?: Design['data'];
  /** What a copy's Country field fills (without its home, which is `entry`). */
  parts?: Omit<OneCountryParts, 'kind' | 'home' | 'words'>;
  /** Whose colours it has, when that isn't the Country field's. */
  colorsOf?: FillEntry | null;
}

export function finish(
  input: OwnInput,
  { elements, data, parts, colorsOf = input.entry }: Content,
): Design {
  const { choices, entry, name } = input;
  const palette = PALETTE[choices.background];
  const design: Design = {
    id: newElementId('design'),
    name,
    version: 1,
    canvas: {
      ...SIZES[choices.shape],
      autoSize: false,
      background: backgroundOf(choices.background),
    },
    theme: choices.theme,
    palette,
    data: data ?? { source: 'live' },
    elements,
    ...(entry && parts
      ? {
          country: {
            kind: 'one' as const,
            home: { code: entry.code, name: entry.name },
            ...parts,
            words: input.lang.slice(0, 2),
          },
        }
      : {}),
  };

  return withShownColors(
    design,
    designColors(
      choices.theme,
      palette,
      flagColorsOf(colorsOf, input.facts.whiteHearts),
    ),
  );
}
