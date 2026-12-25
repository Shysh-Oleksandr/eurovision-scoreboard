import type { ContestType } from '../../data/contestTypes';

/*
 * The Voting data's jury size (docs/voting-data.md §6). Kept apart from
 * votingData.ts so the countries store can validate a saved size without
 * pulling in the rest.
 */

export const MIN_JURY_SIZE = 1;
export const MAX_JURY_SIZE = 10;

/** 7 jurors for Eurovision from 2026 (the EBU's change), else 5. */
export const defaultJurySize = (
  contestType: ContestType | undefined,
  contestYear: string | number | undefined,
): number => {
  const year = Number(contestYear);

  return (contestType ?? 'esc') === 'esc' && year >= 2026 ? 7 : 5;
};

/** A saved jury size, or undefined (the default) when it isn't a valid one. */
export const clampJurySize = (value: unknown): number | undefined =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= MIN_JURY_SIZE &&
  value <= MAX_JURY_SIZE
    ? value
    : undefined;
