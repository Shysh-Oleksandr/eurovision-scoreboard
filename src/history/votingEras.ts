import type { EditionSeries } from './editionsData';

/**
 * How each edition's votes worked, one plain sentence on the edition page
 * (.scratch/history/spec.md §6). The key names a message under
 * `history.era`; `votingEras.test.ts` checks every era against the ballots
 * it can be checked against (ballot sums, the scale, the channels).
 */
export type VotingEra =
  | 'unpublished'
  | 'tenJurors'
  | 'threeTwoOne'
  | 'fiveToOne'
  | 'ninePoints'
  | 'twoJurors'
  | 'juries'
  | 'juriesTelevoteTrial'
  | 'televoteMostly'
  | 'televote'
  | 'televoteJuryPick'
  | 'combinedFinal'
  | 'combined'
  | 'combinedRanks'
  | 'split'
  | 'splitFinalRestOfWorld'
  | 'splitRestOfWorld'
  | 'cancelled'
  | 'juniorTelevote'
  | 'juniorHalfJury'
  | 'juniorKidsJury'
  | 'juniorThreeJuries'
  | 'juniorOnline';

const ESC_ERAS: [from: number, to: number, era: VotingEra][] = [
  [1956, 1956, 'unpublished'],
  [1957, 1961, 'tenJurors'],
  [1962, 1962, 'threeTwoOne'],
  [1963, 1963, 'fiveToOne'],
  [1964, 1966, 'ninePoints'],
  [1967, 1970, 'tenJurors'],
  [1971, 1973, 'twoJurors'],
  [1974, 1974, 'tenJurors'],
  [1975, 1996, 'juries'],
  [1997, 1997, 'juriesTelevoteTrial'],
  [1998, 2003, 'televoteMostly'],
  [2004, 2007, 'televote'],
  [2008, 2008, 'televoteJuryPick'],
  [2009, 2009, 'combinedFinal'],
  [2010, 2012, 'combined'],
  [2013, 2015, 'combinedRanks'],
  [2016, 2022, 'split'],
  [2023, 2025, 'splitFinalRestOfWorld'],
  [2026, 9999, 'splitRestOfWorld'],
];

const JESC_ERAS: [from: number, to: number, era: VotingEra][] = [
  [2003, 2007, 'juniorTelevote'],
  [2008, 2014, 'juniorHalfJury'],
  [2015, 2015, 'juniorKidsJury'],
  [2016, 2016, 'juniorThreeJuries'],
  [2017, 9999, 'juniorOnline'],
];

/** The era of an edition; `cancelled` for 2020. */
export const votingEraOf = (
  series: EditionSeries,
  year: number,
  cancelled = false,
): VotingEra => {
  if (cancelled) return 'cancelled';
  const eras = series === 'esc' ? ESC_ERAS : JESC_ERAS;

  return (
    eras.find(([from, to]) => year >= from && year <= to)?.[2] ??
    eras[eras.length - 1][2]
  );
};
