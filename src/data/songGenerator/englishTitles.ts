/**
 * Made-up titles in English, and the ones in no language at all (names,
 * hooks), for generator.ts. Most fill the shapes of words.ts
 * ("{I} Like a {L}"); the rest are the other kinds real contests are full
 * of: borrowed words ("Voilà"), things ("Espresso macchiato"), today's
 * words ("Dizzy"), things people say ("That's Rich"), numbers ("11:11"),
 * names ("Stefania") and hooks ("Cha Cha Cha"). See docs/entry-songs.md §6.
 */
import { pick, pickWeighted, type Random, sentenceCase } from './random';
import {
  ADJECTIVES,
  BEATS,
  CHATTY_PHRASES,
  CHATTY_TEMPLATES,
  COLOURS,
  EVERYDAY_THINGS,
  HEADS,
  HOOK_CLOSERS,
  INSIDE,
  INTERNATIONAL_WORDS,
  INTRANSITIVE_VERBS,
  MIRROR_TIMES,
  MODERN_WORDS,
  MOTION_GERUNDS,
  NAME_TEMPLATES,
  NOUNS,
  NUMBER_WORDS,
  OBJECT_GERUNDS,
  OBJECTS,
  OF_NOUNS,
  ONSETS,
  OPEN_SYLLABLES,
  PET_NAMES,
  PLACES,
  PLURALS,
  PREDICATES,
  PREPOSITIONS,
  RIMES,
  ROLES,
  SIMILES,
  SUBTITLES,
  TITLE_TEMPLATES,
  TRANSITIVE_VERBS,
  UNITS,
} from './words';

/** A first name from the entry's country ({X}). */
export type FirstName = () => string;

const SLOTS: Readonly<Record<string, readonly string[]>> = {
  N: NOUNS,
  P: PLURALS,
  A: ADJECTIVES,
  Q: PREDICATES,
  T: TRANSITIVE_VERBS,
  I: INTRANSITIVE_VERBS,
  M: MOTION_GERUNDS,
  C: OBJECT_GERUNDS,
  R: PREPOSITIONS,
  L: SIMILES,
  W: PLACES,
  O: OF_NOUNS,
  H: HEADS,
  J: OBJECTS,
  E: INSIDE,
  B: ROLES,
  K: PET_NAMES,
  F: EVERYDAY_THINGS,
  Y: COLOURS,
  G: NUMBER_WORDS,
  U: UNITS,
};

/** Things as titles: "Espresso", "Pink Lemonade", "Champagne for Two". */
const THING_TEMPLATES: ReadonlyArray<readonly [string, number]> = [
  ['{F}', 65],
  ['{Y} {F}', 20],
  ['{F} Love', 8],
  ['{F} for Two', 5],
  ['My {F}', 5],
];

/** Hooks that would make a rude word or a slur somewhere; made again. */
const UNWANTED_HOOK = /\b(kaka|caca|puta|poo|pee|mong|cum|tit|dong|wank)/i;

/** Fills a shape's slots, each word once ("Storm of the Storm" never). */
const fill = (
  template: string,
  random: Random,
  firstName?: FirstName,
): string => {
  const used = new Set<string>();
  const title = template.replace(/\{([A-Z])\}/g, (_, slot: string) => {
    const next = () =>
      slot === 'X' && firstName ? firstName() : pick(random, SLOTS[slot]);
    let word = next();

    for (let i = 0; i < 4 && used.has(word); i += 1) word = next();
    used.add(word);

    return word;
  });

  // "Like an Avalanche".
  return sentenceCase(title.replace(/\b([Aa]) (?=[AEIO])/g, '$1n '));
};

const makeUpNumberTitle = (random: Random): string =>
  pickWeighted<() => string>(random, [
    [() => fill('{G} {U}', random), 55],
    [() => `${1 + Math.floor(random() * 5)} AM`, 10],
    [() => pick(random, MIRROR_TIMES), 15],
    // '60 to '09.
    [
      () => `Summer of '${String(60 + Math.floor(random() * 50)).slice(-2)}`,
      10,
    ],
    [() => String(13 + Math.floor(random() * 87)), 10],
  ])();

const makeUpChattyTitle = (random: Random, firstName: FirstName) =>
  random() < 0.55
    ? pick(random, CHATTY_PHRASES)
    : fill(pickWeighted(random, CHATTY_TEMPLATES), random, firstName);

/**
 * Now and then a subtitle in brackets ("Run (Don't Look Back)"), an "!"
 * ("Freaky!") or "U" for "You" ("Run With U"), as real titles have.
 */
const style = (title: string, random: Random): string => {
  const words = title.split(' ').length;
  const plain = !/[?!()]/.test(title);
  const roll = random();

  if (roll < 0.03 && plain && words <= 3) {
    return `${title} ${pick(random, SUBTITLES)}`;
  }
  if (roll < 0.05 && plain && words <= 2) return `${title}!`;
  if (roll < 0.07 && /\bYou\b/.test(title)) {
    return title.replace(/\bYou\b/g, 'U');
  }

  return title;
};

/** An English title, of any of the kinds. */
export const makeUpEnglishTitle = (
  random: Random,
  firstName: FirstName,
): string =>
  style(
    pickWeighted<() => string>(random, [
      [() => fill(pickWeighted(random, TITLE_TEMPLATES), random), 52],
      [() => pick(random, INTERNATIONAL_WORDS), 6],
      [() => fill(pickWeighted(random, THING_TEMPLATES), random), 9],
      [() => pick(random, MODERN_WORDS), 7],
      [() => makeUpChattyTitle(random, firstName), 8],
      [() => makeUpNumberTitle(random), 4],
    ])(),
    random,
  );

/** A name as the title: "Stefania", "Teresa & Maria", "Who Is Edgar?". */
export const makeUpNameTitle = (random: Random, firstName: FirstName) =>
  fill(pickWeighted(random, NAME_TEMPLATES), random, firstName);

/** Two different open syllables: "bada", "tiki". */
const twoSyllables = (random: Random) => {
  const first = pick(random, OPEN_SYLLABLES);
  let second = pick(random, OPEN_SYLLABLES);

  for (let i = 0; i < 4 && second === first; i += 1) {
    second = pick(random, OPEN_SYLLABLES);
  }

  return first + second;
};

const closer = (random: Random) =>
  random() < 0.4 ? ` ${pick(random, HOOK_CLOSERS)}` : '';

const makeUpHookOnce = (random: Random): string =>
  pickWeighted<() => string>(random, [
    // "Na na na"
    [
      () => sentenceCase(Array(3).fill(pick(random, OPEN_SYLLABLES)).join(' ')),
      25,
    ],
    // "Bada bada boom", "Tiki-tiki"
    [
      () => {
        const word = twoSyllables(random);
        const between = random() < 0.3 ? '-' : ' ';

        return sentenceCase(`${word}${between}${word}${closer(random)}`);
      },
      30,
    ],
    // "Rim tim", "Bing bling hey"
    [
      () => {
        const rime = pick(random, RIMES);
        const first = pick(random, ONSETS);
        let second = pick(random, ONSETS);

        for (let i = 0; i < 4 && second === first; i += 1) {
          second = pick(random, ONSETS);
        }

        return sentenceCase(
          `${first}${rime} ${second}${rime}${closer(random)}`,
        );
      },
      25,
    ],
    // "Boom Boom Thunder"
    [
      () => {
        const beat = pick(random, BEATS);

        return `${beat} ${beat} ${pick(random, INSIDE)}`;
      },
      20,
    ],
  ])();

/** A hook as the title: "Ya ya ya", "Bara bada", "Rim tim", "Boom Boom Fire". */
export const makeUpHookTitle = (random: Random): string => {
  let hook = makeUpHookOnce(random);

  for (let i = 0; i < 8 && UNWANTED_HOOK.test(hook); i += 1) {
    hook = makeUpHookOnce(random);
  }

  return hook;
};
