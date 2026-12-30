import { activeDouzeOptions, type ThemeDraft } from '../draft/model';

import { isRichColorKey, TABLE_KEYS } from './boardColors';

import {
  isGradientValue,
  isSameLook,
  lookOf,
  normalizeValue,
} from '@/components/common/colorPicker/value';
import {
  DEFAULT_VEIL_COLOR,
  type DouzeOptions,
  type DouzeThemeColorField,
  sanitizeDouzeOptions,
} from '@/douze/options';
import { getDouzeOptionsSupport, getDouzeSpec } from '@/douze/registry';
import { colorToHex } from '@/helpers/colorConversion';
import { OPTIONAL_COUNTRY_ITEM_TOKENS } from '@/theme/optionalTokens';
import { getThemeForYear } from '@/theme/themes';
import type { DouzePointsAnimationMode } from '@/theme/types';

/*
 * A theme's colours by reference: an override key (`countryItem.juryBg`), or
 * a colour of the 12 points animation's own options (`douze.custom.0`,
 * `douze.veil`). Reading, changing and comparing them is the same for all.
 */

type ColorDraft = Pick<
  ThemeDraft,
  'baseThemeYear' | 'overrides' | 'options' | 'douzeOptions'
>;

const CUSTOM = /^douze\.custom\.([012])$/;
const VEIL = 'douze.veil';

const isDouzeRef = (ref: string) => ref.startsWith('douze.');

/** The base theme's own value; undefined where it leaves the colour out. */
const ownBaseColor = (year: string, key: string): string | undefined => {
  const [group, name] = key.split('.');

  return (
    getThemeForYear(year).colors as unknown as Record<
      string,
      Record<string, string | undefined>
    >
  )[group]?.[name];
};

/** What an override replaces: the base's value, or the colour standing in. */
export const baseColor = (year: string, key: string): string => {
  const own = ownBaseColor(year, key);

  if (own) return own;

  const standIn =
    OPTIONAL_COUNTRY_ITEM_TOKENS[
      key.split('.')[1] as keyof typeof OPTIONAL_COUNTRY_ITEM_TOKENS
    ];

  return (standIn && ownBaseColor(year, `countryItem.${standIn}`)) || '';
};

/** The animation's own colours, until the fan picks others. */
export const originalDouzeColors = (
  mode: DouzePointsAnimationMode,
): string[] => {
  const palette = getDouzeSpec(mode)?.palette;

  return ['c1', 'c2', 'c3'].map((key) => palette?.[key] ?? '#ffffff');
};

const customColors = ({ douzeOptions, options }: ColorDraft) =>
  douzeOptions?.custom ?? originalDouzeColors(options.douzePointsAnimationMode);

/** What going back to the original gives. */
export const defaultColor = (draft: ColorDraft, ref: string): string => {
  const custom = CUSTOM.exec(ref);

  if (custom) {
    return originalDouzeColors(draft.options.douzePointsAnimationMode)[
      Number(custom[1])
    ];
  }

  return ref === VEIL
    ? DEFAULT_VEIL_COLOR
    : baseColor(draft.baseThemeYear, ref);
};

export const colorOf = (draft: ColorDraft, ref: string): string => {
  const custom = CUSTOM.exec(ref);

  if (custom) return customColors(draft)[Number(custom[1])];
  if (ref === VEIL) return draft.douzeOptions?.veil ?? DEFAULT_VEIL_COLOR;

  return draft.overrides[ref] || baseColor(draft.baseThemeYear, ref);
};

/** The theme has the colour itself; an optional one may only have a stand-in. */
export const isColorSet = (
  { baseThemeYear, overrides }: Pick<ColorDraft, 'baseThemeYear' | 'overrides'>,
  key: string,
): boolean => !!(overrides[key] || ownBaseColor(baseThemeYear, key));

/** It isn't the base theme's (or the animation's own) any more. */
export const isColorChanged = (draft: ColorDraft, ref: string): boolean => {
  if (isDouzeRef(ref)) {
    return (
      normalizeValue(colorOf(draft, ref)) !==
      normalizeValue(defaultColor(draft, ref))
    );
  }

  const own = draft.overrides[ref];

  return (
    !!own &&
    normalizeValue(own) !==
      normalizeValue(ownBaseColor(draft.baseThemeYear, ref))
  );
};

const withDouzeColor = (
  options: DouzeOptions | null,
  colors: readonly string[],
  ref: string,
  hex: string | undefined,
): DouzeOptions | null => {
  const custom = CUSTOM.exec(ref);

  return sanitizeDouzeOptions(
    custom
      ? {
          ...options,
          colors: 'custom',
          custom: colors.map((color, i) =>
            i === Number(custom[1]) && hex ? hex : color,
          ),
        }
      : { ...options, veil: hex },
  );
};

/**
 * The draft with these colours changed; undefined goes back to the
 * original. A colour set to the base's own value isn't kept as a change,
 * so it follows the base theme again.
 */
export const withColors = <T extends ColorDraft>(
  draft: T,
  refs: readonly string[],
  value: string | undefined,
): T => {
  const overrides = { ...draft.overrides };
  let { douzeOptions } = draft;

  refs.forEach((ref) => {
    if (isDouzeRef(ref)) {
      douzeOptions = withDouzeColor(
        douzeOptions,
        customColors({ ...draft, douzeOptions }),
        ref,
        colorToHex(value ?? defaultColor(draft, ref)),
      );

      return;
    }

    const own = ownBaseColor(draft.baseThemeYear, ref);

    if (
      value === undefined ||
      (own && normalizeValue(value) === normalizeValue(own))
    ) {
      delete overrides[ref];
    } else {
      overrides[ref] = value;
    }
  });

  return { ...draft, overrides, douzeOptions };
};

export interface DouzeColor {
  ref: string;
  /** Under `visualDetails.douzeOptions.colorFields`, or a numbered custom one. */
  label: DouzeThemeColorField['label'] | 'custom' | 'veil';
  /** With `custom`: which, from 1; 0 when there's only one. */
  number?: number;
  allowsGradient: boolean;
  allowsAlpha: boolean;
}

/** The colours the chosen animation plays in, with its options as they are. */
export const douzeColors = (
  draft: Pick<ColorDraft, 'options' | 'douzeOptions'>,
): DouzeColor[] => {
  const mode = draft.options.douzePointsAnimationMode;
  const support = getDouzeOptionsSupport(mode);

  if (!support) return [];

  const shown = activeDouzeOptions(draft);
  const source = shown?.colors ?? support.colors[0];
  const off = new Set(shown?.off ?? []);
  const washLayers =
    getDouzeSpec(mode)?.layers.filter((layer) => layer.intensity === 'wash') ??
    [];
  const hasVeil =
    support.veilColor &&
    !washLayers.every((layer) => layer.group && off.has(layer.group));

  return [
    ...support.themeColors
      .filter(
        ({ when, part }) =>
          (when === 'always' ||
            (when === 'notFlag' && source !== 'flag') ||
            (when === 'theme' && source === 'theme')) &&
          !(part && off.has(part)),
      )
      .map((field) => ({
        ref: `countryItem.${field.key}`,
        label: field.label,
        allowsGradient: !!field.gradient,
        allowsAlpha: !!field.opacity,
      })),
    ...(source === 'custom'
      ? Array.from({ length: support.customColors }, (_, index) => ({
          ref: `douze.custom.${index}`,
          label: 'custom' as const,
          number: support.customColors === 1 ? 0 : index + 1,
          allowsGradient: false,
          allowsAlpha: false,
        }))
      : []),
    ...(hasVeil
      ? [
          {
            ref: VEIL,
            label: 'veil' as const,
            allowsGradient: false,
            allowsAlpha: false,
          },
        ]
      : []),
  ];
};

export interface PaletteColor {
  value: string;
  /** Everything on the board that has it. */
  refs: string[];
}

/**
 * The different colours on the board now, most used first: the rows', the
 * strip's and the 12 points animation's. An optional colour nobody set isn't
 * on the board (its stand-in is).
 */
export const themePalette = (draft: ColorDraft): PaletteColor[] => {
  const refs = [
    ...TABLE_KEYS.filter((key) => isColorSet(draft, key)),
    ...douzeColors(draft).map(({ ref }) => ref),
  ];
  const groups: (PaletteColor & { look: ReturnType<typeof lookOf> })[] = [];

  refs.forEach((ref) => {
    const value = colorOf(draft, ref);
    const look = lookOf(value);
    const group = groups.find((other) => isSameLook(other.look, look));

    if (group) group.refs.push(ref);
    else groups.push({ value, look, refs: [ref] });
  });

  return groups
    .sort((a, b) => b.refs.length - a.refs.length)
    .map(({ value, refs: used }) => ({ value, refs: used }));
};

/** What a colour can become when all of these have it. */
export const abilitiesOf = (
  draft: ColorDraft,
  refs: readonly string[],
): { allowsGradient: boolean; allowsAlpha: boolean } => {
  const ofDouze = new Map(
    douzeColors(draft).map((color) => [color.ref, color]),
  );
  const has = (ability: 'allowsGradient' | 'allowsAlpha') =>
    refs.every((ref) => ofDouze.get(ref)?.[ability] ?? isRichColorKey(ref));

  return {
    // A gradient that's there already can still be edited.
    allowsGradient:
      has('allowsGradient') || isGradientValue(colorOf(draft, refs[0])),
    allowsAlpha: has('allowsAlpha'),
  };
};
