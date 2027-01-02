import { describe, expect, it } from 'vitest';

import { EMPTY_PHOTO } from '../model/assetRefs';
import { parseDesign, walkElements } from '../model/design';
import { countryPartsOf, FillEntry } from '../templates/countryParts';
import { getOwnDesign } from '../templates/own';
import type { OwnFacts } from '../templates/own/types';
import { pictureWords } from '../templates/own/words';

import { designFor, DesignSource } from './designFor';
import { defaultChoices } from './own/useOwnDesign';

const GR: FillEntry = {
  code: 'GR',
  name: 'Greece',
  artist: 'Maro',
  song: 'Kýma',
  number: 6,
};
const UA: FillEntry = { code: 'UA', name: 'Ukraine' };
const facts = {
  contest: 'Nordlys 9',
  series: 'Nordlys',
  year: '9',
  edition: null,
  host: GR,
  groups: [],
  stages: [],
  savedTop: null,
  shows: null,
  logo: null,
  whiteHearts: true,
} as OwnFacts;
const ours = (id: string): DesignSource => {
  const own = getOwnDesign(id)!;

  return {
    kind: 'own',
    own,
    input: {
      facts,
      choices: defaultChoices(own, { kind: 'year', year: '2026' }),
      source: {},
      words: pictureWords('en'),
      lang: 'en',
      name: id,
    },
  };
};
const textsOf = ({ design }: ReturnType<typeof designFor>) => {
  const texts: Record<string, string> = {};

  walkElements(design.elements, (el) => {
    if (el.type === 'text') texts[el.id] = el.text;
  });

  return texts;
};
const values = (o: Record<string, unknown> = {}) => new Map(Object.entries(o));

describe('designFor, ours', () => {
  it('is built for the entry, with what was typed on top', () => {
    const shared = { 'el.vote.text': 'Vote!' };

    expect(textsOf(designFor(ours('recap'), GR, values(shared)))).toMatchObject(
      { number: '06', name: 'Greece', song: 'Maro – Kýma', vote: 'Vote!' },
    );
    expect(
      textsOf(
        designFor(
          ours('recap'),
          UA,
          values({ ...shared, 'el.name.text': 'Україна' }),
        ),
      ),
    ).toMatchObject({ number: '', name: 'Україна', song: '', vote: 'Vote!' });
  });

  it('a photo and a typed song change the layout', () => {
    const has = (over: Record<string, unknown>, id: string) => {
      const ids: string[] = [];

      walkElements(
        designFor(ours('song'), UA, values(over)).design.elements,
        (el) => ids.push(el.id),
      );

      return ids.includes(id);
    };

    expect(has({ 'el.photo.src': 'asset:a' }, 'photo-fade')).toBe(true);
    expect(has({ 'el.photo.src': EMPTY_PHOTO }, 'photo-fade')).toBe(false);
    expect(has({}, 'who')).toBe(false);
    expect(has({ 'el.song.text': 'Hvylia' }, 'who')).toBe(true);
  });

  it('a message of its own', () => {
    const say = (message?: 'debut') =>
      textsOf(designFor(ours('news'), UA, values(), message && { message }))
        .message;

    expect(say('debut')).not.toBe(say());
  });
});

describe('designFor, a fan’s', () => {
  const saved = parseDesign({
    id: 'd',
    name: 'Sample',
    version: 1,
    canvas: { width: 1080, height: 1080, autoSize: false, background: [] },
    data: { source: 'live' },
    elements: [
      { type: 'flag', id: 'f', x: 0, y: 0, w: 90, h: 60, countryCode: 'GR' },
      ...['GREECE', '16', 'Ana – “Sky”', 'Vote now'].map((text, i) => ({
        type: 'text',
        id: `t${i}`,
        x: 0,
        y: 90 * (i + 1),
        w: 600,
        h: 80,
        fontSize: 50,
        text,
      })),
    ],
  });
  const parts = countryPartsOf(saved);
  const source: DesignSource = {
    kind: 'saved',
    design: saved,
    country: parts?.kind === 'one' ? parts : null,
    names: [],
  };

  it('is filled in, its maker’s country as it was saved', () => {
    expect(designFor(source, GR, values()).design).toBe(saved);
    expect(designFor(source, null, values()).design).toBe(saved);
    expect(
      textsOf(designFor(source, UA, values({ t3: '', 'el.t3.text': 'Go' }))),
    ).toEqual({ t0: 'UKRAINE', t1: '', t2: '', t3: 'Go' });
  });
});
