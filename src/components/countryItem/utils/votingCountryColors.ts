/**
 * The jury's voting country on the board: its own row colours where the
 * theme or its overrides set them (`juryVoting*`), else the plain jury ones.
 * Without its own background the row is dimmed, as it always was; with one,
 * the colours mark it and the dimming would only wash them out. Class
 * strings are written out in full so Tailwind keeps them.
 */
export interface VotingCountryColors {
  /** The row's `bg-…` class. */
  rowBg: string;
  /** The name's `text-…` class. */
  rowText: string;
  /** The total's box: `bg-X text-X`, as the other states write it. */
  pointsBg: string;
  pointsText: string;
  /** No background of its own: dim the row. */
  dim: boolean;
}

export function resolveVotingCountryColors(
  lookup: Record<string, string> | null,
): VotingCountryColors {
  const has = (key: string) => Boolean(lookup?.[`countryItem.${key}`]);
  const hasBg = has('juryVotingBg');

  return {
    rowBg: hasBg ? 'bg-countryItem-juryVotingBg' : 'bg-countryItem-juryBg',
    rowText: has('juryVotingText')
      ? 'text-countryItem-juryVotingText'
      : 'text-countryItem-juryCountryText',
    pointsBg: has('juryVotingPointsBg')
      ? 'bg-countryItem-juryVotingPointsBg text-countryItem-juryVotingPointsBg'
      : 'bg-countryItem-juryPointsBg text-countryItem-juryPointsBg',
    pointsText: has('juryVotingPointsText')
      ? 'text-countryItem-juryVotingPointsText'
      : 'text-countryItem-juryPointsText',
    dim: !hasBg,
  };
}
