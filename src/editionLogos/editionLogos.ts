import { EDITION_LOGOS, EDITION_LOGOS_VERSION } from './logos.generated';

import type { Year } from '@/config';
import type { LogoDisplay } from '@/contestLogo/model';
import { type ContestType, isEditionNameAndYear } from '@/data/contestTypes';
import { getHostingCountryByYear } from '@/theme/hosting';

/**
 * Each edition's own logo, in place of the host's heart
 * (docs/edition-logos.md): the files and when a contest still is the
 * edition they belong to.
 */

/** The CDN folder `yarn edition-logos` writes and the owner uploads. */
export const EDITION_LOGOS_URL = (
  process.env.NEXT_PUBLIC_EDITION_LOGOS_URL ||
  'https://cdn.douzepoints.app/editions/logos'
).replace(/\/$/, '');

/** `l`: the scoreboard and the contest card. `s`: the contest picker. */
export type EditionLogoSize = 'l' | 's';

export interface EditionLogo {
  src: string;
  display: LogoDisplay;
  /** A picture: rounded corners. */
  round: boolean;
}

/** An edition's logo, or null when there's none for it. */
export const getEditionLogo = (
  series: ContestType,
  year: string | number,
  size: EditionLogoSize,
): EditionLogo | null => {
  const data =
    series === 'asia' ? undefined : EDITION_LOGOS[series][Number(year)];

  return data
    ? {
        src: `${EDITION_LOGOS_URL}/${size}/${series}-${year}.webp?v=${EDITION_LOGOS_VERSION}`,
        display: { aspect: data.aspect, backing: !!data.backing },
        round: !!data.round,
      }
    : null;
};

/**
 * The contest picker shows logos from here on: most older ones are too
 * detailed for its small tiles, and hearts tell those years apart as well.
 */
const PICKER_FROM = 2004;

export const getPickerLogo = (
  series: ContestType,
  year: number,
): EditionLogo | null =>
  year >= PICKER_FROM ? getEditionLogo(series, year, 's') : null;

export interface EditionCheck {
  /** The edition the contest started from. */
  year: string;
  contestType: ContestType;
  contestName: string;
  contestYear: string;
  hostCode: string;
}

/**
 * Whether the contest still is the edition it started from: the same name,
 * year and host. What takes part and how it votes doesn't matter.
 */
export const isStillTheEdition = ({ hostCode, ...edition }: EditionCheck) =>
  isEditionNameAndYear(edition) &&
  hostCode ===
    getHostingCountryByYear(edition.year as Year, edition.contestType).code;
