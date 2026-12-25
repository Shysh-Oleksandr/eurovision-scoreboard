import type { TriviaEntry, TriviaIndex } from '../../triviaIndex';
import {
  cached,
  choiceQuestion,
  entriesInFilter,
  foldText,
  pick,
  sample,
  uniqueBy,
} from '../context';
import { obscurityOf, questionDifficulty } from '../difficulty';
import type { QuizGenerator } from '../types';

import { artistCounts, nameUse, titleCounts } from './names';

/** The year's other entries, one per folded name, none with the entry's. */
const othersOf = (
  index: TriviaIndex,
  entry: TriviaEntry,
  nameOf: (entry: TriviaEntry) => string,
) =>
  uniqueBy(
    (index.byYear.get(entry.year) ?? []).filter(
      (other) => foldText(nameOf(other)) !== foldText(nameOf(entry)),
    ),
    (other) => foldText(nameOf(other)),
  );

const artistOf = (entry: TriviaEntry) => entry.artist;
const songOf = (entry: TriviaEntry) => entry.song;

/**
 * Who sang {song}? Four artists of that year. Named with the year when the
 * title came back in another year; never asked for a title used twice in
 * one year.
 */
export const songArtistQuestion: QuizGenerator = (ctx, random) => {
  const titles = titleCounts(ctx);
  const subjects = cached(ctx, 'songArtist', () =>
    entriesInFilter(ctx).filter(
      (entry) =>
        nameUse(titles, entry, entry.song).uniqueInYear &&
        othersOf(ctx.index, entry, artistOf).length >= 3,
    ),
  );

  if (!subjects.length) return null;

  const entry = pick(random, subjects);
  const wrong = sample(random, othersOf(ctx.index, entry, artistOf), 3);

  return choiceQuestion(random, {
    key: `songArtist:${entry.id}`,
    year: entry.year,
    about: [entry.id],
    prompt: {
      type: 'songArtist',
      entryId: entry.id,
      withYear: nameUse(titles, entry, entry.song).withYear,
    },
    right: { kind: 'artist', id: entry.id },
    wrong: wrong.map((other) => ({ kind: 'artist', id: other.id })),
    difficulty: questionDifficulty({
      type: 'songArtist',
      year: entry.year,
      obscurity: obscurityOf(entry),
    }),
    fact: { kind: 'result', entryId: entry.id },
  });
};

/**
 * Which song did {artist} sing? Four titles of that year. Named with the
 * year when the artist came back in another year (Loreen, Johnny Logan);
 * never asked for an artist with two songs in one year (1956).
 */
export const artistSongQuestion: QuizGenerator = (ctx, random) => {
  const artists = artistCounts(ctx);
  const subjects = cached(ctx, 'artistSong', () =>
    entriesInFilter(ctx).filter(
      (entry) =>
        nameUse(artists, entry, entry.artist).uniqueInYear &&
        othersOf(ctx.index, entry, songOf).length >= 3,
    ),
  );

  if (!subjects.length) return null;

  const entry = pick(random, subjects);
  const wrong = sample(random, othersOf(ctx.index, entry, songOf), 3);

  return choiceQuestion(random, {
    key: `artistSong:${entry.id}`,
    year: entry.year,
    about: [entry.id],
    prompt: {
      type: 'artistSong',
      entryId: entry.id,
      withYear: nameUse(artists, entry, entry.artist).withYear,
    },
    right: { kind: 'song', id: entry.id },
    wrong: wrong.map((other) => ({ kind: 'song', id: other.id })),
    difficulty: questionDifficulty({
      type: 'artistSong',
      year: entry.year,
      obscurity: obscurityOf(entry),
    }),
    fact: { kind: 'result', entryId: entry.id },
  });
};
