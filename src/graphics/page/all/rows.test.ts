import { describe, expect, it } from 'vitest';

import { EMPTY_PHOTO } from '../../model/assetRefs';
import type { OneCountryParts } from '../../model/design';

import {
  AllChoices,
  carryIn,
  carryOut,
  gapsOf,
  NO_CHOICES,
  rowInput,
  RowSources,
  setRowText,
  setTick,
  sharedValues,
  swapPhotos,
} from './rows';

const PARTS: OneCountryParts = {
  kind: 'one',
  home: { code: 'GR', name: 'Greece' },
  flags: ['f'],
  names: ['name'],
  number: 'number',
  pair: 'song',
};
const photo = (src: string) => ({ src: `asset:${src}`, thumb: src });
const sources = (over: Partial<RowSources> = {}): RowSources => ({
  form: new Map(),
  parts: PARTS,
  photoId: 'photo',
  isEach: true,
  makersCode: null,
  choices: NO_CHOICES,
  ...over,
});
const valuesOf = (s: RowSources, code: string) =>
  Object.fromEntries(rowInput(s, sharedValues(s), code).values);
const choices = (over: Partial<AllChoices>): AllChoices => ({
  ...NO_CHOICES,
  ...over,
});

describe('rowInput', () => {
  const form = new Map<string, unknown>([
    ['el.vote.text', 'Vote!'],
    ['el.name.text', 'Hellas'],
    ['el.photo.src', 'asset:mine'],
  ]);

  it('shares what isn’t an entry’s own', () => {
    expect(valuesOf(sources({ form }), 'SE')).toEqual({
      'el.vote.text': 'Vote!',
      'el.photo.src': EMPTY_PHOTO,
    });
    expect(valuesOf(sources({ form, isEach: false }), 'SE')).toEqual({
      'el.vote.text': 'Vote!',
      'el.photo.src': 'asset:mine',
    });
  });

  it('a row’s own texts and photo go to it alone', () => {
    const own = choices({
      photos: { SE: photo('a') },
      texts: { SE: { 'el.name.text': 'Sverige' } },
    });

    expect(valuesOf(sources({ choices: own }), 'SE')).toEqual({
      'el.photo.src': 'asset:a',
      'el.name.text': 'Sverige',
    });
    expect(valuesOf(sources({ choices: own }), 'GR')).toEqual({
      'el.photo.src': EMPTY_PHOTO,
    });
  });

  it('the maker’s photo stays on the maker’s country', () => {
    const s = sources({ makersCode: 'GR' });

    expect(valuesOf(s, 'GR')).toEqual({});
    expect(valuesOf(s, 'SE')).toEqual({ 'el.photo.src': EMPTY_PHOTO });
  });
});

describe('gapsOf', () => {
  const entries = [
    { code: 'GR', name: 'Greece', number: 1, song: 'Kýma' },
    { code: 'SE', name: 'Sweden' },
    { code: 'NO', name: 'Norway', number: 3 },
  ];

  it('counts what the ticked ones lack', () => {
    expect(gapsOf(sources(), undefined, entries)).toEqual({
      photo: 3,
      song: 2,
      number: 1,
    });
    expect(
      gapsOf(
        sources({
          choices: choices({
            off: { NO: true },
            photos: { GR: photo('a') },
            texts: { SE: { 'el.song.text': 'Regn' } },
          }),
        }),
        undefined,
        entries,
      ),
    ).toEqual({ photo: 1, song: 0, number: 1 });
  });

  it('not what nobody has, but photos always', () => {
    const bare = entries.map(({ code, name }) => ({ code, name }));

    expect(gapsOf(sources(), undefined, bare)).toEqual({
      photo: 3,
      song: 0,
      number: 0,
    });
    expect(gapsOf(sources({ isEach: false }), undefined, bare).photo).toBe(0);
  });

  it('a fan’s design has its maker’s', () => {
    expect(
      gapsOf(sources({ makersCode: 'SE' }), 'https://x/a.jpg', entries),
    ).toEqual({ photo: 2, song: 1, number: 0 });
  });
});

describe('swapPhotos', () => {
  it('two photos, and one with an empty place', () => {
    const before = choices({ photos: { SE: photo('a'), NO: photo('b') } });

    expect(swapPhotos(before, null, undefined, 'SE', 'NO').photos).toEqual({
      SE: photo('b'),
      NO: photo('a'),
    });
    expect(swapPhotos(before, null, undefined, 'SE', 'GR').photos).toEqual({
      GR: photo('a'),
      NO: photo('b'),
    });
  });

  it('with the maker’s, which doesn’t come back by itself', () => {
    const next = swapPhotos(NO_CHOICES, 'GR', 'https://x/a.jpg', 'GR', 'SE');

    expect(next.photos).toEqual({
      SE: { src: 'https://x/a.jpg', thumb: '' },
      GR: { src: EMPTY_PHOTO, thumb: '' },
    });
  });
});

describe('between the form and the list', () => {
  const paths = { texts: ['el.name.text'], photo: 'el.photo.src' };
  const form = new Map<string, unknown>([
    ['el.name.text', 'Hellas'],
    ['el.photo.src', 'asset:mine'],
    ['el.vote.text', 'Vote!'],
  ]);

  it('the form’s own goes to the country on screen, once', () => {
    const first = carryIn(NO_CHOICES, form, paths, 'GR', {}, () => '');

    expect(first.choices.texts).toEqual({ GR: { 'el.name.text': 'Hellas' } });
    expect(first.choices.photos.GR.src).toBe('asset:mine');
    // Sweden picked in the form: the photo is still there, but it's Greece's.
    const without = new Map(form);

    without.delete('el.name.text');
    const second = carryIn(
      first.choices,
      without,
      paths,
      'SE',
      first.carried,
      () => '',
    );

    expect(second.choices).toEqual(first.choices);
  });

  it('back in the form with what the row has now', () => {
    const { choices: list } = carryIn(
      NO_CHOICES,
      form,
      paths,
      'GR',
      {},
      () => '',
    );

    expect(carryOut(list, form, paths, 'GR').isNew).toBe(false);
    const typed = setRowText(list, 'GR', 'el.name.text', 'Ελλάδα');
    const back = carryOut({ ...typed, photos: {} }, form, paths, 'GR');

    expect(back.isNew).toBe(true);
    expect([...back.form]).toEqual([
      ['el.name.text', 'Ελλάδα'],
      ['el.vote.text', 'Vote!'],
    ]);
  });
});

it('setTick', () => {
  const off = setTick(NO_CHOICES, ['GR', 'SE'], false);

  expect(off.off).toEqual({ GR: true, SE: true });
  expect(setTick(off, ['GR'], true).off).toEqual({ SE: true });
});
