import { useMemo } from 'react';

import type { SettingsEnv } from './model/types';

import { useHasFinePointer } from '@/hooks/useHasFinePointer';
import { isDisplaySizeSupported } from '@/native/displaySize';
import { IS_NATIVE_APP } from '@/native/platform';
import { useThemeSoundState } from '@/theme/sound/source';

/** What this device can do: which settings it has. */
export const useSettingsEnv = (): SettingsEnv => {
  const { hasMusic } = useThemeSoundState();
  const hasFinePointer = useHasFinePointer();

  return useMemo(
    () => ({
      hasThemeMusic: hasMusic,
      isNativeApp: IS_NATIVE_APP,
      hasFinePointer,
      displaySizeSupported: isDisplaySizeSupported(),
    }),
    [hasMusic, hasFinePointer],
  );
};
