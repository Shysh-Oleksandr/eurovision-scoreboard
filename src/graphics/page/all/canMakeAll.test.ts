import { describe, expect, it } from 'vitest';

import { Design, parseDesign } from '../../model/design';
import { countryPartsOf } from '../../templates/countryParts';

import { canMakeAll } from './canMakeAll';

// Shaped like fans' designs, trimmed to what decides.
const design = (elements: object[], over: object = {}): Design =>
  parseDesign({
    id: 'd',
    name: 'Sample',
    version: 1,
    canvas: { width: 1080, height: 1080, autoSize: false, background: [] },
    data: { source: 'live' },
    elements: elements.map((el, i) => ({
      id: `e${i}`,
      x: 0,
      y: i * 90,
      ...el,
    })),
    ...over,
  });
const text = (words: string) => ({
  type: 'text',
  text: words,
  fontSize: 60,
  w: 600,
  h: 80,
});
const flag = (code: string) => ({
  type: 'flag',
  countryCode: code,
  w: 90,
  h: 60,
});
const two = [
  { code: 'GR', name: 'Greece' },
  { code: 'SE', name: 'Sweden' },
];
const can = (d: Design, entries = two) => {
  const parts = countryPartsOf(d);

  return canMakeAll(
    d,
    undefined,
    parts?.kind === 'one' ? parts : null,
    entries,
  );
};

describe('canMakeAll', () => {
  it('a fan’s design that names its country, alone or in a sentence', () => {
    expect(can(design([flag('GR'), text('GREECE')]))).toBe(true);
    expect(can(design([flag('GR'), text('Greece is confirmed!')]))).toBe(true);
  });

  it('not with only a flag to change, nor about several', () => {
    expect(can(design([flag('GR'), text('Vote now')]))).toBe(false);
    expect(can(design([flag('GR'), flag('SE'), text('Greece')]))).toBe(false);
  });

  it('not when its maker turned Country off', () => {
    expect(
      can(design([flag('GR'), text('GREECE')], { country: { kind: 'off' } })),
    ).toBe(false);
  });

  it('copies of ours follow the same rule, except those about one host', () => {
    const copy = (starter: string) =>
      design([flag('GR'), text('Greece')], { madeFrom: { starter } });

    expect(can(copy('recap'))).toBe(true);
    expect(can(copy('hosts'))).toBe(false);
    expect(can(copy('contest'))).toBe(false);
    expect(can(copy('nfLineup'))).toBe(false);
  });

  it('four of ours', () => {
    const d = design([flag('GR'), text('Greece')]);

    expect(
      (['news', 'winner', 'song', 'recap', 'hosts', 'contest'] as const).map(
        (id) => canMakeAll(d, id, null, two),
      ),
    ).toEqual([true, true, true, true, false, false]);
  });

  it('needs somebody to make them for', () => {
    expect(can(design([flag('GR'), text('GREECE')]), [])).toBe(false);
    expect(can(design([flag('GR'), text('GREECE')]), two.slice(1))).toBe(false);
  });
});
