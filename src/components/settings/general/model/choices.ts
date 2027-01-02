import type { Settings } from '@/state/generalStore';

/**
 * A setting picked from a list. One stored key, or several that only make
 * sense together (a switch and its style): the keys stay as they always were,
 * for synced accounts and older app versions.
 */
export interface SettingChoice {
  get: (settings: Settings) => string;
  set: (value: string) => Partial<Settings>;
}

type StringSettingKey = {
  [K in keyof Settings]: Settings[K] extends string ? K : never;
}[keyof Settings];

/** The stored value itself. */
export const keyChoice = (key: StringSettingKey): SettingChoice => ({
  get: (settings) => settings[key],
  set: (value) => ({ [key]: value } as Partial<Settings>),
});

/** Several keys as one list. `get` comes from the first match, top to bottom. */
const mergedChoice = <T extends string>(
  get: (settings: Settings) => T,
  values: Record<T, Partial<Settings>>,
): SettingChoice => ({
  get,
  set: (value) => values[value as T],
});

/** The scale countdown takes the place of every other way. */
export const juryPointsChoice = mergedChoice(
  (s) => (s.enableJuryScaleReveal ? 'scale' : s.juryPointsReveal),
  {
    individual: {
      enableJuryScaleReveal: false,
      juryPointsReveal: 'individual',
    },
    grouped: { enableJuryScaleReveal: false, juryPointsReveal: 'grouped' },
    list: { enableJuryScaleReveal: false, juryPointsReveal: 'list' },
    scale: { enableJuryScaleReveal: true },
  },
);

export const presentationsChoice = mergedChoice(
  (s) =>
    !s.presentationModeEnabled
      ? 'off'
      : s.autoStartPresentation
      ? 'auto'
      : 'button',
  {
    button: { presentationModeEnabled: true, autoStartPresentation: false },
    auto: { presentationModeEnabled: true, autoStartPresentation: true },
    off: { presentationModeEnabled: false, autoStartPresentation: false },
  },
);

export const televoteOrderChoice = mergedChoice(
  (s) => (s.revealTelevoteLowestToHighest ? 'lowest' : 'jury'),
  {
    jury: { revealTelevoteLowestToHighest: false },
    lowest: { revealTelevoteLowestToHighest: true },
  },
);

export const finalRevealChoice = mergedChoice(
  (s) => (s.enableFinalReveal ? s.finalRevealStyle : 'off'),
  {
    ladder: { enableFinalReveal: true, finalRevealStyle: 'ladder' },
    bar: { enableFinalReveal: true, finalRevealStyle: 'bar' },
    side: { enableFinalReveal: true, finalRevealStyle: 'side' },
    off: { enableFinalReveal: false },
  },
);

export const winnerChoice = mergedChoice(
  (s) => (s.showWinnerModal ? s.winnerPopupStyle : 'off'),
  {
    flag: { showWinnerModal: true, winnerPopupStyle: 'flag' },
    row: { showWinnerModal: true, winnerPopupStyle: 'row' },
    off: { showWinnerModal: false },
  },
);

export const confettiChoice = mergedChoice(
  (s) => (s.showWinnerConfetti ? s.winnerConfettiColors : 'off'),
  {
    rainbow: { showWinnerConfetti: true, winnerConfettiColors: 'rainbow' },
    theme: { showWinnerConfetti: true, winnerConfettiColors: 'theme' },
    flag: { showWinnerConfetti: true, winnerConfettiColors: 'flag' },
    off: { showWinnerConfetti: false },
  },
);

/** An edition's logo needs the host's switch on too (`useEditionLogo`). */
export const headerPictureChoice = mergedChoice(
  (s) =>
    !s.showHostingCountryLogo ? 'none' : s.showEditionLogos ? 'logo' : 'host',
  {
    logo: { showHostingCountryLogo: true, showEditionLogos: true },
    host: { showHostingCountryLogo: true, showEditionLogos: false },
    none: { showHostingCountryLogo: false },
  },
);

export const placesChoice = mergedChoice(
  (s) =>
    !s.alwaysShowRankings
      ? 'end'
      : s.showRankChangeIndicator
      ? 'arrows'
      : 'plain',
  {
    arrows: { alwaysShowRankings: true, showRankChangeIndicator: true },
    plain: { alwaysShowRankings: true, showRankChangeIndicator: false },
    end: { alwaysShowRankings: false },
  },
);

export const listFlagsChoice = mergedChoice(
  (s) =>
    !s.shouldShowHeartFlagIcon
      ? 'flag'
      : s.shouldUse2026WhiteHeartFlags
      ? 'white'
      : 'heart',
  {
    heart: {
      shouldShowHeartFlagIcon: true,
      shouldUse2026WhiteHeartFlags: false,
    },
    white: {
      shouldShowHeartFlagIcon: true,
      shouldUse2026WhiteHeartFlags: true,
    },
    flag: { shouldShowHeartFlagIcon: false },
  },
);

/** `theme`, or one font for every theme. */
export const fontChoice: SettingChoice = {
  get: (s) => (s.overrideThemeFont ? s.overrideThemeFontAlias : 'theme'),
  set: (value) =>
    value === 'theme'
      ? { overrideThemeFont: false }
      : { overrideThemeFont: true, overrideThemeFontAlias: value },
};
