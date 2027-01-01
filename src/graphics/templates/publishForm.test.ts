import { describe, expect, it } from 'vitest';

import { Design, parseDesign } from '../model/design';

import { countryPartsOf } from './countryParts';
import { suggestKind } from './designKind';
import { formFieldsOf } from './formFields';
import { publishedForm, publishSeed } from './publishForm';

const design = (elements: object[], over = {}): Design =>
  parseDesign({
    id: 'd',
    name: 'Design',
    version: 1,
    canvas: { width: 1000, height: 1000, background: [{ kind: 'theme-bg' }] },
    data: { source: 'live' },
    elements,
    ...over,
  });
const text = (id: string, value: string, y = 0) => ({
  id,
  type: 'text',
  text: value,
  fontSize: 40,
  h: 40,
  y,
});
const recap = design([
  { id: 'flag', type: 'flag', countryCode: 'GR' },
  text('number', '06', 100),
  text('name', 'GREECE', 200),
  text('pair', 'MARO - KYMA', 300),
  text('cta', 'Vote now', 400),
  { id: 'photo', type: 'image', src: 'asset:1' },
]);
const label = () => 'Label';
/** As stored and opened again. */
const reopen = (d: Design, form: ReturnType<typeof publishedForm>) =>
  parseDesign(JSON.parse(JSON.stringify({ ...d, ...form })));

describe('publishing a design about one country', () => {
  it('everything a fan needs is on from the start', () => {
    const seed = publishSeed(recap);

    expect(seed.parts?.kind).toBe('one');
    expect(seed.countryOn).toBe(true);
    expect([...seed.on]).toEqual([
      'el.photo.src',
      'el.flag.countryCode',
      'el.number.text',
      'el.name.text',
      'el.pair.text',
      'el.cta.text',
    ]);
    // Also what's off: the size of the canvas, the background's opacity.
    expect(seed.fields.map((f) => f.path)).toContain('canvas.size');
  });

  it('stores the parts and the whole form', () => {
    const seed = publishSeed(recap);
    const stored = reopen(
      recap,
      publishedForm({ ...seed, off: new Set(['pair']) }, label),
    );

    expect(stored.fieldsFinal).toBe(true);
    expect(countryPartsOf(stored)).toMatchObject({
      flags: ['flag'],
      names: ['name'],
      number: 'number',
      pair: undefined,
    });
    // The song is nobody's to change; older versions get the rest one by one.
    expect(formFieldsOf(stored).map((f) => f.path)).toEqual([
      'el.photo.src',
      'el.flag.countryCode',
      'el.number.text',
      'el.name.text',
      'el.cta.text',
    ]);
  });

  it('a text switched off stays off, and the dialog remembers', () => {
    const seed = publishSeed(recap);
    const on = new Set(seed.on);

    on.delete('el.cta.text');
    const stored = reopen(
      recap,
      publishedForm({ ...seed, on, off: new Set(['number']) }, label),
    );
    const again = publishSeed(stored);

    expect(formFieldsOf(stored).map((f) => f.path)).not.toContain(
      'el.cta.text',
    );
    expect(again.on.has('el.cta.text')).toBe(false);
    expect([...again.off]).toEqual(['number']);
  });

  it('without Country its texts and flag are ordinary fields', () => {
    const seed = publishSeed(recap);
    const stored = reopen(
      recap,
      publishedForm({ ...seed, countryOn: false }, label),
    );

    expect(stored.country).toEqual({ kind: 'off' });
    expect(countryPartsOf(stored)).toBeNull();
    expect(formFieldsOf(stored).map((f) => f.path)).toContain('el.name.text');
    expect(publishSeed(stored).countryOn).toBe(false);
    expect(publishSeed(stored).parts?.kind).toBe('one');
  });
});

describe('publishing a design with several flags', () => {
  const three = design(
    ['SE', 'GR', 'FR'].map((countryCode, i) => ({
      id: countryCode,
      type: 'flag',
      countryCode,
      x: i * 200,
    })),
  );

  it('a flag can be left out', () => {
    const seed = publishSeed(three);
    const stored = reopen(
      three,
      publishedForm({ ...seed, off: new Set(['1']) }, label),
    );

    expect(countryPartsOf(stored)).toEqual({
      kind: 'several',
      slots: [{ flag: 'SE' }, { flag: 'FR' }],
    });
    expect([...publishSeed(stored).off]).toEqual(['1']);
  });
});

describe('designs without a country', () => {
  it('store no choice about one', () => {
    const plain = design([text('a', 'Hello')]);
    const form = publishedForm(publishSeed(plain), label);

    expect(form.country).toBeUndefined();
    expect(form.templateFields).toHaveLength(1);
  });
});

describe('suggestKind', () => {
  const kind = (
    texts: string[],
    name = 'Untitled design',
    more: object[] = [],
  ) =>
    suggestKind(
      design([...texts.map((t, i) => text(`t${i}`, t)), ...more]),
      name,
    );

  it('goes by the elements first', () => {
    const el = (type: string) => [{ id: 'x', type }];

    expect(kind(['Confirmed'], '', el('participants'))).toBe('participants');
    expect(kind(['Winner!'], '', el('scoreboard'))).toBe('results');
    expect(kind(['Running order'], '', el('scoreboard'))).toBe('running-order');
    expect(
      kind(['Hi'], '', [{ id: 'x', type: 'stats', table: 'Summary' }]),
    ).toBe('stats');
  });

  it('then by the words, in fans’ languages and spelling', () => {
    expect(kind(['Comfirmed', 'Participation'])).toBe('country-news');
    expect(kind(['Vote now for free'])).toBe('voting-recap');
    expect(kind(['We have', 'a winner!'])).toBe('winner');
    expect(kind(['Länder 2027'])).toBe('participants');
    expect(kind(['Мій топ 10'])).toBe('ranking');
    expect(kind([], 'Host city')).toBe('contest-card');
    expect(kind(['Hello'])).toBe('other');
  });

  it('many flags are participants', () => {
    const flags = Array.from({ length: 9 }, (_, i) => ({
      id: `f${i}`,
      type: 'flag',
      countryCode: 'SE',
    }));

    expect(kind([], '', flags)).toBe('participants');
  });
});
