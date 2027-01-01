import { createTranslator } from 'next-intl';

import type { FinalResult } from '../countryParts';

import { PICTURE_WORDS, Words } from './pictureWords';

import { languageTag } from '@/i18n/catalog';

const translatorOf = (language: string, messages: Words) =>
  createTranslator<Words>({ locale: languageTag(language), messages });

export type PictureWords = ReturnType<typeof translatorOf>;

/**
 * The words in one of the app's languages; in English where there are none.
 * Large numbers come with non-breaking spaces in some of them, which Gotham
 * draws 25em wide.
 */
export const pictureWords = (language: string): PictureWords => {
  const isKnown = language in PICTURE_WORDS;
  const words = translatorOf(
    isKnown ? language : 'en',
    PICTURE_WORDS[isKnown ? language : 'en'],
  );

  return ((...args: Parameters<PictureWords>) =>
    words(...args).replace(/[\u00a0\u202f]/g, ' ')) as PictureWords;
};

/** Over a winner's name; without a result, whoever is picked has won. */
export const placeText = (
  words: PictureWords,
  result: FinalResult | null | undefined,
): string => {
  if (result === null) return '';

  return !result || result.place === 1
    ? words('winner.title')
    : words('winner.place', { place: result.place });
};

/** Under the points; nothing while there are none. */
export const leadText = (
  words: PictureWords,
  result: Pick<FinalResult, 'points' | 'lead'> | null | undefined,
): string => {
  if (!result) return '';
  const { lead, points } = result;

  return lead
    ? words('winner.lead', { count: lead.points, name: lead.over })
    : words('winner.points', { count: points });
};
