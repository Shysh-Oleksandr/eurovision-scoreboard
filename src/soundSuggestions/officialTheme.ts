import {
  ASIA_THEME_OPTIONS,
  JESC_THEME_OPTIONS,
  THEME_OPTIONS,
} from '@/data/data';
import { isHostedSound } from '@/soundLibrary/checkSound';
import { THEME_SOUND_EVENTS } from '@/theme/themeSoundEvents';
import type { CustomTheme } from '@/types/customTheme';

const IDS = new Set(
  [...THEME_OPTIONS, ...JESC_THEME_OPTIONS, ...ASIA_THEME_OPTIONS].map(
    ({ value }) => value,
  ),
);

/** The backend refuses fewer. */
export const MIN_SUGGESTED_SOUNDS = 5;

/** The contest a theme's name gives, as the backend reads it. */
const idFromName = (name: string) => {
  const year = /\b(20[012]\d)\b/.exec(name)?.[1];

  if (!year) return undefined;
  if (/junior|jesc/i.test(name)) return `JESC-${year}`;

  return /asia/i.test(name) ? `ASIA-${year}` : year;
};

/**
 * The official theme a fan's theme is meant for: by its name, then by the
 * one it's based on. A name with a year of its own that has no official
 * theme says it isn't the base's.
 */
export const officialThemeFor = ({
  name,
  baseThemeYear,
}: Pick<CustomTheme, 'name' | 'baseThemeYear'>): string => {
  const id = idFromName(name) ?? baseThemeYear;

  return IDS.has(id) ? id : '';
};

/** Its sounds that can be suggested: files of ours. */
export const countSuggestibleSounds = ({
  themeSounds,
}: Pick<CustomTheme, 'themeSounds'>) =>
  THEME_SOUND_EVENTS.filter((moment) =>
    isHostedSound(themeSounds?.[moment]?.url ?? ''),
  ).length;

export const canSuggestSounds = (theme: Pick<CustomTheme, 'themeSounds'>) =>
  countSuggestibleSounds(theme) >= MIN_SUGGESTED_SOUNDS;
