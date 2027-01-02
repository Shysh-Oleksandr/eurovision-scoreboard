import type { FillEntry } from '../../templates/countryParts';

/**
 * What each picture is called (docs/graphics-studio.md §16): "06 Greece", and
 * as a file "06 Greece.png". Names keep their letters, whatever the alphabet.
 */
export interface PictureName {
  /** Its place in the running order, with as many digits as the last one. */
  number: string;
  /** "Greece", or "Greece 2" for the second of that name. */
  name: string;
}

/** What Windows, macOS, Android or a path can't have in a name. */
// eslint-disable-next-line no-control-regex
const FORBIDDEN = /[/\\?%*:|"<>\u0000-\u001f\u007f]+/g;
/** Names Windows keeps for itself, with or without an ending. */
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

/** One file's or folder's name, without its ending; never empty or hidden. */
export const fileSafe = (name: string): string => {
  const safe = name
    .normalize('NFC')
    .replace(FORBIDDEN, '-')
    .replace(/^[\s.]+|[\s.]+$/g, '');

  if (!safe) return 'DouzePoints';

  return RESERVED.test(safe) ? `${safe}_` : safe;
};

/** As a file system compares them. */
const folded = (name: string) => fileSafe(name).toLowerCase();

/** Every entry's, by code, in the order of the list. */
export function pictureNames(
  entries: readonly FillEntry[],
): Map<string, PictureName> {
  const digits = String(
    Math.max(0, ...entries.map((e) => e.number ?? 0)),
  ).length;
  const taken = new Set<string>();

  // A name that is one already keeps it: "Greece 2" isn't given twice.
  const all = new Set(entries.map((e) => folded(e.name)));
  const nameOf = (name: string) => {
    if (!taken.has(folded(name))) return name;
    let n = 2;

    while (
      taken.has(folded(`${name} ${n}`)) ||
      all.has(folded(`${name} ${n}`))
    ) {
      n += 1;
    }

    return `${name} ${n}`;
  };

  return new Map(
    entries.map(({ code, name, number }) => {
      const own = nameOf(name);

      taken.add(folded(own));

      return [
        code,
        {
          number:
            number === undefined ? '' : String(number).padStart(digits, '0'),
          name: own,
        },
      ];
    }),
  );
}

export const labelOf = ({ number, name }: PictureName): string =>
  number ? `${number} ${name}` : name;

export const pictureFile = (name: PictureName): string =>
  `${fileSafe(labelOf(name))}.png`;
