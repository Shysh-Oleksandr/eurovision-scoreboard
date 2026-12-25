import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { useCountriesStore } from '@/state/countriesStore';
import type { CardContext, YearTranslator } from '@/yourYear/cards';

/** The translator, locale and standard country names the cards need. */
export function useCardContext(): CardContext {
  const t = useTranslations('yourYear') as unknown as YearTranslator;
  const locale = useLocale();
  const getCanonicalCountries = useCountriesStore(
    (state) => state.getCanonicalCountries,
  );

  return useMemo(() => {
    const names = new Map(
      getCanonicalCountries(false).map((c) => [c.code, c.name]),
    );

    return { t, locale, countryName: (code: string) => names.get(code) };
  }, [t, locale, getCanonicalCountries]);
}
