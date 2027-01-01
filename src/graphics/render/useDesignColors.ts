import { useEffect, useMemo, useState } from 'react';

import { Design, FlagElement, walkElements } from '../model/design';
import {
  DesignColors,
  designColors,
  usesDesignColors,
} from '../model/designColors';
import { designThemeFromActive } from '../model/designTheme';
import { collectScoreboards, findElement } from '../model/elements';

import { useDesignData } from './DesignDataContext';

import { loadFlagColors } from '@/components/effects/confetti/confettiColors';
import { getEntryColorsByCode } from '@/data/countries/entryColors';
import { countryFlagCode } from '@/data/countries/entryOverrides';
import { getFlagColors } from '@/data/countries/flagColors';
import { orderFlagColors } from '@/helpers/dominantColors';
import {
  flagSourceCode,
  getFlagPathForImageGeneration,
} from '@/helpers/getFlagPath';
import type { BaseCountry } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';

type Flagged = Pick<BaseCountry, 'code' | 'flag'>;

/** Flag pictures already read, by address. */
const read = new Map<string, string[]>();

const firstFlag = (design: Design): FlagElement | null => {
  const [stored] =
    design.country?.kind === 'one' ? design.country.flags ?? [] : [];
  const own = stored ? findElement(design.elements, stored)?.el : undefined;

  if (own?.type === 'flag') return own;
  let first: FlagElement | null = null;

  walkElements(design.elements, (el) => {
    if (!first && el.type === 'flag' && !el.hidden) first = el;
  });

  return first;
};

/** A ranking takes its colours from its first place. */
const isRanking = (design: Design) =>
  collectScoreboards(design.elements).some(
    (el) => el.look === 'plain' || el.look === 'fill',
  );

/**
 * The colours `var(--flag-…)` and `var(--design-…)` stand for in a design, or
 * null when it uses none. `isReading`: its country's flag is a picture that
 * isn't read yet, so exports wait.
 */
export function useDesignColors(design: Design): {
  colors: DesignColors | null;
  isReading: boolean;
} {
  const { elements, canvas, theme, palette } = design;
  const isUsed = useMemo(
    () => usesDesignColors({ elements, canvas }),
    [elements, canvas],
  );
  const { countries } = useDesignData();
  const customCountries = useCountriesStore((s) => s.customCountries);
  const themeYear = useGeneralStore((s) => s.themeYear);
  const customTheme = useGeneralStore((s) => s.customTheme);
  const country = useMemo((): Flagged | null => {
    if (!isUsed) return null;
    if (isRanking(design)) return countries[0] ?? null;
    const el = firstFlag(design);

    if (!el) return null;

    // A flag element only draws a picture for a code that isn't built in.
    return el.flag && !getFlagColors(el.countryCode)
      ? { code: el.countryCode, flag: el.flag }
      : { code: el.countryCode };
  }, [isUsed, design, countries]);

  const isWhiteHeart = useMemo(
    () => isUsed && !!firstFlag(design)?.use2026WhiteHeart,
    [isUsed, design],
  );
  const known = useMemo(() => {
    if (!country) return null;
    const picked = getEntryColorsByCode(customCountries).get(country.code);

    if (picked) return picked;
    const source =
      flagSourceCode(country as BaseCountry) ?? countryFlagCode(country.flag);

    return source ? getFlagColors(source, isWhiteHeart) : null;
  }, [country, customCountries, isWhiteHeart]);
  const url =
    country && !known
      ? getFlagPathForImageGeneration(country as BaseCountry)
      : null;
  /** The picture last asked for, whatever came of it. */
  const [asked, setAsked] = useState<string | null>(null);

  useEffect(() => {
    if (!url || read.has(url)) return undefined;
    let left = false;

    loadFlagColors(url).then((found) => {
      // Not remembered when it can't be read: it may only be offline.
      if (found.length) read.set(url, orderFlagColors(found));
      if (!left) setAsked(url);
    });

    return () => {
      left = true;
    };
  }, [url]);

  const fromPicture = url ? read.get(url) ?? null : null;
  const flag = known ?? fromPicture;
  const colors = useMemo(
    () =>
      isUsed
        ? designColors(
            theme ?? designThemeFromActive({ themeYear, customTheme }),
            palette ?? 'dark',
            flag,
          )
        : null,
    [isUsed, theme, themeYear, customTheme, palette, flag],
  );

  return { colors, isReading: !!url && !fromPicture && asked !== url };
}
