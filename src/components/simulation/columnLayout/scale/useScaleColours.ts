import { CSSProperties, useMemo } from 'react';

import { pickTrack } from './scaleColours';

import {
  buildBackgroundColorLookup,
  extractSolidColorFromColorValue,
  getSpecialBackgroundStyle,
} from '@/components/countryItem/utils/gradientUtils';
import { useGeneralStore } from '@/state/generalStore';
import { getThemeInterfaceVars } from '@/theme/oklch';
import { getCustomThemeInterfaceVars } from '@/theme/themeUtils';

/**
 * The bars' colours that classes can't give: the track (`pickTrack`), the
 * leader's outline, and the fills a theme draws as a gradient.
 */
export const useScaleColours = () => {
  const themeYear = useGeneralStore((state) => state.themeYear);
  const customTheme = useGeneralStore((state) => state.customTheme);

  return useMemo(() => {
    const year = customTheme?.baseThemeYear ?? themeYear;
    const overrides = customTheme?.overrides || null;
    const lookup = buildBackgroundColorLookup(overrides, year) ?? {};
    const vars = customTheme
      ? getCustomThemeInterfaceVars(customTheme)
      : getThemeInterfaceVars(themeYear);
    const solid = (key: string) =>
      extractSolidColorFromColorValue(lookup[`countryItem.${key}`]);
    const special = (key: string): CSSProperties | undefined =>
      getSpecialBackgroundStyle(`bg-countryItem-${key}`, overrides, year);
    const { track, outline, ...edges } = pickTrack({
      bar: solid('juryBg'),
      points: solid('juryPointsBg'),
      outline: solid('televoteOutline'),
      lastPoints: solid('juryLastPointsBg'),
      douze: solid('douzePointsBg'),
      surfaces: {
        hue: Number(vars['--prim-hue']),
        lightness: Number(vars['--prim-l']),
        chroma: Number(vars['--prim-c']),
      },
    });

    return {
      ...edges,
      boardStyle: {
        '--scale-track': track,
        '--scale-outline': outline ?? '#fff',
      } as CSSProperties,
      restStyle: special('juryBg'),
      eliminatedStyle: special('unqualifiedBg'),
      douzeStyle: special('douzePointsBg'),
    };
  }, [themeYear, customTheme]);
};
