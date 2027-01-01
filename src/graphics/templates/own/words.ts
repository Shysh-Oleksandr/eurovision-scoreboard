import { createTranslator } from 'next-intl';

/**
 * The words in our designs' pictures. Apart from `messages/`, because a fan
 * can have them in English while the app isn't.
 */

const EN = {
  news: {
    in: 'Confirmed for {contest}',
    back: 'Welcome back to {series}',
    debut: 'First time at {contest}',
    out: 'Not taking part in {year}',
  },
};

type Words = typeof EN;
const WORDS: Record<string, Words> = { en: EN };

/** The words in one language; English where there are none. */
export const pictureWords = (locale: string) =>
  createTranslator<Words>({
    locale: 'en',
    messages: WORDS[locale] ?? EN,
  });
export type PictureWords = ReturnType<typeof pictureWords>;
