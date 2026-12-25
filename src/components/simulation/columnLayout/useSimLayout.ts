import { useEffect, useState, useSyncExternalStore } from 'react';

import { useGeneralStore } from '@/state/generalStore';

/** Where this device kept its choice before the setting existed. */
const LEGACY_STORAGE_KEY = 'dp-sim-layout';

export type SimLayout = 'classic' | 'column';

const isSimLayout = (value: string | null): value is SimLayout =>
  value === 'classic' || value === 'column';

/**
 * `?simLayout=classic` / `?simLayout=column` in the URL still set the
 * setting, and a choice this device stored before the setting existed moves
 * into it once. Runs when this module loads, after the settings were read
 * from storage and before anything renders, so the layout never flashes.
 */
const adoptLegacyChoice = () => {
  if (typeof window === 'undefined') return;

  try {
    const param = new URLSearchParams(window.location.search).get('simLayout');
    const stored = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    const choice = isSimLayout(param) ? param : stored;

    window.localStorage.removeItem(LEGACY_STORAGE_KEY);

    if (isSimLayout(choice)) {
      useGeneralStore
        .getState()
        .setSettings({ enableClassicSimulationLayout: choice === 'classic' });
    }
  } catch {
    // Storage can be unavailable (private mode); the setting stays as it is.
  }
};

adoptLegacyChoice();

/**
 * Which simulation layout to render: the column layout, unless the user
 * turned on "Use the classic simulation layout" (Settings → Look & feel).
 * The classic layout is deprecated: new work targets the column layout only.
 */
export const useSimLayout = (): SimLayout =>
  useGeneralStore((state) => state.settings.enableClassicSimulationLayout)
    ? 'classic'
    : 'column';

const DESKTOP_QUERY = '(min-width: 1024px)';

const subscribeDesktop = (onChange: () => void) => {
  const media = window.matchMedia(DESKTOP_QUERY);

  media.addEventListener('change', onChange);

  return () => media.removeEventListener('change', onChange);
};

/**
 * Desktop layout (board + spokesperson column) from 1024px; phones and
 * portrait tablets get the bottom sheet. Synchronous on the first render so
 * the layout never flashes the wrong variant.
 */
export const useIsDesktopLayout = () =>
  useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );

/**
 * A phone on its side (or any short, wide window): too short for the bottom
 * sheet, which took 40% of the height, and the screen a TV shows when the
 * phone is mirrored to it. It gets the desktop arrangement in a compact
 * form instead (docs/simulation-column-layout.md §8): the board scaled to
 * fit beside a narrow column. Touch screens up to 640px tall count (a Pro
 * Max at a smaller Display size), a mouse only under 500px, so laptops with
 * short browser windows keep the desktop layout.
 */
const COMPACT_QUERY = [
  '(orientation: landscape) and (min-width: 560px) and (max-height: 499px)',
  '(orientation: landscape) and (min-width: 560px) and (max-width: 1399px) and (max-height: 639px) and (pointer: coarse)',
].join(', ');

const subscribeCompact = (onChange: () => void) => {
  const media = window.matchMedia(COMPACT_QUERY);

  media.addEventListener('change', onChange);

  return () => media.removeEventListener('change', onChange);
};

export const useIsCompactLayout = () =>
  useSyncExternalStore(
    subscribeCompact,
    () => window.matchMedia(COMPACT_QUERY).matches,
    () => false,
  );

/**
 * The home indicator's height on a phone on its side (`--safe-bottom`), in
 * px: `#main` pads it, but the board's fit measures from the window's
 * bottom edge.
 */
export const useSafeAreaBottom = (enabled: boolean) => {
  const [bottom, setBottom] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setBottom(0);

      return undefined;
    }

    const probe = document.createElement('div');

    probe.style.cssText =
      'position:fixed;visibility:hidden;pointer-events:none;height:var(--safe-bottom,0px);width:0';
    document.body.appendChild(probe);

    const read = () => setBottom(Math.round(probe.offsetHeight));

    read();
    window.addEventListener('resize', read);

    return () => {
      window.removeEventListener('resize', read);
      probe.remove();
    };
  }, [enabled]);

  return bottom;
};
