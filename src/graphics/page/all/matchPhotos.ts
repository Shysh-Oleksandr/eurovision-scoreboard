import type { FillEntry } from '../../templates/countryParts';

/**
 * Whose photo a file is, by its name (docs/graphics-studio.md §16):
 * "06_greece-final.jpg", "GR.jpg" or "Zoë Më live.png". Cameras call theirs
 * "IMG_4031", which says nothing.
 */

/** Words of a text: case, accents, `_` and `-` don't count. */
const wordsOf = (text: string): string[] =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

const withoutEnding = (file: string) => file.replace(/\.[a-z0-9]{2,5}$/i, '');

/** Where `inner` stands in `words` as it is, word by word. */
const has = (words: readonly string[], inner: readonly string[]) =>
  inner.length > 0 &&
  words.some((_, i) => inner.every((word, k) => words[i + k] === word));

/** A letter at least: "1" is a place or the camera's count. */
const isName = (words: readonly string[]) =>
  words.some((word) => /\p{L}/u.test(word));

/**
 * Two letters are also a word somewhere ("is", "no", "it", "at", "me"), so a
 * code only counts where it's the whole name, or written in capitals.
 */
const hasCode = (file: string, words: readonly string[], code: string) => {
  if (!/^[A-Z]{2}$/.test(code)) return false;
  const named = words.filter((word) => !/^\d+$/.test(word));

  return (
    (named.length === 1 && named[0] === code.toLowerCase()) ||
    new RegExp(`(?<![\\p{L}\\p{N}])${code}(?![\\p{L}\\p{N}])`, 'u').test(file)
  );
};

export interface PhotoMatch {
  code: string;
  isByName: boolean;
}

/**
 * Each file's entry, or null when there's no room left. The longest name in
 * a file's name wins; a second photo of somebody, and every file whose name
 * says nothing, fills the empty rows from the top.
 */
export function matchPhotos(
  files: readonly string[],
  entries: readonly FillEntry[],
  /** The countries' usual names, where the contest calls them otherwise. */
  alsoCalled: (entry: FillEntry) => readonly string[],
  isEmpty: (code: string) => boolean,
): (PhotoMatch | null)[] {
  const known = entries.map((entry) => ({
    entry,
    names: [entry.name, ...alsoCalled(entry), entry.artist ?? '']
      .map(wordsOf)
      .filter(isName),
  }));
  const codeOf = (entry: FillEntry) => entry.flagCode ?? entry.code;
  // A national final's entries all have their country's: it says nothing.
  const isOnly = (code: string) =>
    entries.filter((e) => codeOf(e) === code).length === 1;
  const taken = new Set<string>();
  const found = files.map((file): string | null => {
    const bare = withoutEnding(file);
    const words = wordsOf(bare);
    let best: { code: string; length: number } | null = null;

    known.forEach(({ entry, names }) => {
      if (taken.has(entry.code)) return;
      const length = Math.max(
        0,
        ...names.filter((n) => has(words, n)).map((n) => n.join('').length),
        // A code is shorter than any name.
        isOnly(codeOf(entry)) && hasCode(bare, words, codeOf(entry)) ? 1 : 0,
      );

      if (length > (best?.length ?? 0)) best = { code: entry.code, length };
    });
    const { code } = (best as { code: string } | null) ?? { code: null };

    if (code) taken.add(code);

    return code;
  });
  const free = entries
    .map((e) => e.code)
    .filter((code) => !taken.has(code) && isEmpty(code));

  return found.map((code) => {
    if (code) return { code, isByName: true };
    const next = free.shift();

    return next ? { code: next, isByName: false } : null;
  });
}
