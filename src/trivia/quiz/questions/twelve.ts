import type { TriviaEntry, TriviaIndex } from '../../triviaIndex';
import {
  cached,
  choiceQuestion,
  entriesInFilter,
  pick,
  sample,
} from '../context';
import { obscurityOf, questionDifficulty } from '../difficulty';
import type { QuizGenerator } from '../types';

/** The first year of 12-point ballots. */
export const FIRST_TWELVE_YEAR = 1975;

/** The first year the juries' and the televote's 12s are apart. */
export const SPLIT_TWELVES_YEAR = 2016;

/** The first year the Rest of the World voted (televote only). */
const REST_OF_WORLD_YEAR = 2023;

/** From this many 12s, the question asks which of the four didn't give one. */
export const FLIP_AT_GIVERS = 8;

type Channel = 'jury' | 'televote';

/** Who gave the entry 12 points (in that channel from 2016). */
export const twelveGivers = (entry: TriviaEntry, channel?: Channel) => {
  const top = entry.final?.top;

  if (top?.points !== 12) return [];

  return (channel ? top[channel] : top.from) ?? [];
};

/**
 * Who could have given it 12: the year's other countries (only the
 * finalists before 2004, when every country sang in the final), and the
 * Rest of the World's televote from 2023. Someone who didn't vote didn't give
 * 12 either, so a wrong option is never wrong by mistake.
 */
export const twelveVoters = (
  index: TriviaIndex,
  entry: TriviaEntry,
  channel?: Channel,
) => {
  const codes = new Set(
    (index.byYear.get(entry.year) ?? [])
      .filter((other) => entry.year >= 2004 || other.final)
      .map((other) => other.code),
  );

  if (channel === 'televote' && entry.year >= REST_OF_WORLD_YEAR) {
    codes.add('WW');
  }
  codes.delete(entry.code);

  return [...codes].sort();
};

/** The channels in which the entry got at least one 12. */
const channelsOf = (entry: TriviaEntry): (Channel | undefined)[] =>
  entry.year >= SPLIT_TWELVES_YEAR
    ? (['jury', 'televote'] as const).filter(
        (channel) => twelveGivers(entry, channel).length > 0,
      )
    : twelveGivers(entry).length > 0
    ? [undefined]
    : [];

/** The 12s and the voters who didn't give one, in one channel. */
const splitVoters = (
  index: TriviaIndex,
  entry: TriviaEntry,
  channel: Channel | undefined,
) => {
  const givers = twelveGivers(entry, channel);
  const others = twelveVoters(index, entry, channel).filter(
    (code) => !givers.includes(code),
  );

  return { givers, others, flipped: givers.length >= FLIP_AT_GIVERS };
};

/** The channels that make a fair question: enough options either way. */
const fairChannels = (index: TriviaIndex, entry: TriviaEntry) =>
  channelsOf(entry).filter((channel) => {
    const { givers, others, flipped } = splitVoters(index, entry, channel);

    return flipped
      ? others.length >= 1
      : givers.length >= 1 && others.length >= 3;
  });

/**
 * Which country gave {entry} 12 points? 1975 on. One option gave it 12 and
 * the other three didn't; from 2016 the question names the jury or the
 * televote. With many 12s it flips: which of these didn't give it 12?
 */
export const twelveQuestion: QuizGenerator = (ctx, random) => {
  const subjects = cached(ctx, 'twelve', () =>
    entriesInFilter(ctx).filter(
      (entry) =>
        entry.year >= FIRST_TWELVE_YEAR &&
        fairChannels(ctx.index, entry).length > 0,
    ),
  );

  if (!subjects.length) return null;

  const entry = pick(random, subjects);
  const channel = pick(random, fairChannels(ctx.index, entry));
  const { givers, others, flipped } = splitVoters(ctx.index, entry, channel);
  const [right, ...wrong] = flipped
    ? [pick(random, others), ...sample(random, givers, 3)]
    : [pick(random, givers), ...sample(random, others, 3)];

  return choiceQuestion(random, {
    key: `twelve:${entry.id}:${channel ?? 'all'}`,
    year: entry.year,
    about: [entry.id],
    prompt: {
      type: 'twelve',
      entryId: entry.id,
      ...(channel ? { channel } : {}),
      flipped,
    },
    right: { kind: 'country', code: right },
    wrong: wrong.map((code) => ({ kind: 'country', code })),
    difficulty: questionDifficulty({
      type: 'twelve',
      year: entry.year,
      obscurity: obscurityOf(entry),
      // A single 12 is harder to place than one of many.
      closeness: flipped ? 0.3 : 1 - Math.min(givers.length, 8) / 8,
    }),
    fact: {
      kind: 'twelves',
      entryId: entry.id,
      ...(channel ? { channel } : {}),
      givers: [...givers].sort(),
    },
  });
};
