import {
  CONTEST_TYPE_NAMES,
  CONTEST_TYPE_SHORT_NAMES,
  parseContestKey,
} from '@/data/contestTypes';

/** A base theme's edition: "Eurovision 2026", "Junior Eurovision 2024". */
export const editionName = (baseThemeYear: string) => {
  const { year, contestType } = parseContestKey(baseThemeYear);

  return `${CONTEST_TYPE_NAMES[contestType]} ${year}`;
};

/** Inside a sentence: "2026", "JESC 2024". */
export const editionShortName = (baseThemeYear: string) => {
  const { year, contestType } = parseContestKey(baseThemeYear);

  return contestType === 'esc'
    ? year
    : `${CONTEST_TYPE_SHORT_NAMES[contestType]} ${year}`;
};
