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
  participants: {
    title: '{count, plural, one {# country} other {# countries}}',
  },
  status: {
    in: '{count, plural, one {# is in} other {# are in}}',
    soFar: '{count, plural, one {# is in so far} other {# are in so far}}',
    newTag: 'New',
    backTag: 'Back',
    new: 'First time',
    back: 'Back',
    maybe: 'Not decided',
    out: 'Not taking part',
  },
  qualifiers: {
    toFinal: 'Through to the final',
    through: 'They’re through',
    out: 'Out',
  },
  myTop10: {
    title: 'My top 10',
  },
  nfLineup: {
    stage: '{stage}, {count, plural, one {# song} other {# songs}}',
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
