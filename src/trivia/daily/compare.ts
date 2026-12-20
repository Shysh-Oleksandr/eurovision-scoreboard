import { regionOf } from '../regions';
import type { TriviaEntry } from '../triviaIndex';

/**
 * How close a guess was to the answer, in three marks: country, year and
 * place (docs/trivia.md §6). `hit` is right, `near` close, `miss` off; the
 * direction says where the answer is from the guess.
 */
export type MarkState = 'hit' | 'near' | 'miss';

export type GuessMarks = {
  /** Right country, or `near`: the same region. */
  country: MarkState;
  /** `near` within 5 years. `earlier` / `later`: the answer's year. */
  year: { state: MarkState; direction: 'earlier' | 'later' | null };
  /**
   * `near` within 3 places. `higher` / `lower`: the answer's place. A guess
   * with no place in a final (out in a semi, 1956, 2020) is below any
   * finalist, so the answer is `higher`.
   */
  place: { state: MarkState; direction: 'higher' | 'lower' | null };
};

export const YEAR_NEAR = 5;
export const PLACE_NEAR = 3;

const stateOf = (distance: number, near: number): MarkState => {
  if (distance === 0) return 'hit';

  return Math.abs(distance) <= near ? 'near' : 'miss';
};

export const markGuess = (
  guess: TriviaEntry,
  answer: TriviaEntry,
): GuessMarks => {
  const sameRegion =
    regionOf(guess.code) !== undefined &&
    regionOf(guess.code) === regionOf(answer.code);
  const years = answer.year - guess.year;
  const answerPlace = answer.final?.place;
  const guessPlace = guess.final?.place;

  let place: GuessMarks['place'];

  if (answerPlace === undefined) {
    // Daily answers always have a place; anything else compares nothing.
    place = { state: 'miss', direction: null };
  } else if (guessPlace === undefined) {
    place = { state: 'miss', direction: 'higher' };
  } else {
    const places = answerPlace - guessPlace;

    place = {
      state: stateOf(places, PLACE_NEAR),
      direction: places === 0 ? null : places < 0 ? 'higher' : 'lower',
    };
  }

  return {
    country: guess.code === answer.code ? 'hit' : sameRegion ? 'near' : 'miss',
    year: {
      state: stateOf(years, YEAR_NEAR),
      direction: years === 0 ? null : years > 0 ? 'later' : 'earlier',
    },
    place,
  };
};
