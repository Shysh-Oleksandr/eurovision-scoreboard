import { useMemo } from 'react';

import { ALL_COUNTRIES } from '@/data/countries/common-countries';
import { useAuthStore } from '@/state/useAuthStore';

/** Yours; the Rest of the World without an account. */
export const usePreviewCountry = (code?: string) => {
  const own = useAuthStore((s) => s.user?.country);
  const target = (code || own || 'WW').toUpperCase();

  return useMemo(
    () =>
      ALL_COUNTRIES.find((country) => country.code.toUpperCase() === target) ??
      ALL_COUNTRIES.find((country) => country.code === 'WW') ??
      ALL_COUNTRIES[0],
    [target],
  );
};
