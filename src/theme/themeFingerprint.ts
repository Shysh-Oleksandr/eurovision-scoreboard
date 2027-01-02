/**
 * Canonical content fingerprint for a theme — two themes with the same
 * fingerprint render identically. Used to detect unmodified remixes so the
 * UI can block publishing a copy that the user didn't actually change.
 *
 * Mirrors the backend canonicalization in
 * douze-points-backend/src/themes/theme-fingerprint.ts. Intentionally EXCLUDES
 * name, description, visibility and other metadata — only visual content.
 */
import { sanitizeDouzeOptions } from '@/douze/options';

export interface ThemeContentInput {
  baseThemeYear?: string;
  hue?: number;
  shadeValue?: number;
  overrides?: Record<string, string> | null;
  /** Resolved background URL/key marker; empty string when none. */
  background?: string;
  /** Portrait background URL marker; empty string when none. */
  backgroundPortrait?: string;
  /** Background video URL/key marker; empty string when none. */
  backgroundVideo?: string;
  pointsContainerShape?: string;
  lastPointsPosition?: string;
  uppercaseEntryName?: boolean;
  juryActivePointsUnderline?: boolean;
  isJuryPointsPanelRounded?: boolean;
  flagShape?: string;
  usePointsCountUpAnimation?: boolean;
  roundedCountryContainer?: boolean;
  rowsTogether?: boolean;
  boardAnimationMode?: string;
  douzePointsAnimationMode?: string;
  voteIntroLook?: string;
  /** the theme editor (douze/options.ts); any shape, sanitized here. */
  douzeOptions?: unknown;
  themeSounds?: Record<
    string,
    { url?: string; delayMs?: number } | null | undefined
  > | null;
  fontAlias?: string;
  fontId?: string | null;
  scoreboardFontAlias?: string | null;
  scoreboardFontId?: string | null;
}

const sortedOverrides = (
  overrides?: Record<string, string> | null,
): Array<[string, string]> =>
  Object.entries(overrides ?? {})
    .filter(([, v]) => Boolean(v))
    .sort(([a], [b]) => a.localeCompare(b));

const normalizedSounds = (
  sounds?: ThemeContentInput['themeSounds'],
): Array<[string, { url: string; delayMs: number }]> =>
  Object.entries(sounds ?? {})
    .filter(([, slot]) => slot && typeof slot.url === 'string' && slot.url)
    .map(([event, slot]) => {
      const s = slot as { url: string; delayMs?: number };

      return [event, { url: s.url, delayMs: s.delayMs ?? 0 }] as [
        string,
        { url: string; delayMs: number },
      ];
    })
    .sort(([a], [b]) => a.localeCompare(b));

/**
 * The animation options in canonical form (sorted parts, rounded numbers,
 * defaults left out), only when there are any, mirroring the backend.
 */
const douzeOptionsEntry = (options: unknown) => {
  const canonical = sanitizeDouzeOptions(options);

  return canonical ? { douzeOptions: canonical } : {};
};

/** Stable, order-independent canonical JSON string for content comparison. */
export const themeContentFingerprint = (input: ThemeContentInput): string =>
  JSON.stringify({
    baseThemeYear: input.baseThemeYear ?? '2026',
    hue: input.hue ?? null,
    shadeValue: input.shadeValue ?? 60,
    overrides: sortedOverrides(input.overrides),
    background: input.background ?? '',
    pointsContainerShape: input.pointsContainerShape ?? null,
    uppercaseEntryName: input.uppercaseEntryName ?? null,
    juryActivePointsUnderline: input.juryActivePointsUnderline ?? null,
    isJuryPointsPanelRounded: input.isJuryPointsPanelRounded ?? null,
    flagShape: input.flagShape ?? null,
    usePointsCountUpAnimation: input.usePointsCountUpAnimation ?? null,
    roundedCountryContainer: input.roundedCountryContainer ?? null,
    boardAnimationMode: input.boardAnimationMode ?? null,
    douzePointsAnimationMode: input.douzePointsAnimationMode ?? null,
    themeSounds: normalizedSounds(input.themeSounds),
    fontAlias: input.fontAlias ?? null,
    fontId: input.fontId || null,
    scoreboardFontAlias: input.scoreboardFontAlias || null,
    scoreboardFontId: input.scoreboardFontId || null,
    // Only present when set, mirroring the backend.
    ...(input.backgroundVideo
      ? { backgroundVideo: input.backgroundVideo }
      : {}),
    ...(input.backgroundPortrait
      ? { backgroundPortrait: input.backgroundPortrait }
      : {}),
    ...douzeOptionsEntry(input.douzeOptions),
    ...(input.lastPointsPosition
      ? { lastPointsPosition: input.lastPointsPosition }
      : {}),
    ...(input.voteIntroLook ? { voteIntroLook: input.voteIntroLook } : {}),
    // `false` counts: it undoes a base theme's own.
    ...(typeof input.rowsTogether === 'boolean'
      ? { rowsTogether: input.rowsTogether }
      : {}),
  });

/**
 * Remove any trailing " (Copy)" repetitions a legacy theme name may carry, so
 * remixing doesn't keep stacking the suffix (e.g. "Aurora (Copy) (Copy)").
 */
export const stripCopySuffix = (name: string): string =>
  name.replace(/(\s*\(Copy\))+\s*$/i, '').trim() || name.trim();
