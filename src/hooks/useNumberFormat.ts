'use client';
import { useLocale } from 'next-intl';
import { useMemo } from 'react';

import { plainSpaces } from '@/helpers/plainSpaces';
import { languageTag } from '@/i18n/catalog';

/** Averages, shares and totals in the locale, without no-break spaces. */
export const useNumberFormat = () => {
  const locale = useLocale();

  return useMemo(() => {
    const tag = languageTag(locale);
    const format = (options: Intl.NumberFormatOptions) => {
      const formatter = new Intl.NumberFormat(tag, options);

      return (value: number) => plainSpaces(formatter.format(value));
    };
    const percent = (digits: number) =>
      format({
        style: 'percent',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
    const share = percent(1);
    const small = percent(2);

    return {
      decimal: format({ minimumFractionDigits: 1, maximumFractionDigits: 1 }),
      whole: format({ maximumFractionDigits: 1 }),
      percent: share,
      /** Two decimals under 1%: a margin of one point still says something. */
      margin: (value: number) => (value < 0.01 ? small(value) : share(value)),
    };
  }, [locale]);
};
