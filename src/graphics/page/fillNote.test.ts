import { describe, expect, it } from 'vitest';

import { fillNoteOf } from './fillNote';

const parts = {
  kind: 'one' as const,
  home: { code: 'GR', name: 'Greece' },
  flags: ['f'],
  names: ['n'],
  number: 'x',
  pair: 'p',
};
const known = {
  code: 'RO',
  name: 'Romania',
  artist: 'A',
  song: 'B',
  number: 3,
};
const inContest = { inContest: true, hasOrder: true };

describe('the line under Country', () => {
  it('says what it fills', () => {
    const fills = {
      kind: 'fills',
      parts: ['flag', 'name', 'number', 'artist', 'song'],
    };

    expect(fillNoteOf(parts, null, inContest)).toEqual(fills);
    expect(fillNoteOf(parts, known, inContest)).toEqual(fills);
    expect(
      fillNoteOf(
        { kind: 'one', home: parts.home, picture: 'i', names: ['n'] },
        { code: 'ES', name: 'Spain' },
        { inContest: false, hasOrder: false },
      ),
    ).toEqual({ kind: 'fills', parts: ['heart', 'name'] });
  });

  it('knows who wasn’t in the final', () => {
    const winner = {
      kind: 'one' as const,
      home: parts.home,
      names: ['n'],
      place: 'h',
      points: 'p',
    };

    expect(fillNoteOf(winner, { ...known, final: null }, inContest)).toEqual({
      kind: 'notInFinal',
      parts: ['place', 'points'],
    });
    // The semi-final's points aren't the final's.
    expect(fillNoteOf(winner, { ...known, points: 80 }, inContest)).toEqual({
      kind: 'unknown',
      parts: ['points'],
    });
    expect(
      fillNoteOf(
        winner,
        { ...known, final: { place: 3, points: 9 } },
        inContest,
      ).kind,
    ).toBe('fills');
  });

  it('says what is left out, and why', () => {
    const noPlace = { ...known, number: undefined };

    expect(
      fillNoteOf(
        parts,
        { code: 'ES', name: 'Spain' },
        { inContest: false, hasOrder: true },
      ),
    ).toEqual({ kind: 'notInContest', parts: ['number', 'artist', 'song'] });
    expect(fillNoteOf(parts, noPlace, inContest)).toEqual({
      kind: 'noPlace',
      parts: ['number'],
    });
    // Nobody has a place yet.
    expect(
      fillNoteOf(parts, noPlace, { inContest: true, hasOrder: false }),
    ).toEqual({ kind: 'unknown', parts: ['number'] });
    expect(fillNoteOf(parts, { ...known, song: undefined }, inContest)).toEqual(
      { kind: 'unknown', parts: ['song'] },
    );
  });
});
