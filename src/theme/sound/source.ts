import { useMemo } from 'react';

import {
  getOfficialSounds,
  useOfficialSoundsStore,
} from './officialSoundsStore';

import { useGeneralStore } from '@/state/generalStore';
import {
  THEME_SOUND_EVENTS,
  type ThemeSoundEventId,
} from '@/theme/themeSoundEvents';

/*
 * Which sounds the theme on screen has, and whether they may play
 * (docs/sound-library.md §5). A custom theme has its own and never its base
 * year's; an official theme has the set the admin approved for it.
 */

export type ThemeSounds = Partial<
  Record<ThemeSoundEventId, { url: string; delayMs?: number }>
>;

const NO_SOUNDS: ThemeSounds = {};
const HTTPS_URL = /^https:\/\/.+/i;
const MAX_DELAY_MS = 60_000;

type GeneralState = ReturnType<typeof useGeneralStore.getState>;

export const isOfficialTheme = (state: GeneralState) => !state.customTheme;

/** The theme's own slots, as stored. */
const readSlots = (state: GeneralState): ThemeSounds =>
  (state.customTheme
    ? state.customTheme.themeSounds
    : getOfficialSounds(state.themeYear)) ?? NO_SOUNDS;

const hasUrl = (slots: ThemeSounds, moment: ThemeSoundEventId) =>
  HTTPS_URL.test(slots[moment]?.url?.trim() ?? '');

/** One moment's sound, whatever the switches say. */
export const getThemeSound = (moment: ThemeSoundEventId) => {
  const slots = readSlots(useGeneralStore.getState());

  if (!hasUrl(slots, moment)) return null;

  const { url, delayMs } = slots[moment]!;

  return {
    url: url.trim(),
    delayMs:
      typeof delayMs === 'number' && Number.isFinite(delayMs) && delayMs > 0
        ? Math.min(MAX_DELAY_MS, Math.floor(delayMs))
        : 0,
  };
};

/** Sound is on for the kind of theme on screen. */
export const isSoundOn = (state: GeneralState): boolean =>
  isOfficialTheme(state)
    ? state.settings.officialThemeSound === 'on'
    : !state.settings.disableAllThemeAudio;

/** Turns sound on or off for the kind of theme on screen. */
export const setSoundOn = (on: boolean) => {
  const state = useGeneralStore.getState();

  state.setSettings(
    isOfficialTheme(state)
      ? { officialThemeSound: on ? 'on' : 'off' }
      : { disableAllThemeAudio: !on },
  );
};

const toVolume = (percent: number) =>
  Math.min(1, Math.max(0, (Number.isFinite(percent) ? percent : 100) / 100));

/** 0–1, the switch included. */
export const getEffectsVolume = () => {
  const state = useGeneralStore.getState();

  return isSoundOn(state) ? toVolume(state.settings.themeSoundVolume) : 0;
};

export const getMusicVolume = () => {
  const state = useGeneralStore.getState();

  return isSoundOn(state) ? toVolume(state.settings.themeAmbienceVolume) : 0;
};

/** The effects to load for a show: every moment but the music, once each. */
export const getEffectUrls = (): string[] => {
  const slots = readSlots(useGeneralStore.getState());

  return [
    ...new Set(
      THEME_SOUND_EVENTS.filter(
        (moment) => moment !== 'simulationBackground' && hasUrl(slots, moment),
      ).map((moment) => slots[moment]!.url.trim()),
    ),
  ];
};

/** What the sound button, its panel and Settings show. */
export const useThemeSoundState = () => {
  const customTheme = useGeneralStore((state) => state.customTheme);
  const themeYear = useGeneralStore((state) => state.themeYear);
  const isOn = useGeneralStore(isSoundOn);
  const answer = useGeneralStore((state) => state.settings.officialThemeSound);
  const officialThemes = useOfficialSoundsStore((state) => state.themes);

  return useMemo(() => {
    const slots =
      (customTheme
        ? customTheme.themeSounds
        : officialThemes?.[themeYear]?.sounds) ?? NO_SOUNDS;
    const moments = THEME_SOUND_EVENTS.filter((m) => hasUrl(slots, m));

    return {
      hasSound: moments.length > 0,
      hasMusic: moments.includes('simulationBackground'),
      isOn,
      isOfficial: !customTheme,
      /** An official theme with sound, and the fan hasn't said yes or no. */
      isAsking: !customTheme && moments.length > 0 && answer === 'ask',
      /** Changes when the sounds to load do. */
      soundsKey: moments.map((m) => slots[m]!.url).join(' '),
    };
  }, [answer, customTheme, isOn, officialThemes, themeYear]);
};
