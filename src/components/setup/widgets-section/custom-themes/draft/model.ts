import {
  changeBaseFonts,
  openThemeFonts,
  themeFontFields,
  type ThemeFontsDraft,
} from '../fonts/themeFonts';
import type { SoundSlots } from '../sounds/soundSlots';
import { slotsFromTheme } from '../sounds/soundSlots';

import { type DouzeOptions, restrictDouzeOptions } from '@/douze/options';
import { getDouzeOptionsSupport } from '@/douze/registry';
import { getThemeForYear } from '@/theme/themes';
import {
  resolveThemeSpecificsForBaseThemeYear,
  resolveThemeSpecificsForCustomTheme,
} from '@/theme/themeSpecifics';
import type { ThemeSpecifics } from '@/theme/types';
import type { CustomTheme } from '@/types/customTheme';

/*
 * A theme while it's edited, as one plain object: what the sections read,
 * what undo steps through and what a device draft keeps. Nothing here knows
 * about React; docs/theme-editor.md.
 */

/** The options that come from the base theme until they're changed. */
export const THEME_OPTION_KEYS = [
  'uppercaseEntryName',
  'pointsContainerShape',
  'lastPointsPosition',
  'flagShape',
  'juryActivePointsUnderline',
  'isJuryPointsPanelRounded',
  'usePointsCountUpAnimation',
  'roundedCountryContainer',
  'rowsTogether',
  'boardAnimationMode',
  'douzePointsAnimationMode',
  'voteIntroLook',
] as const satisfies readonly (keyof ThemeSpecifics)[];

export type ThemeOptionKey = (typeof THEME_OPTION_KEYS)[number];
export type ThemeOptions = Pick<ThemeSpecifics, ThemeOptionKey>;

/** A picture or a video: a link, or a picked file that uploads on save. */
export interface DraftMedia {
  /** Empty while there's a file. */
  url: string;
  file: File | null;
}

export type BackgroundSlot = 'image' | 'portrait' | 'video';

export interface ThemeDraft {
  name: string;
  description: string;
  groupId: string;
  isPublic: boolean;
  baseThemeYear: string;
  /** The interface colour. */
  hue: number;
  shadeValue: number;
  options: ThemeOptions;
  /**
   * May hold choices only another animation offers, so switching back
   * brings them back; `activeDouzeOptions` is what plays and is saved.
   */
  douzeOptions: DouzeOptions | null;
  /** Colours that differ from the base theme's, by `countryItem.juryBg`. */
  overrides: Record<string, string>;
  backgrounds: Record<BackgroundSlot, DraftMedia>;
  sounds: SoundSlots;
  fonts: ThemeFontsDraft;
}

/** Someone else's theme (or your own, duplicated) saved as a new one. */
export type ThemeDraftMode = 'new' | 'edit' | 'remix';

export const DEFAULT_SHADE = 60;

const optionsOf = (specifics: ThemeSpecifics): ThemeOptions =>
  Object.fromEntries(
    THEME_OPTION_KEYS.map((key) => [key, specifics[key]]),
  ) as unknown as ThemeOptions;

/** The options a base theme brings. */
export const baseOptions = (year: string): ThemeOptions =>
  optionsOf(resolveThemeSpecificsForBaseThemeYear(year));

/** The base theme's own interface colour. */
export const baseInterfaceColor = (
  year: string,
): Pick<ThemeDraft, 'hue' | 'shadeValue'> => {
  const hue = /^hsl\(\s*([\d.]+)\s*,/i.exec(
    getThemeForYear(year).colors.primary[800],
  );

  return { hue: hue ? parseFloat(hue[1]) : 270, shadeValue: DEFAULT_SHADE };
};

const isBaseInterfaceColor = (draft: ThemeDraft) => {
  const base = baseInterfaceColor(draft.baseThemeYear);

  return (
    Math.abs(draft.hue - base.hue) < 0.01 &&
    Math.abs(draft.shadeValue - base.shadeValue) < 0.01
  );
};

/** The interface colour was set by hand: it stays when the base changes. */
export const hasOwnInterfaceColor = (draft: ThemeDraft): boolean =>
  !isBaseInterfaceColor(draft);

const link = (url: string | undefined): DraftMedia => ({
  url: url || '',
  file: null,
});

/** A new theme on `baseThemeYear`, or a saved one to change or to copy. */
export const draftFromTheme = (
  theme: CustomTheme | null | undefined,
  mode: ThemeDraftMode,
  baseThemeYear: string,
): ThemeDraft => {
  if (!theme) {
    const specifics = resolveThemeSpecificsForBaseThemeYear(baseThemeYear);

    return {
      name: '',
      description: '',
      groupId: '',
      isPublic: true,
      baseThemeYear,
      ...baseInterfaceColor(baseThemeYear),
      options: optionsOf(specifics),
      douzeOptions: specifics.douzeOptions ?? null,
      overrides: {},
      backgrounds: { image: link(''), portrait: link(''), video: link('') },
      sounds: {},
      fonts: openThemeFonts(specifics),
    };
  }

  const specifics = resolveThemeSpecificsForCustomTheme(theme);

  return {
    name: theme.name,
    description: theme.description || '',
    groupId: theme.groupId || '',
    // A copy starts private: "Remix" isn't a public re-save.
    isPublic: mode === 'edit' ? theme.isPublic : false,
    baseThemeYear: theme.baseThemeYear,
    hue: theme.hue,
    shadeValue: theme.shadeValue ?? DEFAULT_SHADE,
    options: optionsOf(specifics),
    douzeOptions: specifics.douzeOptions ?? null,
    overrides: theme.overrides || {},
    backgrounds: {
      image: link(theme.backgroundImageUrl),
      portrait: link(theme.backgroundImagePortraitUrl),
      video: link(theme.backgroundVideoUrl),
    },
    sounds: slotsFromTheme(theme.themeSounds),
    fonts: openThemeFonts(
      resolveThemeSpecificsForBaseThemeYear(theme.baseThemeYear),
      theme,
      specifics,
    ),
  };
};

/** What the 12 points animation plays with, and what is saved. */
export const activeDouzeOptions = (
  draft: Pick<ThemeDraft, 'douzeOptions' | 'options'>,
): DouzeOptions | null =>
  restrictDouzeOptions(
    draft.douzeOptions,
    getDouzeOptionsSupport(draft.options.douzePointsAnimationMode),
  );

/**
 * Another base theme. What was changed by hand stays (a value that differs
 * from the old base's), the rest follows; colour overrides stay.
 */
export const changeBase = (draft: ThemeDraft, year: string): ThemeDraft => {
  const from = baseOptions(draft.baseThemeYear);
  const specifics = resolveThemeSpecificsForBaseThemeYear(year);
  const to = optionsOf(specifics);
  const options = Object.fromEntries(
    THEME_OPTION_KEYS.map((key) => [
      key,
      draft.options[key] === from[key] ? to[key] : draft.options[key],
    ]),
  ) as unknown as ThemeOptions;

  return {
    ...draft,
    baseThemeYear: year,
    ...(isBaseInterfaceColor(draft) ? baseInterfaceColor(year) : {}),
    options,
    fonts: changeBaseFonts(draft.fonts, specifics),
  };
};

/**
 * Back to the base theme: every change to the look goes, the name and
 * details stay.
 */
export const resetToBase = (draft: ThemeDraft): ThemeDraft => {
  const { name, description, groupId, isPublic, baseThemeYear } = draft;
  const fresh = draftFromTheme(null, 'new', baseThemeYear);
  const reset: ThemeDraft = {
    ...fresh,
    name,
    description,
    groupId,
    isPublic,
    fonts: { ...fresh.fonts, initial: draft.fonts.initial },
  };

  // Already there: no step for Undo.
  return isDirty(draft, reset) ? reset : draft;
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !(value instanceof Blob);

/** Deep equality, with files by identity and absent like undefined. */
const isSame = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true;
  if (!isPlainObject(a) || !isPlainObject(b)) return false;

  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) =>
    isSame(a[key], b[key]),
  );
};

/** Which fonts a draft uses, without their names and files. */
export const fontRefs = (draft: ThemeDraft) => ({
  ...themeFontFields(draft.fonts),
  customFonts: undefined,
});

/** The draft as far as a save goes: an edited font file is saved already. */
const comparable = (draft: ThemeDraft) => ({
  ...draft,
  fonts: fontRefs(draft),
});

export const isDirty = (draft: ThemeDraft, start: ThemeDraft): boolean =>
  draft !== start && !isSame(comparable(draft), comparable(start));
