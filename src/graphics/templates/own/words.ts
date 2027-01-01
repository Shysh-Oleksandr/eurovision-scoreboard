import { createTranslator } from 'next-intl';

import type { FinalResult } from '../countryParts';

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
  winner: {
    title: 'We have a winner',
    open: 'And the winner is…',
    place:
      '{place, selectordinal, one {#st place} two {#nd place} few {#rd place} other {#th place}}',
    points: '{count, plural, one {point} other {points}}',
    lead: '{count, plural, one {# point} other {# points}} ahead of {name}',
  },
  recap: {
    vote: 'Vote now',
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
  hosts: {
    title: 'Your hosts',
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
