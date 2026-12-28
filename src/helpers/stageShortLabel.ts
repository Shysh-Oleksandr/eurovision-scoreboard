/**
 * Where "semifinal", "Halbfinale", "Półfinał" or "Півфінал" splits: they
 * read as two words, like "Semi-Final" (SF, HF, PF, ПФ).
 */
const JOINED_FINAL = /(?<=\p{L}{2})(?=fin[aá]l|fina[lł]|ф[іи]нал|τελικ)/giu;

const MAX_LETTERS = 3;

/**
 * A stage's name as a short label for a points box: the words' first
 * letters, then its number. "Quarter-Final 1" is QF1, "Semi-Final 2" SF2,
 * "Heat 3" H3, "Grand Final" GF, "Second Chance" SC. Names are the user's
 * own, in any language, so it's worked out from the name, not the id.
 */
export const getStageShortLabel = (name: string): string => {
  const words = name
    .normalize('NFC')
    .replace(JOINED_FINAL, ' ')
    .match(/[\p{L}\p{N}]+/gu);

  if (!words) return '';

  let letters = 0;

  return words
    .map((word) => {
      const number = /^\p{N}+/u.exec(word)?.[0];

      if (number) return number;
      // "Semi-Final II"
      if (/^[IVX]+$/.test(word)) return word;
      letters += 1;

      return letters <= MAX_LETTERS ? [...word][0].toLocaleUpperCase() : '';
    })
    .join('');
};
