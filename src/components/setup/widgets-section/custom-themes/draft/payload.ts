import { themeFontFields } from '../fonts/themeFonts';
import { themeSoundsOfSlots, themeSoundsPatch } from '../sounds/soundSlots';

import {
  activeDouzeOptions,
  baseOptions,
  DEFAULT_SHADE,
  fontRefs,
  THEME_OPTION_KEYS,
  type ThemeDraft,
  type ThemeOptionKey,
} from './model';

import type { CreateThemeInput, UpdateThemeInput } from '@/api/themes';
import { normalizeFontAlias } from '@/theme/fontAliases';
import { themeContentFingerprint } from '@/theme/themeFingerprint';
import { resolveThemeSpecificsForCustomTheme } from '@/theme/themeSpecifics';
import type { CustomTheme } from '@/types/customTheme';

/** The theme has its own value, which a null in an update removes. */
const hasOwn = (theme: CustomTheme, key: ThemeOptionKey) =>
  (theme[key] ?? null) !== null ||
  (theme.themeSpecifics?.[key] ?? null) !== null;

/** Options that differ from the base's; null for what goes back to it. */
const optionsPayload = (draft: ThemeDraft, original: CustomTheme | null) => {
  const base = baseOptions(draft.baseThemeYear);
  const payload: Partial<Record<ThemeOptionKey, unknown>> = {};

  for (const key of THEME_OPTION_KEYS) {
    if (draft.options[key] !== base[key]) payload[key] = draft.options[key];
    else if (original && hasOwn(original, key)) payload[key] = null;
  }

  return payload;
};

/**
 * A link that changed; '' removes it. Not sent while a file is picked: the
 * upload after the save replaces whatever was there.
 */
const linkPayload = (
  key: 'backgroundImagePortraitUrl' | 'backgroundVideoUrl',
  { url, file }: ThemeDraft['backgrounds']['video'],
  original: CustomTheme | null,
) => {
  const next = url.trim();

  return !file && next !== (original?.[key] || '') ? { [key]: next } : {};
};

/** A slot's value, or null to clear one the theme had. */
const orClear = <T>(value: T | undefined, had: unknown) =>
  value ?? (had ? null : undefined);

/**
 * What a save sends. A new theme: only what differs from its base. A saved
 * one (`original`): null too, for what was set before and no longer is.
 */
export function themePayload(
  draft: ThemeDraft,
  original: null,
): CreateThemeInput;
export function themePayload(
  draft: ThemeDraft,
  original: CustomTheme,
): UpdateThemeInput;
export function themePayload(
  draft: ThemeDraft,
  original: CustomTheme | null,
): CreateThemeInput | UpdateThemeInput {
  const fonts = themeFontFields(draft.fonts);
  const sounds = themeSoundsPatch(
    draft.sounds,
    original?.themeSounds,
    !!original,
  );

  return {
    name: draft.name,
    description: draft.description,
    baseThemeYear: draft.baseThemeYear,
    hue: draft.hue,
    shadeValue: draft.shadeValue,
    isPublic: draft.isPublic,
    backgroundImageUrl: draft.backgrounds.image.url,
    overrides: draft.overrides,
    ...linkPayload(
      'backgroundImagePortraitUrl',
      draft.backgrounds.portrait,
      original,
    ),
    ...linkPayload('backgroundVideoUrl', draft.backgrounds.video, original),
    groupId: orClear(draft.groupId || undefined, original?.groupId),
    // Someone else's font (a remix) is copied into the account server-side.
    fontAlias: fonts.fontAlias,
    fontId: orClear(fonts.fontId, original?.fontId),
    scoreboardFontAlias: orClear(
      fonts.scoreboardFontAlias,
      original?.scoreboardFontAlias,
    ),
    scoreboardFontId: orClear(
      fonts.scoreboardFontId,
      original?.scoreboardFontId,
    ),
    ...optionsPayload(draft, original),
    douzeOptions: orClear(
      activeDouzeOptions(draft) ?? undefined,
      original?.douzeOptions,
    ),
    ...(Object.keys(sounds).length > 0 ? { themeSounds: sounds } : {}),
  } as CreateThemeInput | UpdateThemeInput;
}

/** Stands for a picked file: always a change. */
const FILE = '__file__';

/**
 * The copy looks exactly like its source. It can be kept, but not made
 * public: that would only clutter Community.
 */
export const isUnchangedRemix = (
  draft: ThemeDraft,
  source: CustomTheme,
): boolean => {
  const { image, portrait, video } = draft.backgrounds;
  const specifics = resolveThemeSpecificsForCustomTheme(source);

  return (
    themeContentFingerprint({
      ...draft.options,
      baseThemeYear: draft.baseThemeYear,
      hue: draft.hue,
      shadeValue: draft.shadeValue,
      overrides: draft.overrides,
      background: image.file ? FILE : image.url,
      backgroundPortrait: portrait.file ? FILE : portrait.url.trim(),
      backgroundVideo: video.file ? FILE : video.url.trim(),
      douzeOptions: activeDouzeOptions(draft),
      themeSounds: themeSoundsOfSlots(draft.sounds, FILE),
      ...fontRefs(draft),
    }) ===
    themeContentFingerprint({
      ...specifics,
      baseThemeYear: source.baseThemeYear,
      hue: source.hue,
      shadeValue: source.shadeValue ?? DEFAULT_SHADE,
      overrides: source.overrides,
      background: source.backgroundImageUrl || '',
      backgroundPortrait: source.backgroundImagePortraitUrl || '',
      backgroundVideo: source.backgroundVideoUrl || '',
      themeSounds: source.themeSounds,
      fontAlias: normalizeFontAlias(specifics.fontAlias),
      fontId: source.fontId,
      scoreboardFontAlias: source.scoreboardFontAlias,
      scoreboardFontId: source.scoreboardFontId,
    })
  );
};
