import { describe, expect, it } from 'vitest';

import { parseDesign, walkElements } from '../../model/design';
import type { FillEntry } from '../countryParts';
import {
  applyCountryFill,
  copiedCountry,
  countryPartsOf,
  fillCountry,
} from '../countryParts';
import { publishSeed } from '../publishForm';

import { isStillOurs, kindOfCopy, originOf, withChange } from './madeFrom';
import { SIZES } from './parts';
import type { OwnChoices, OwnDesign, OwnFacts } from './types';
import { pictureWords } from './words';

import { OWN_DESIGNS } from '.';

const HOST: FillEntry = { code: 'AT', name: 'Austria' };
const BOSNIA: FillEntry = {
  code: 'BA',
  name: 'Bosnia & Herzegovina',
  artist: 'Artist',
  song: 'Song',
  number: 9,
  points: 120,
};
const FACTS: OwnFacts = {
  contest: 'Eurovision 2026',
  series: 'Eurovision',
  year: '2026',
  edition: { type: 'esc', year: 2026 },
  host: HOST,
  groups: [{ id: 'contest', entries: [HOST, BOSNIA] }],
  stages: [],
  savedTop: null,
  shows: null,
  logo: null,
  whiteHearts: true,
};

const build = (
  own: OwnDesign,
  choices: Partial<OwnChoices> = {},
  facts: Partial<OwnFacts> = {},
  entry: FillEntry | null = BOSNIA,
) =>
  own.build({
    facts: { ...FACTS, ...facts },
    choices: {
      shape: own.shapes[0],
      background: own.backgrounds[0],
      theme: { kind: 'year', year: '2026' },
      english: false,
      message: 'in',
      names: false,
      alsoOut: false,
      songs: false,
      hosts: 3,
      ...choices,
    },
    entry: own.country ? entry : null,
    photos: {},
    typed: {},
    lists: {},
    source: {},
    words: pictureWords('en'),
    lang: 'en',
    name: own.id,
  });

const textIds = (own: OwnDesign, choices: Partial<OwnChoices>) => {
  const ids: string[] = [];

  walkElements(build(own, choices).elements, (el) => {
    if (el.type === 'text') ids.push(el.id);
  });

  return ids.sort();
};

describe.each(OWN_DESIGNS.map((own) => [own.id, own] as const))(
  '%s',
  (_, own) => {
    it('is a document the app can open, in every shape and background', () => {
      own.shapes.forEach((shape) =>
        own.backgrounds.forEach((background) => {
          const design = build(own, { shape, background });

          expect(parseDesign(JSON.parse(JSON.stringify(design)))).toBeTruthy();
          expect(design.canvas).toMatchObject(SIZES[shape]);
        }),
      );
    });

    it('has every element once', () => {
      const ids: string[] = [];

      walkElements(build(own).elements, (el) => ids.push(el.id));
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('keeps its texts’ ids in every shape, so what was typed stays', () => {
      const [first, ...rest] = own.shapes.map((shape) =>
        textIds(own, { shape }),
      );

      rest.forEach((ids) => expect(ids).toEqual(first));
    });

    it('gives an older app a colour for everything that follows one', () => {
      expect(JSON.stringify(build(own))).not.toMatch(
        /var\(--(?:flag|design)[\w-]*\)/,
      );
    });

    it('says what the Country field fills', () => {
      if (!own.country) return;
      expect(countryPartsOf(build(own))).toMatchObject({
        kind: 'one',
        home: { code: 'BA' },
        flags: ['flag'],
      });
    });
  },
);

describe('a copy with another country picked', () => {
  const own = (id: string) => OWN_DESIGNS.find((d) => d.id === id)!;
  const WON: FillEntry = {
    ...BOSNIA,
    final: { place: 1, points: 98, lead: { points: 1, over: 'Austria' } },
  };
  const textsOf = (design: ReturnType<typeof build>) => {
    const texts: Record<string, string> = {};

    walkElements(design.elements, (el) => {
      if (el.type === 'text') texts[el.id] = el.text;
    });

    return texts;
  };
  const copy = (id: string, entry: FillEntry, next: FillEntry) => {
    const built = build(own(id), {}, {}, entry);
    const stored = parseDesign(
      JSON.parse(JSON.stringify({ ...built, country: copiedCountry(built) })),
    );
    const parts = countryPartsOf(stored);

    if (parts?.kind !== 'one') throw new Error('No Country field');

    return textsOf(applyCountryFill(stored, fillCountry(stored, parts, next)));
  };

  it('has its place, and points without a lead', () => {
    expect(
      copy('winner', WON, {
        code: 'RO',
        name: 'Romania',
        artist: 'A',
        song: 'B',
        points: 3,
        final: { place: 22, points: 9 },
      }),
    ).toMatchObject({
      heading: '22nd place',
      name: 'Romania',
      who: 'A – B',
      points: '9',
      lead: 'points',
    });
  });

  it('has won while there’s no result, and no place when it wasn’t there', () => {
    const sweden = { code: 'SE', name: 'Sweden' };

    expect(copy('winner', WON, sweden)).toMatchObject({
      heading: 'We have a winner',
      points: '',
      lead: '',
    });
    expect(copy('winner', WON, { ...sweden, final: null })).toMatchObject({
      heading: '',
      points: '',
    });
  });

  it('fills a number nobody knew when it was made', () => {
    expect(
      copy('song', { ...BOSNIA, number: undefined }, { ...WON, code: 'X' }),
    ).toMatchObject({ number: '9', song: 'Song', artist: 'Artist' });
  });

  it('keeps a song out where the country took its place', () => {
    const silent = { ...BOSNIA, artist: undefined, song: undefined };

    expect(copy('song', silent, { ...WON, code: 'X' })).toMatchObject({
      song: '',
      artist: '',
    });
  });

  it('is published with everything it fills, points under 100 as points', () => {
    const built = build(own('winner'), {}, {}, WON);

    expect(publishSeed(built).parts).toMatchObject({
      points: 'points',
      place: 'heading',
      lead: 'lead',
      pair: 'who',
    });
  });
});

describe('the winner', () => {
  it('is a question until the final is over', () => {
    const own = OWN_DESIGNS.find((d) => d.id === 'winner')!;

    expect(own.country?.(FACTS, BOSNIA)).toBeNull();
    const design = build(own, {}, {}, null);

    expect(design.country).toBeUndefined();
    expect(JSON.stringify(design)).toContain('And the winner is…');
  });
});

describe('where a copy came from', () => {
  const copy = () => build(OWN_DESIGNS[0]);

  it('is known, and gives its type', () => {
    OWN_DESIGNS.forEach((own) => {
      const stored = parseDesign(JSON.parse(JSON.stringify(build(own))));

      expect(originOf(stored)?.id).toBe(own.id);
      expect(kindOfCopy(stored)).toBe(own.kind);
    });
    expect(kindOfCopy({ ...copy(), madeFrom: undefined })).toBeUndefined();
  });

  it('is still ours until something but its name is changed', () => {
    const opened = copy();
    const renamed = { ...opened, name: 'Mine' };
    const moved = { ...opened, elements: opened.elements.slice(1) };

    expect(isStillOurs(opened)).toBe(true);
    expect(isStillOurs(renamed, opened)).toBe(true);
    expect(isStillOurs(moved, opened)).toBe(false);
    // Saved and opened again: nothing to compare it with.
    expect(isStillOurs(withChange(moved, opened))).toBe(false);
    expect(withChange(renamed, opened)).toBe(renamed);
  });
});
