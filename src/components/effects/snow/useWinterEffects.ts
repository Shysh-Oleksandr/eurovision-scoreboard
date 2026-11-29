'use client';

import { isWinterEffectsOn } from './season';

import { useGeneralStore } from '@/state/generalStore';

/**
 * Whether the snow shows now: the mode, and for `auto` today's date
 * (1 December until spring). Read on render: the season can only change at
 * midnight, and the next render picks it up.
 */
export const useWinterEffects = (): boolean => {
  const mode = useGeneralStore((state) => state.settings.winterEffects);

  return isWinterEffectsOn(mode ?? 'auto', new Date());
};

/** The falling snow shows: winter effects on and the Falling snow switch. */
export const useSnowfallShown = (): boolean => {
  const isOn = useWinterEffects();
  const snowfall = useGeneralStore((state) => state.settings.winterSnowfall);

  return isOn && snowfall !== false;
};

/** The snow on panels and buttons shows: winter effects on and its switch. */
export const useSnowCapsShown = (): boolean => {
  const isOn = useWinterEffects();
  const snowCaps = useGeneralStore((state) => state.settings.winterSnowCaps);

  return isOn && snowCaps !== false;
};
