/**
 * Winter effects' modes and season (docs/winter-effects.md).
 *
 * `auto` shows the snow from 1 December until spring (to the end of
 * February), `on` and `off` always. New installs start on `auto`; settings
 * saved before the modes existed keep their old switch (`on` or `off`).
 */
export type WinterEffectsMode = 'auto' | 'on' | 'off';

export const WINTER_EFFECTS_MODES: readonly WinterEffectsMode[] = [
  'auto',
  'on',
  'off',
];

export const isWinterEffectsMode = (
  value: unknown,
): value is WinterEffectsMode =>
  WINTER_EFFECTS_MODES.includes(value as WinterEffectsMode);

/** December, January and February, in the device's own calendar. */
export const isWinterSeason = (date: Date): boolean => {
  const month = date.getMonth();

  return month === 11 || month <= 1;
};

/**
 * The season a date belongs to, named by the year its December falls in
 * (1 Dec 2026 – 28 Feb 2027 is 2026), so a prompt can run once per winter.
 */
export const winterSeasonKey = (date: Date): number =>
  date.getMonth() === 11 ? date.getFullYear() : date.getFullYear() - 1;

export const isWinterEffectsOn = (
  mode: WinterEffectsMode,
  date: Date,
): boolean => mode === 'on' || (mode === 'auto' && isWinterSeason(date));

/**
 * The mode for settings saved before `winterEffects` existed: the old
 * switch decides (`enableWinterEffects`), and without either the new
 * default stands.
 */
export const resolveWinterEffectsMode = (settings: {
  winterEffects?: unknown;
  enableWinterEffects?: unknown;
}): WinterEffectsMode | undefined => {
  if (isWinterEffectsMode(settings.winterEffects)) {
    return settings.winterEffects;
  }
  if (typeof settings.enableWinterEffects === 'boolean') {
    return settings.enableWinterEffects ? 'on' : 'off';
  }

  return undefined;
};

/** Settings saved before the modes: the switch is there, the mode isn't. */
export const isPreModesWinterSettings = (settings: {
  winterEffects?: unknown;
  enableWinterEffects?: unknown;
}): boolean =>
  !isWinterEffectsMode(settings.winterEffects) &&
  typeof settings.enableWinterEffects === 'boolean';

/**
 * The snowfall intensity saved on the old 1–10 scale, on the new one: the
 * old 10 is the new 7 (8–10 are the blizzard above it), so everyone keeps
 * the snow they chose.
 */
export const rescaleOldSnowfallIntensity = (old: number): number =>
  Number.isFinite(old)
    ? Math.min(7, Math.max(1, Math.round(1 + ((old - 1) * 6) / 9)))
    : 5;
