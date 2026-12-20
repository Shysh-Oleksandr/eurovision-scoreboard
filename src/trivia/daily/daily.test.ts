import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { TriviaData, TriviaEntry, indexTriviaData } from '../triviaIndex';

import {
  CLUE_ORDER,
  artistInitials,
  cluesFor,
  stillFits,
  titleShape,
} from './clues';
import { markGuess } from './compare';
import {
  addDays,
  dayKeyOf,
  dayOfPuzzle,
  daysBetween,
  msUntilNextDay,
  puzzleNumberOf,
  weekdayOf,
} from './dates';
import { addGuess, canGuess, dailyGameState } from './game';
import { levelPools } from './pools';
import { buildShareText, shareRows } from './share';

const data = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'public', 'data', 'trivia', 'esc-trivia.json'),
    'utf8',
  ),
) as TriviaData;
const index = indexTriviaData(data);
const entry = (id: string): TriviaEntry => {
  const found = index.byId.get(id);

  if (!found) throw new Error(`No entry ${id}`);

  return found;
};

// The mock's day: Denmark 2013 (Emmelie de Forest, Only Teardrops).
const answer = entry('2013-DK');

describe('days', () => {
  it('counts puzzles from the start day', () => {
    expect(puzzleNumberOf('2027-01-04', '2027-01-04')).toBe(1);
    expect(puzzleNumberOf('2027-02-14', '2027-01-04')).toBe(42);
    expect(puzzleNumberOf('2027-01-03', '2027-01-04')).toBe(0);
    expect(dayOfPuzzle(42, '2027-01-04')).toBe('2027-02-14');
  });

  it('is never thrown off by a clock change or a leap day', () => {
    // Europe's clocks go forward on 28 March 2027 and back on 31 October.
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2);
    expect(daysBetween('2027-10-30', '2027-11-01')).toBe(2);
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
    expect(daysBetween('2027-01-04', '2030-01-04')).toBe(1096);
  });

  it('names weekdays from Monday', () => {
    expect(weekdayOf('2027-01-04')).toBe(0);
    expect(weekdayOf('2027-01-10')).toBe(6);
  });

  it('takes the local day, and the time to the next one', () => {
    expect(dayKeyOf(new Date(2027, 0, 4, 23, 59))).toBe('2027-01-04');
    expect(dayKeyOf(new Date(2027, 0, 5, 0, 0))).toBe('2027-01-05');
    expect(msUntilNextDay(new Date(2027, 0, 4, 23, 59, 30))).toBe(30_000);
  });
});

describe('the clues', () => {
  it("gives Denmark 2013's six clues, in order", () => {
    const clues = cluesFor(index, answer);

    expect(clues?.map((clue) => clue.kind)).toEqual(CLUE_ORDER);
    expect(clues).toEqual([
      { kind: 'eraRegion', decade: 2010, region: 'nordics' },
      { kind: 'result', place: 1, points: 281, shared: false },
      { kind: 'yearCity', year: 2013, city: 'Malmö' },
      { kind: 'title', words: ['O___', 'T________'] },
      { kind: 'initials', initials: 'E. d. F.' },
      { kind: 'country', code: 'DK' },
    ]);
  });

  it('says when a place was shared (before 2008)', () => {
    // 2004: two entries on 170 points shared 5th.
    const fifths = index.byYear
      .get(2004)!
      .filter((e) => e.final?.place === 5)
      .map((e) => cluesFor(index, e)?.[1]);

    expect(fifths).toHaveLength(2);
    fifths.forEach((clue) => expect(clue).toMatchObject({ shared: true }));
  });

  it("has none for entries that can't be an answer", () => {
    expect(cluesFor(index, entry('1974-SE'))).toBeNull(); // before 1975
    expect(cluesFor(index, entry('2024-NL'))).toBeNull(); // no final
    expect(cluesFor(index, entry('2020-SE'))).toBeNull(); // cancelled
  });

  it.each([
    ['Emmelie de Forest', 'E. d. F.'],
    ['Loreen', 'L.'],
    ['Rollo & King', 'R. & K.'],
    ['t.A.T.u.', 't.'],
    ['Måneskin', 'M.'],
    ['Lys Assia', 'L. A.'],
  ])('initials of %s: %s', (artist, initials) => {
    expect(artistInitials(artist)).toBe(initials);
  });

  it.each([
    ['Rise Like a Phoenix', ['R___', 'L___', 'a', 'P______']],
    ['1944', ['1___']],
    ["Can't Go On", ["C__'_", 'G_', 'O_']],
    ['Zitti e buoni', ['Z____', 'e', 'b____']],
    [
      'Reise nach Jerusalem – Kudüs’e seyahat',
      ['R____', 'n___', 'J________', '–', 'K____’_', 's______'],
    ],
  ])('the shape of %s', (song, words) => {
    expect(titleShape(song)).toEqual(words);
  });
});

describe('what still fits', () => {
  const pool = levelPools(index.entries).easy;
  const clues = cluesFor(index, answer)!;
  const none = new Set<string>();
  const ids = (shown: number, guessed = none) =>
    stillFits(index, pool, clues, shown, guessed).map((e) => e.id);

  it('narrows by decade and region, then year, then country', () => {
    const one = ids(1);
    const three = ids(3);

    expect(one).toContain(answer.id);
    expect(one.every((id) => /^201\d-(DK|FI|IS|NO|SE)$/.test(id))).toBe(true);
    // The result clue doesn't narrow the list (it would give it away).
    expect(ids(2)).toEqual(one);
    expect(three.every((id) => id.startsWith('2013-'))).toBe(true);
    expect(three.length).toBeLessThan(one.length);
    expect(ids(6)).toEqual([answer.id]);
  });

  it('leaves out what was guessed', () => {
    expect(ids(1, new Set([answer.id]))).not.toContain(answer.id);
  });

  it('always keeps the answer while it is not guessed', () => {
    pool.forEach((id) => {
      const e = entry(id);
      const c = cluesFor(index, e)!;

      [1, 2, 3, 4, 5, 6].forEach((shown) => {
        expect(
          stillFits(index, pool, c, shown, none).map((x) => x.id),
          `${id} after ${shown}`,
        ).toContain(id);
      });
    });
  });
});

describe('how close a guess was', () => {
  it("marks the mock's guesses against Denmark 2013", () => {
    expect(markGuess(entry('2012-SE'), answer)).toEqual({
      country: 'near',
      year: { state: 'near', direction: 'later' },
      place: { state: 'hit', direction: null },
    });
    expect(markGuess(entry('2019-NO'), answer)).toEqual({
      country: 'near',
      year: { state: 'miss', direction: 'earlier' },
      place: { state: 'miss', direction: 'higher' },
    });
    expect(markGuess(answer, answer)).toEqual({
      country: 'hit',
      year: { state: 'hit', direction: null },
      place: { state: 'hit', direction: null },
    });
  });

  it('puts the edges of near where they belong', () => {
    // 5 years and 3 places are near; 6 and 4 aren't.
    expect(markGuess(entry('2008-NO'), answer).year.state).toBe('near');
    expect(markGuess(entry('2007-FI'), answer).year.state).toBe('miss');
    // Norway 2013 was 4th: three places from 1st.
    expect(markGuess(entry('2013-NO'), answer).place).toEqual({
      state: 'near',
      direction: 'higher',
    });
  });

  it('puts the answer above a guess that never reached a final', () => {
    // Denmark 2015 went out in the semi-final.
    expect(markGuess(entry('2015-DK'), answer)).toEqual({
      country: 'hit',
      year: { state: 'near', direction: 'earlier' },
      place: { state: 'miss', direction: 'higher' },
    });
    expect(markGuess(entry('2020-NO'), answer).place.direction).toBe('higher');
    expect(markGuess(entry('1956-CH'), answer).place.direction).toBe('higher');
  });

  it('says lower when the answer finished below the guess', () => {
    expect(markGuess(answer, entry('2019-NO')).place).toEqual({
      state: 'miss',
      direction: 'lower',
    });
  });

  it('knows no region for a stranger', () => {
    expect(markGuess(entry('2013-IE'), answer).country).toBe('miss');
  });
});

describe("a day's game", () => {
  const { id } = answer;

  it('starts with one clue and 12 points at stake', () => {
    expect(dailyGameState([], id)).toEqual({
      guesses: [],
      solved: false,
      finished: false,
      misses: 0,
      cluesShown: 1,
      atStake: 12,
      points: null,
    });
  });

  it('scores the third guess 8 points', () => {
    const state = dailyGameState(['2012-SE', '2019-NO', id], id);

    expect(state).toMatchObject({
      solved: true,
      finished: true,
      misses: 2,
      cluesShown: 6,
      atStake: null,
      points: 8,
    });
  });

  it('counts a skip as a miss that opens a clue', () => {
    expect(dailyGameState([null], id)).toMatchObject({
      misses: 1,
      cluesShown: 2,
      atStake: 10,
    });
  });

  it('ends with nul points after six misses', () => {
    const misses = [
      '2012-SE',
      null,
      '2019-NO',
      '2015-SE',
      '2014-FI',
      '2013-NO',
    ];

    expect(dailyGameState(misses, id)).toMatchObject({
      solved: false,
      finished: true,
      misses: 6,
      points: 0,
    });
    // A seventh guess, even the right one, doesn't count.
    expect(dailyGameState([...misses, id], id)).toMatchObject({
      solved: false,
      points: 0,
    });
    expect(canGuess(misses, id, id)).toBe(false);
  });

  it('scores every guess number as the show does', () => {
    const misses = ['2012-SE', '2019-NO', '2015-SE', '2014-FI', '2013-NO'];

    expect(
      [0, 1, 2, 3, 4, 5].map(
        (n) => dailyGameState([...misses.slice(0, n), id], id).points,
      ),
    ).toEqual([12, 10, 8, 7, 6, 5]);
  });

  it('takes no entry twice, and nothing after the answer', () => {
    expect(addGuess(['2012-SE'], id, '2012-SE')).toEqual(['2012-SE']);
    expect(addGuess([null], id, null)).toEqual([null, null]);
    expect(addGuess([id], id, '2012-SE')).toEqual([id]);
  });
});

describe('the shared result', () => {
  it("draws the mock's three rows", () => {
    const rows = shareRows(['2012-SE', '2019-NO', answer.id], answer, (id) =>
      index.byId.get(id),
    );

    expect(rows).toEqual(['💛💛💚', '💛🖤🖤', '💚💚💚']);
    expect(buildShareText('DouzePoints #42: 8 points', rows)).toBe(
      'DouzePoints #42: 8 points\n💛💛💚\n💛🖤🖤\n💚💚💚\nhttps://douzepoints.app/?daily=1',
    );
  });

  it('draws a skip as three blanks', () => {
    expect(shareRows([null], answer, (id) => index.byId.get(id))).toEqual([
      '⬜⬜⬜',
    ]);
  });
});
