// Written by `yarn history:logos` (scripts/history-logos.ts). Don't edit.
import type { EditionSeries } from './editionsData';

/** Changes with the logo files: a cache-busting query on their URLs. */
export const LOGOS_VERSION = 'df6655fe0a';

/** Logos that get a light backing (`needsLogoBacking`), by series. */
export const LOGO_BACKING: Record<EditionSeries, readonly number[]> = {
  esc: [
    1956, 1957, 1967, 1975, 1976, 1987, 1993, 1994, 1995, 1996, 1997, 1999,
    2000, 2001, 2002, 2004, 2005, 2006, 2007, 2009, 2010, 2012, 2014, 2017,
    2018, 2020, 2021,
  ],
  jesc: [],
};
