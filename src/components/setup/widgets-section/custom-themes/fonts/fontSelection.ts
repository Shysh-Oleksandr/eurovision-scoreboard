import { ALL_COUNTRIES } from '@/data/countries/common-countries';
import { getCustomFontFamilyCss } from '@/theme/customFonts';
import {
  FONT_OPTION_LABELS,
  FontAlias,
  getFontFamilyStackCss,
  normalizeFontAlias,
} from '@/theme/fontAliases';
import type { Font, FontWeightSlot, ThemeFontSnapshot } from '@/types/font';

/** What the editor holds for a font slot: a bundled alias or an uploaded font. */
export type FontSelection =
  | { kind: 'builtin'; alias: string }
  | { kind: 'custom'; font: ThemeFontSnapshot };

export const builtinSelection = (alias?: string | null): FontSelection => ({
  kind: 'builtin',
  alias: normalizeFontAlias(alias),
});

export const customSelection = (font: ThemeFontSnapshot): FontSelection => ({
  kind: 'custom',
  font,
});

export const isSameSelection = (a: FontSelection, b: FontSelection): boolean =>
  a.kind === 'builtin'
    ? b.kind === 'builtin' && a.alias === b.alias
    : b.kind === 'custom' && a.font._id === b.font._id;

/** `font-family` value that renders this selection (custom fonts fall back to Montserrat). */
export const selectionFamilyCss = (selection: FontSelection): string =>
  selection.kind === 'builtin'
    ? getFontFamilyStackCss(selection.alias)
    : getCustomFontFamilyCss(selection.font, 'montserrat');

export const selectionLabel = (selection: FontSelection): string =>
  selection.kind === 'builtin'
    ? FONT_OPTION_LABELS[selection.alias as FontAlias] ?? selection.alias
    : selection.font.name;

/** Is this listed font the picked one? A Community row counts for yours too. */
export const isFontSelected = (
  selection: FontSelection | null,
  font: Pick<Font, '_id' | 'mineId'>,
): boolean =>
  selection?.kind === 'custom' &&
  (selection.font._id === font._id || selection.font._id === font.mineId);

/** The jury's points: every digit a scoreboard needs, bar 9. */
export const POINTS_LADDER = '1 2 3 4 5 6 7 8 10 12';

export const WEIGHT_NAME_KEY = {
  400: 'regular',
  500: 'medium',
  600: 'semibold',
  700: 'bold',
} as const satisfies Record<FontWeightSlot, string>;

/** The bundled fonts' own weights (the `@font-face` rules in styles.css). */
const BUILTIN_WEIGHTS: Partial<Record<FontAlias, FontWeightSlot[]>> = {
  gotham: [400, 500, 700],
  zodiak: [400, 700],
  satoshi: [400, 500, 700],
  'cabinet-grotesk': [400, 500, 700],
  'neulis-cursive': [700],
};

const ALL_WEIGHTS: FontWeightSlot[] = [400, 500, 600, 700];

/** The weights a font has files for; every one for a variable font. */
export const selectionWeights = (selection: FontSelection): FontWeightSlot[] =>
  selection.kind === 'builtin'
    ? BUILTIN_WEIGHTS[selection.alias as FontAlias] ?? ALL_WEIGHTS
    : selection.font.isVariable
    ? ALL_WEIGHTS
    : selection.font.faces.map((f) => f.weight as FontWeightSlot);

const DEFAULT_SAMPLE_COUNTRY_NAME = 'Sweden';

/** Text rendered in a font's own face where its weights are compared. */
export const fontSampleCountry = (countryCode?: string | null): string => {
  const target = countryCode?.toLowerCase();

  return (
    ALL_COUNTRIES.find((country) => country.code.toLowerCase() === target)
      ?.name ?? DEFAULT_SAMPLE_COUNTRY_NAME
  );
};
