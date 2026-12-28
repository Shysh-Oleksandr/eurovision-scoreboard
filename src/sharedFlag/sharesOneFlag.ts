import { getFlagPath } from '@/helpers/getFlagPath';
import type { BaseCountry } from '@/models';

type FlaggedEntry = Pick<BaseCountry, 'code' | 'name' | 'flag'>;

/** The picture an entry is drawn with, whatever shape the theme cuts it to. */
const pictureOf = (entry: FlaggedEntry) =>
  getFlagPath(entry as BaseCountry, 'big-rectangle');

/**
 * Whether these entries (two or more) are all drawn with the same flag, as a
 * national final's are: it says nothing about any of them, so lists of them
 * leave it out (docs/shared-flag.md). Compared by the picture, since an
 * entry may carry its country's code or that flag's address. An ordinary
 * line-up is settled at its second entry.
 */
export const sharesOneFlag = (
  entries: readonly FlaggedEntry[] | null | undefined,
): boolean => {
  if (!entries || entries.length < 2) return false;

  const first = pictureOf(entries[0]);

  return entries.every((entry) => pictureOf(entry) === first);
};
