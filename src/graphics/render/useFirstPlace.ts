import { useMemo } from 'react';

import { toFillEntry } from '../page/fillEntries';

import { useDesignData } from './DesignDataContext';

/** The first row of the design's data, as a flag element draws it. */
export function useFirstPlace(): { code: string; flag?: string } | null {
  const { countries } = useDesignData();
  const [first] = countries;

  return useMemo(() => {
    if (!first) return null;
    const { code, flag, flagCode } = toFillEntry(first);

    return { code: flagCode ?? code, ...(flag ? { flag } : {}) };
  }, [first]);
}
