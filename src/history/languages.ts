import type { EditionEntry } from './editionsData';

import { languageTag } from '@/i18n/catalog';

/**
 * English names for the languages a browser may not know how to name
 * (`Intl.DisplayNames` returns nothing for them): the dataset's rarer ones
 * and the dialects filed under their language (scripts/import-editions.mjs).
 */
const FALLBACK_NAMES: Record<string, string> = {
  aln: 'Gheg Albanian',
  bar: 'Bavarian',
  cnr: 'Montenegrin',
  crh: 'Crimean Tatar',
  gcf: 'Antillean Creole',
  gsw: 'Alemannic',
  kdd: 'Yankunytjatjara',
  nap: 'Neapolitan',
  pnt: 'Pontic Greek',
  sgs: 'Samogitian',
  sh: 'Serbo-Croatian',
  srn: 'Sranan Tongo',
  udm: 'Udmurt',
  vro: 'Võro',
};

/** A language's name in the UI language (`uk` → "Ukrainian", "ukrainien"). */
export const languageName = (code: string, locale: string): string => {
  try {
    const name = new Intl.DisplayNames([languageTag(locale)], {
      type: 'language',
      fallback: 'none',
    }).of(code);

    if (name && name.toLowerCase() !== code) return name;
  } catch {
    // An engine without DisplayNames: the English fallback, then the code.
  }

  return FALLBACK_NAMES[code] ?? code;
};

/** "A, B and C" in the UI language. */
export const joinWords = (items: string[], locale: string): string => {
  // Intl.ListFormat isn't in the TypeScript lib this project targets.
  const { ListFormat } = Intl as unknown as {
    ListFormat?: new (
      locales: string[],
      options: { style: string; type: string },
    ) => { format: (list: string[]) => string };
  };

  try {
    if (ListFormat) {
      return new ListFormat([languageTag(locale)], {
        style: 'long',
        type: 'conjunction',
      }).format(items);
    }
  } catch {
    // Fall through to the plain list.
  }

  return items.join(', ');
};

/** "Ukrainian and English" in the UI language. */
export const languageList = (codes: string[], locale: string): string =>
  joinWords(
    codes.map((code) => languageName(code, locale)),
    locale,
  );

/** Which "Sung in …" sentence an entry takes (`history.entry.sung.*`). */
export const sungKey = (entry: EditionEntry) => {
  const named = entry.languages.length > 0;

  if (entry.imaginaryLanguage) return named ? 'withImaginary' : 'imaginary';
  if (entry.otherLanguages) return named ? 'withOthers' : 'several';

  return named ? 'in' : null;
};
