import { describe, expect, it } from 'vitest';

import { parseDesign, walkElements } from '../../model/design';
import type { FillEntry } from '../countryParts';
import { countryPartsOf } from '../countryParts';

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
      ...choices,
    },
    entry: own.country ? entry : null,
    photos: {},
    lists: {},
    source: {},
    words: pictureWords('en'),
    lang: 'en-GB',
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
