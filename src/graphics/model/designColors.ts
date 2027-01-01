import { mixOklab, mixSrgb, readableOn, relativeLuminance } from './colorMath';
import { Design, DesignElement, DesignTheme, Fill } from './design';
import { mapElements } from './elements';

import {
  DARK_INK_C,
  DARK_INK_L,
  getThemeInterfaceVars,
  InterfaceTokenVar,
  oklchToHex,
} from '@/theme/oklch';
import { getCustomThemeInterfaceVars } from '@/theme/themeUtils';
import type { CustomTheme } from '@/types/customTheme';

/**
 * Colours that follow the country and the theme (docs/graphics-studio.md §13).
 *
 * A fill or a text can name one of these instead of a fixed colour, always
 * with the colour it had when the design was saved: `var(--flag-1, #c60b1e)`.
 * `DesignStage` sets them on the design's node as plain colours. An app from
 * before them draws the fallback.
 *
 * - `--flag-1…3`: the picked country's (in a ranking, the first row's), and
 *   `--flag-ink-1…3`, black or white, whichever reads on it.
 * - `--design-bg`, `--design-ink`, `--design-bar-1…3`, `--design-accent` (and
 *   its `-ink`, for words on it): from
 *   the design's own theme and its `palette`. They exist because that theme
 *   doesn't reach `--p-*` and `--accent`, which are worked out on `:root`.
 */

export const DESIGN_COLOR_VARS = [
  '--flag-1',
  '--flag-2',
  '--flag-3',
  '--flag-ink-1',
  '--flag-ink-2',
  '--flag-ink-3',
  '--design-bg',
  '--design-ink',
  '--design-bar-1',
  '--design-bar-2',
  '--design-bar-3',
  '--design-accent',
  '--design-accent-ink',
] as const;
export type DesignColorVar = (typeof DESIGN_COLOR_VARS)[number];
export type DesignColors = Record<DesignColorVar, string>;

const VAR = /var\(\s*(--(?:flag|design)-[\w-]+)\s*(?:,\s*([^)]*))?\)/g;

const isDesignColor = (name: string): name is DesignColorVar =>
  (DESIGN_COLOR_VARS as readonly string[]).includes(name);

/** "var(--flag-1, #c60b1e)" → its name and its fallback; null for the rest. */
export const readDesignColor = (
  value: string,
): { name: DesignColorVar; fallback?: string } | null => {
  const [match, ...others] = Array.from(value.trim().matchAll(VAR));

  return match &&
    !others.length &&
    match[0] === value.trim() &&
    isDesignColor(match[1])
    ? { name: match[1], fallback: match[2]?.trim() }
    : null;
};

/** The same value with the colours shown now as its fallbacks. */
const withShown = (value: string, colors: DesignColors): string =>
  value.includes('var(--')
    ? value.replace(VAR, (whole, name) =>
        isDesignColor(name) ? `var(${name}, ${colors[name]})` : whole,
      )
    : value;

const mapFill = (fill: Fill, fn: (value: string) => string): Fill => {
  if (fill.kind !== 'color' && fill.kind !== 'gradient') return fill;
  const value = fn(fill.value);

  return value === fill.value ? fill : { ...fill, value };
};

/** Every colour of an element through `fn`; the element itself if none changes. */
const mapElementColors = (
  el: DesignElement,
  fn: (value: string) => string,
): DesignElement => {
  switch (el.type) {
    case 'text': {
      const color = fn(el.color);

      return color === el.color ? el : { ...el, color };
    }
    case 'branding': {
      const color = el.color && fn(el.color);

      return color === el.color ? el : { ...el, color };
    }
    case 'scoreboard':
    case 'participants': {
      const ink = el.ink && fn(el.ink);

      return ink === el.ink ? el : { ...el, ink };
    }
    case 'shape': {
      const fill = mapFill(el.fill, fn);
      const strokeColor = el.strokeColor && fn(el.strokeColor);

      return fill === el.fill && strokeColor === el.strokeColor
        ? el
        : { ...el, fill, ...(strokeColor ? { strokeColor } : {}) };
    }
    default:
      return el;
  }
};

const mapColors = (design: Design, fn: (value: string) => string): Design => {
  const elements = mapElements(design.elements, (el) =>
    mapElementColors(el, fn),
  );
  const background = design.canvas.background.map((fill) => mapFill(fill, fn));
  const sameBackground = background.every(
    (fill, i) => fill === design.canvas.background[i],
  );

  return elements === design.elements && sameBackground
    ? design
    : {
        ...design,
        elements,
        canvas: sameBackground
          ? design.canvas
          : { ...design.canvas, background },
      };
};

/**
 * The document with the colours it shows now as the fallbacks of every colour
 * that follows something: what an older app draws, and ours until a flag's
 * picture has been read. Done whenever a design is saved, published or opened
 * in the editor.
 */
export const withShownColors = (
  design: Design,
  colors: DesignColors | null | undefined,
): Design =>
  colors ? mapColors(design, (value) => withShown(value, colors)) : design;

/** Whether anything in it follows a country or the theme's palette. */
export function usesDesignColors(
  design: Pick<Design, 'elements' | 'canvas'>,
): boolean {
  let found = false;

  mapColors(design as Design, (value) => {
    if (!found && value.includes('var(--')) {
      found = Array.from(value.matchAll(VAR)).some((m) => isDesignColor(m[1]));
    }

    return value;
  });

  return found;
}

/* ------------------------------------------------------------------ */
/* The theme's                                                         */
/* ------------------------------------------------------------------ */

/** The bare numbers tokens.css works the interface palette out from. */
const themeNumbers = (
  theme: DesignTheme,
): ((name: InterfaceTokenVar) => number) => {
  const vars =
    theme.kind === 'year'
      ? getThemeInterfaceVars(theme.year)
      : getCustomThemeInterfaceVars(theme.theme as unknown as CustomTheme);

  return (name) => Number(vars[name]);
};

const clamp = (min: number, value: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** `--accent`, `--accent-ink` and `--p-950` of tokens.css, as plain colours. */
const themeColors = (theme: DesignTheme) => {
  const n = themeNumbers(theme);
  const isInkDark = n('--accent-ink-dark') === 1;

  return {
    accent: oklchToHex(n('--accent-l'), n('--accent-c'), n('--accent-h')),
    accentInk: isInkDark
      ? oklchToHex(DARK_INK_L, DARK_INK_C, n('--accent-h'))
      : '#ffffff',
    darkest: oklchToHex(
      clamp(17, n('--prim-l'), 40) - 4.2 * 0.9,
      clamp(0.035, n('--prim-c'), 0.12) * 0.8,
      n('--prim-hue'),
    ),
  };
};

/** Kept from the flag's first colour behind a card about a country. */
const FLAG_SHARE = 34;
const NEAR_BLACK = '#020204';

export type DesignPalette = NonNullable<Design['palette']>;

/** Its flag's three colours; with fewer, from the first again. */
const three = (colors: readonly string[]): [string, string, string] => [
  colors[0],
  colors[1] ?? colors[0],
  colors[2] ?? colors[2 % colors.length],
];

/** Black or white, whichever reads on it (the mock's threshold). */
const inkOnFlag = (color: string) =>
  relativeLuminance(color) > 0.36 ? '#111111' : '#ffffff';

/**
 * All of them for one design. `flag` are the country's colours, main one
 * first; null without a country, or while its picture is being read: the
 * theme's accent and its shades then.
 */
export function designColors(
  theme: DesignTheme,
  palette: DesignPalette,
  flag: readonly string[] | null,
): DesignColors {
  const { accent, accentInk, darkest } = themeColors(theme);
  const dark = mixOklab(darkest, 58, '#000000');
  const shades = [
    accent,
    mixOklab(accent, 62, dark),
    mixOklab(accent, 34, dark),
  ] as const;
  const flags = flag?.length ? three(flag) : shades;
  const bright = palette === 'bright';
  const bg = bright
    ? accent
    : palette === 'flag' && flag?.length
    ? mixSrgb(flags[0], FLAG_SHARE, NEAR_BLACK)
    : dark;
  const ink = bright ? accentInk : '#ffffff';
  const bars = bright
    ? [50, 68, 84].map((share) => mixOklab(accent, share, '#000000'))
    : shades;

  return {
    '--flag-1': flags[0],
    '--flag-2': flags[1],
    '--flag-3': flags[2],
    '--flag-ink-1': inkOnFlag(flags[0]),
    '--flag-ink-2': inkOnFlag(flags[1]),
    '--flag-ink-3': inkOnFlag(flags[2]),
    '--design-bg': bg,
    '--design-ink': ink,
    '--design-bar-1': bars[0],
    '--design-bar-2': bars[1],
    '--design-bar-3': bars[2],
    '--design-accent': bright ? ink : readableOn(accent, bg),
    '--design-accent-ink': bright ? accent : accentInk,
  };
}
