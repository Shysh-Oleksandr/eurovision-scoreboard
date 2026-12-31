import type { OneCountryParts } from '../model/design';
import type { FillEntry } from '../templates/countryParts';

/** What a country fills in, in the order the note names it. */
export type FillPart =
  | 'flag'
  | 'heart'
  | 'name'
  | 'number'
  | 'points'
  | 'artist'
  | 'song';

/**
 * The line under Country: what it fills, or what's left out and why. Pure, so
 * every case is tested; the words are `graphics.page.note.*`.
 */
export type FillNote =
  | { kind: 'fills'; parts: FillPart[] }
  /** The country isn't in the open contest, which knows the rest. */
  | { kind: 'notInContest'; parts: FillPart[] }
  /** In the contest, but not in the stage's running order. */
  | { kind: 'noPlace'; parts: ['number'] }
  /** In the contest, which doesn't know it (yet). */
  | { kind: 'unknown'; parts: FillPart[] };

export const fillPartsOf = (parts: OneCountryParts): FillPart[] => [
  ...(parts.flags ? (['flag'] as const) : []),
  ...(parts.picture ? (['heart'] as const) : []),
  ...(parts.names || parts.nameIn ? (['name'] as const) : []),
  ...(parts.number ? (['number'] as const) : []),
  ...(parts.points ? (['points'] as const) : []),
  ...(parts.pair ? (['artist', 'song'] as const) : []),
];

export function fillNoteOf(
  parts: OneCountryParts,
  /** Null: the maker's own country is shown. */
  entry: FillEntry | null,
  { inContest, hasOrder }: { inContest: boolean; hasOrder: boolean },
): FillNote {
  const fills = fillPartsOf(parts);
  const missing = entry
    ? fills.filter(
        (part) =>
          (part === 'number' && entry.number === undefined) ||
          (part === 'points' && entry.points === undefined) ||
          (part === 'artist' && !entry.artist) ||
          (part === 'song' && !entry.song),
      )
    : [];

  if (!missing.length) return { kind: 'fills', parts: fills };
  if (!inContest) return { kind: 'notInContest', parts: missing };
  if (missing.length === 1 && missing[0] === 'number' && hasOrder) {
    return { kind: 'noPlace', parts: ['number'] };
  }

  return { kind: 'unknown', parts: missing };
}
