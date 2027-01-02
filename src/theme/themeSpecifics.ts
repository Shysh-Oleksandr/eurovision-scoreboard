import { normalizeFontAlias } from './fontAliases';
import { getThemeForYear } from './themes';
import {
  DouzePointsAnimationMode,
  FlagShape,
  LastPointsPosition,
  ThemeSpecifics,
} from './types';

import { sanitizeDouzeOptions } from '@/douze/options';
import { CustomTheme } from '@/types/customTheme';
import { isVoteIntroLook } from '@/voteIntro/looks';

export const DEFAULT_THEME_SPECIFICS: ThemeSpecifics = {
  flagShape: 'big-rectangle',
  pointsContainerShape: 'triangle',
  lastPointsPosition: 'total',
  boardAnimationMode: 'teleport',
  douzePointsAnimationMode: 'heartsGrid',
  voteIntroLook: 'bands',
  uppercaseEntryName: true,
  juryActivePointsUnderline: true,
  isJuryPointsPanelRounded: false,
  usePointsCountUpAnimation: true,
  roundedCountryContainer: false,
  rowsTogether: false,
};

const BOARD_ANIMATION_MODES = ['flip', 'teleport'] as const;

/** In the custom-theme editor's order. Mirrored by the backend's THEME_LAST_POINTS_POSITIONS. */
export const LAST_POINTS_POSITIONS = [
  'total',
  'flag',
  'flagFlip',
] as const satisfies readonly LastPointsPosition[];

const isLastPointsPosition = (value: unknown): value is LastPointsPosition =>
  typeof value === 'string' &&
  (LAST_POINTS_POSITIONS as readonly string[]).includes(value);

/**
 * Last points can sit over the flag only on square rows with a flag: a pill
 * row (2026) keeps a column for them beside the total. The theme editor
 * offers the choice only then.
 */
export const canShowLastPointsOverFlag = (
  flagShape: FlagShape,
  roundedCountryContainer: boolean,
) => flagShape !== 'none' && !roundedCountryContainer;

/** Where a row actually shows its last points. */
export const resolveLastPointsPosition = ({
  lastPointsPosition,
  flagShape,
  roundedCountryContainer,
}: Pick<
  ThemeSpecifics,
  'lastPointsPosition' | 'flagShape' | 'roundedCountryContainer'
>): LastPointsPosition =>
  canShowLastPointsOverFlag(flagShape, roundedCountryContainer)
    ? lastPointsPosition
    : 'total';

/**
 * Whether the theme's scoreboard rows touch (docs/theme-animations-and-specifics.md
 * §12). Pills can't: a theme with both options has pills.
 */
export const areRowsTogether = ({
  rowsTogether,
  roundedCountryContainer,
}: Pick<ThemeSpecifics, 'rowsTogether' | 'roundedCountryContainer'>) =>
  rowsTogether && !roundedCountryContainer;

/**
 * Douze animations a theme may use, in the custom-theme editor's order: by
 * the year of the show each recreates (its label's "(ESC 2024)"; a test
 * keeps it sorted). Mirrored by the backend's
 * THEME_DOUZE_POINTS_ANIMATION_MODES.
 */
export const DOUZE_POINTS_ANIMATION_MODES = [
  'year2013',
  'year2016',
  'year2017',
  'year2018',
  'year2019',
  'year2021',
  'year2022',
  'parallelograms',
  'year2023',
  'year2024',
  'heartsGrid',
  'year2026',
] as const satisfies readonly DouzePointsAnimationMode[];

const isBoardAnimationMode = (
  value: unknown,
): value is (typeof BOARD_ANIMATION_MODES)[number] => {
  return (
    typeof value === 'string' && BOARD_ANIMATION_MODES.includes(value as any)
  );
};

const isDouzePointsAnimationMode = (
  value: unknown,
): value is (typeof DOUZE_POINTS_ANIMATION_MODES)[number] => {
  return (
    typeof value === 'string' &&
    DOUZE_POINTS_ANIMATION_MODES.includes(value as any)
  );
};

const sanitizeThemeSpecifics = (
  specifics: Partial<ThemeSpecifics> | null | undefined,
): Partial<ThemeSpecifics> => {
  if (!specifics) {
    return {};
  }

  const sanitized: Partial<ThemeSpecifics> = {};

  if (specifics.flagShape) {
    sanitized.flagShape = specifics.flagShape;
  }

  if (specifics.pointsContainerShape) {
    sanitized.pointsContainerShape = specifics.pointsContainerShape;
  }

  if (isLastPointsPosition(specifics.lastPointsPosition)) {
    sanitized.lastPointsPosition = specifics.lastPointsPosition;
  }

  if (isBoardAnimationMode(specifics.boardAnimationMode)) {
    sanitized.boardAnimationMode = specifics.boardAnimationMode;
  }

  if (isDouzePointsAnimationMode(specifics.douzePointsAnimationMode)) {
    sanitized.douzePointsAnimationMode = specifics.douzePointsAnimationMode;
  }

  if (isVoteIntroLook(specifics.voteIntroLook)) {
    sanitized.voteIntroLook = specifics.voteIntroLook;
  }

  if (typeof specifics.uppercaseEntryName === 'boolean') {
    sanitized.uppercaseEntryName = specifics.uppercaseEntryName;
  }

  if (typeof specifics.juryActivePointsUnderline === 'boolean') {
    sanitized.juryActivePointsUnderline = specifics.juryActivePointsUnderline;
  }

  if (typeof specifics.isJuryPointsPanelRounded === 'boolean') {
    sanitized.isJuryPointsPanelRounded = specifics.isJuryPointsPanelRounded;
  }

  if (typeof specifics.usePointsCountUpAnimation === 'boolean') {
    sanitized.usePointsCountUpAnimation = specifics.usePointsCountUpAnimation;
  }

  if (typeof specifics.roundedCountryContainer === 'boolean') {
    sanitized.roundedCountryContainer = specifics.roundedCountryContainer;
  }

  if (typeof specifics.rowsTogether === 'boolean') {
    sanitized.rowsTogether = specifics.rowsTogether;
  }

  if (specifics.fontAlias) {
    sanitized.fontAlias = normalizeFontAlias(specifics.fontAlias);
  }

  if (specifics.scoreboardFontAlias) {
    sanitized.scoreboardFontAlias = normalizeFontAlias(
      specifics.scoreboardFontAlias,
    );
  }

  const douzeOptions = sanitizeDouzeOptions(specifics.douzeOptions);

  if (douzeOptions) {
    sanitized.douzeOptions = douzeOptions;
  }

  return sanitized;
};

const mapLegacyCustomThemeSpecifics = (
  customTheme: CustomTheme | null,
): Partial<ThemeSpecifics> => {
  if (!customTheme) {
    return {};
  }

  return {
    flagShape: customTheme.flagShape,
    pointsContainerShape: customTheme.pointsContainerShape,
    lastPointsPosition: customTheme.lastPointsPosition,
    boardAnimationMode: customTheme.boardAnimationMode,
    douzePointsAnimationMode: customTheme.douzePointsAnimationMode,
    voteIntroLook: customTheme.voteIntroLook,
    uppercaseEntryName: customTheme.uppercaseEntryName,
    juryActivePointsUnderline: customTheme.juryActivePointsUnderline,
    isJuryPointsPanelRounded: customTheme.isJuryPointsPanelRounded,
    usePointsCountUpAnimation: customTheme.usePointsCountUpAnimation,
    roundedCountryContainer: customTheme.roundedCountryContainer,
    rowsTogether: customTheme.rowsTogether,
    fontAlias: customTheme.fontAlias,
    scoreboardFontAlias: customTheme.scoreboardFontAlias,
    douzeOptions: customTheme.douzeOptions ?? undefined,
  };
};

export const resolveThemeSpecifics = (
  defaultThemeSpecifics: Partial<ThemeSpecifics> | undefined,
  customTheme: CustomTheme | null,
): ThemeSpecifics => {
  return {
    ...DEFAULT_THEME_SPECIFICS,
    ...sanitizeThemeSpecifics(defaultThemeSpecifics),
    ...sanitizeThemeSpecifics(mapLegacyCustomThemeSpecifics(customTheme)),
    ...sanitizeThemeSpecifics(customTheme?.themeSpecifics),
  };
};

/**
 * Specifics laid over the active theme's for this launch only: the apps'
 * safe relaunch (`src/native/safeLaunch.ts`) mounts the board without the
 * flip animation and the theme's douze overlay after a crash at a stage's
 * start. Theme previews and editors don't read it.
 */
let activeThemeOverride: Partial<ThemeSpecifics> | null = null;

export const setActiveThemeSpecificsOverride = (
  override: Partial<ThemeSpecifics> | null,
) => {
  activeThemeOverride = override;
};

export const resolveThemeSpecificsForGeneralState = ({
  themeYear,
  customTheme,
}: {
  themeYear: string;
  customTheme: CustomTheme | null;
}): ThemeSpecifics => {
  const baseThemeYear = customTheme?.baseThemeYear ?? themeYear;
  const baseTheme = getThemeForYear(baseThemeYear);
  const specifics = resolveThemeSpecifics(
    baseTheme.themeSpecifics,
    customTheme,
  );

  return activeThemeOverride
    ? { ...specifics, ...activeThemeOverride }
    : specifics;
};

export const resolveThemeSpecificsForCustomTheme = (
  customTheme: CustomTheme,
): ThemeSpecifics => {
  const baseTheme = getThemeForYear(customTheme.baseThemeYear);

  return resolveThemeSpecifics(baseTheme.themeSpecifics, customTheme);
};

export const resolveThemeSpecificsForBaseThemeYear = (
  baseThemeYear: string,
): ThemeSpecifics => {
  const baseTheme = getThemeForYear(baseThemeYear);

  return resolveThemeSpecifics(baseTheme.themeSpecifics, null);
};
