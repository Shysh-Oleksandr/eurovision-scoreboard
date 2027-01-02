import { describe, expect, it } from 'vitest';

import { fileSafe, pictureFile, pictureNames } from './pictureNames';

const files = (...list: [name: string, number?: number][]) =>
  [
    ...pictureNames(
      list.map(([name, number], i) => ({ code: `c${i}`, name, number })),
    ).values(),
  ].map(pictureFile);

describe('pictureFile', () => {
  it('the running order’s number, with as many digits as the largest', () => {
    expect(files(['Greece', 6], ['Norway', 26])).toEqual([
      '06 Greece.png',
      '26 Norway.png',
    ]);
    expect(files(['Greece', 1], ['Norway', 5])).toEqual([
      '1 Greece.png',
      '5 Norway.png',
    ]);
    expect(files(['Greece', 7], ['Norway', 104])[0]).toBe('007 Greece.png');
  });

  it('just the name without one', () => {
    expect(files(['Greece'], ['Norway'])).toEqual(['Greece.png', 'Norway.png']);
    expect(files(['Greece', 2], ['Norway'])[1]).toBe('Norway.png');
  });

  it('letters of every alphabet stay', () => {
    expect(files(['Їжак'], ['Öland'], ['Bosnia & Herzegovina'])).toEqual([
      'Їжак.png',
      'Öland.png',
      'Bosnia & Herzegovina.png',
    ]);
  });

  it('a second one of a name, also where only the capitals differ', () => {
    expect(files(['Greece'], ['GREECE'], ['Greece'])).toEqual([
      'Greece.png',
      'GREECE 2.png',
      'Greece 3.png',
    ]);
    expect(files(['Greece', 1], ['Greece', 2])).toEqual([
      '1 Greece.png',
      '2 Greece 2.png',
    ]);
    // Somebody is called that already.
    expect(files(['Greece'], ['Greece'], ['Greece 2'])).toEqual([
      'Greece.png',
      'Greece 3.png',
      'Greece 2.png',
    ]);
  });

  it('only what a file can’t be called is replaced', () => {
    expect(fileSafe('AC/DC: "Live"?')).toBe('AC-DC- -Live-');
    expect(fileSafe('...')).toBe('DouzePoints');
    expect(fileSafe('  ')).toBe('DouzePoints');
    expect(fileSafe('.hidden.')).toBe('hidden');
    expect(fileSafe('Con')).toBe('Con_');
    expect(fileSafe('a\tb')).toBe('a-b');
  });
});
