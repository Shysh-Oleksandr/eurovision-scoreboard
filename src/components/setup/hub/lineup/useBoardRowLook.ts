import { CSSProperties, useMemo } from 'react';

import { getSpecialBackgroundStyle } from '@/components/countryItem/utils/gradientUtils';
import { BaseCountry } from '@/models';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { sharesOneFlag } from '@/sharedFlag/sharesOneFlag';
import { useGeneralStore } from '@/state/generalStore';
import { FlagShape, PointsContainerShape } from '@/theme/types';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

/**
 * How a stage tile mirrors the theme's jury-state board row: row shape, case
 * and flag shape from the theme specifics, plus inline backgrounds for the
 * colours tw-colors can't express (gradients, alpha).
 */
export type BoardRowLook = {
  rounded: boolean;
  uppercase: boolean;
  flagShape: FlagShape;
  minimalisticFlags: boolean;
  pointsShape: PointsContainerShape;
  rowStyle?: CSSProperties;
  placeStyle?: CSSProperties;
};

/**
 * The active theme's board row look. For a list of `entries` that all have
 * the same flag, or inside a scope that leaves it out, it has none
 * (docs/shared-flag.md).
 */
export const useBoardRowLook = (
  entries?: readonly BaseCountry[],
): BoardRowLook => {
  const isInScope = useSharedFlag() !== null;
  const isShared = useMemo(
    () => (entries ? sharesOneFlag(entries) : isInScope),
    [entries, isInScope],
  );
  const {
    uppercaseEntryName,
    flagShape: themeFlagShape,
    pointsContainerShape,
    roundedCountryContainer,
  } = useThemeSpecifics();
  const flagShape = isShared ? 'none' : themeFlagShape;
  const minimalisticFlags = useGeneralStore(
    (s) => s.settings.enableMinimalisticFlags,
  );
  const overrides = useGeneralStore((s) => s.customTheme?.overrides || null);
  const themeYear = useGeneralStore(
    (s) => s.customTheme?.baseThemeYear ?? s.themeYear,
  );

  return useMemo(
    () => ({
      rounded: roundedCountryContainer,
      uppercase: uppercaseEntryName,
      flagShape,
      minimalisticFlags,
      pointsShape: pointsContainerShape,
      rowStyle: getSpecialBackgroundStyle(
        'bg-countryItem-juryBg',
        overrides,
        themeYear,
      ),
      placeStyle: getSpecialBackgroundStyle(
        'bg-countryItem-juryPlaceContainerBg',
        overrides,
        themeYear,
      ),
    }),
    [
      roundedCountryContainer,
      uppercaseEntryName,
      flagShape,
      minimalisticFlags,
      pointsContainerShape,
      overrides,
      themeYear,
    ],
  );
};
