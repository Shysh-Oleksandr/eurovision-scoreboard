import { afterEach, describe, expect, it, vi } from 'vitest';

import { Design, OneCountryParts, parseDesign } from '../model/design';
import { serializeDesign } from '../model/serialize';

import { countryOfText, findNameIn, resetCountryNames } from './countryNames';
import {
  applyCountryFill,
  countryPartsOf,
  EMPTY_FILL,
  fillCountry,
  FillEntry,
  fillSlots,
  heartFileCountry,
  inReadingOrder,
  readPair,
  savedCountries,
  writeName,
  writeNumber,
  writePair,
  writePoints,
} from './countryParts';

/* Made-up designs: no fan's texts or pictures belong in this public repo. */

const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/29/';

let n = 0;
const text = (value: string, over = {}) => {
  n += 1;

  return {
    id: `t${n}:${value}`,
    type: 'text',
    text: value,
    fontSize: 40,
    w: 400,
    h: 60,
    ...over,
  };
};
const flag = (countryCode: string, over = {}) => {
  n += 1;

  return { id: `f${n}`, type: 'flag', countryCode, w: 200, h: 200, ...over };
};
const image = (src: string, over = {}) => {
  n += 1;

  return { id: `i${n}`, type: 'image', src, w: 300, h: 310, ...over };
};
const design = (elements: object[], over = {}): Design =>
  parseDesign({
    id: 'd',
    name: 'Design',
    version: 1,
    canvas: { width: 1080, height: 1350 },
    data: { source: 'live' },
    elements: [{ id: 'branding', type: 'branding' }, ...elements],
    ...over,
  });
const one = (elements: object[], own?: { code: string; name: string }[]) => {
  const parts = countryPartsOf(design(elements), own);

  expect(parts?.kind).toBe('one');

  return parts as OneCountryParts;
};
/** Text ids end in their words, which reads better in an assertion. */
const words = (ids?: string[] | string) =>
  ids === undefined
    ? undefined
    : [ids].flat().map((id) => id.slice(id.indexOf(':') + 1));

const ROMANIA: FillEntry = {
  code: 'RO',
  name: 'Romania',
  artist: 'Ana Pop',
  song: 'Cercuri',
  number: 7,
  points: 120,
};

describe('country names', () => {
  it('ignores case, accents, punctuation and a leading "The"', () => {
    expect(countryOfText('TURKIYE!!')).toBe('TR');
    expect(countryOfText('Türkiye')).toBe('TR');
    expect(countryOfText(' The Netherlands ')).toBe('NL');
    expect(countryOfText('Bosnia and Herzegovina')).toBe('BA');
    expect(countryOfText('antigua & barbuda')).toBe('AG');
  });

  it('knows them in other languages, and the contest’s own', () => {
    expect(countryOfText('España')).toBe('ES');
    expect(countryOfText('Литва')).toBe('LT');
    expect(countryOfText('Griechenland')).toBe('GR');
    expect(countryOfText('Atlantis')).toBeNull();
    expect(
      countryOfText('ATLANTIS', [{ code: 'custom-1', name: 'Atlantis' }]),
    ).toBe('custom-1');
  });

  it('doesn’t take half a name, a number or other words', () => {
    ['North', 'Macedonia!', 'Goodbye', 'Norway 2', '12', '', '!'].forEach(
      (value) => expect(countryOfText(value)).toBeNull(),
    );
  });

  it('finds the longest whole-word name in a sentence', () => {
    const at = (value: string, code: string) => {
      const found = findNameIn(value, code);

      return found && value.slice(found.start, found.end);
    };

    expect(at('Welcome back, North Macedonia!', 'MK')).toBe('North Macedonia');
    expect(at('Він представить Узбекистан', 'UZ')).toBe('Узбекистан');
    expect(at('The Nigerians are here', 'NG')).toBeNull();
    expect(at('Made in the UK', 'GB')).toBeNull();
  });

  describe('without Intl.DisplayNames', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      resetCountryNames();
    });

    it('still knows the app’s names', () => {
      vi.stubGlobal('Intl', { ...Intl, DisplayNames: undefined });
      resetCountryNames();
      expect(countryOfText('Greece')).toBe('GR');
      expect(countryOfText('Griechenland')).toBeNull();
    });
  });
});

describe('hearts that are pictures', () => {
  it('are known by their file', () => {
    expect(
      heartFileCountry(
        `${COMMONS}Eurovision_2026_white_heart_-_Spain.svg/960px-Eurovision_2026_white_heart_-_Spain.svg.png?utm_source=x`,
      ),
    ).toBe('ES');
    expect(
      heartFileCountry(
        `${COMMONS}Eurovision_2026_white_heart_-_Portugal_%28alternative%29.svg`,
      ),
    ).toBe('PT');
    expect(
      heartFileCountry(
        `${COMMONS}Eurovision_Song_Contest_heart_North_Korea_white.svg`,
      ),
    ).toBe('KP');
    expect(
      heartFileCountry('https://x.app/hostingCountryLogos/EuroMalta.svg'),
    ).toBe('MT');
    expect(
      heartFileCountry('https://x.app/hostingCountryLogos/2026-white/MT.svg'),
    ).toBe('MT');
  });

  it('and nothing else is', () => {
    expect(heartFileCountry('https://x.app/photo.jpg')).toBeNull();
    expect(heartFileCountry('asset:1')).toBeNull();
    expect(heartFileCountry(`${COMMONS}Flag_of_Kyiv.svg`)).toBeNull();
    expect(heartFileCountry('https://x.app/%E0%A4%A')).toBeNull();
  });
});

describe('one country', () => {
  it('has its flag, name, song and number', () => {
    const parts = one([
      flag('GR'),
      text('06'),
      text('GREECE'),
      text('MARO - KYMA'),
      text('Vote now'),
    ]);

    expect(parts.home).toEqual({ code: 'GR', name: 'Greece' });
    expect(parts.flags).toHaveLength(1);
    expect(words(parts.names)).toEqual(['GREECE']);
    expect(words(parts.pair)).toEqual(['MARO - KYMA']);
    expect(words(parts.number)).toEqual(['06']);
    expect(parts.nameIn).toBeUndefined();
    expect(parts.points).toBeUndefined();
  });

  it('takes two flags of the same country, not hidden ones', () => {
    expect(one([flag('GR'), flag('GR')]).flags).toHaveLength(2);
    expect(one([flag('GR'), flag('FR', { hidden: true })]).flags).toHaveLength(
      1,
    );
  });

  it('every text with the name counts, also inside a sentence', () => {
    const parts = one([
      flag('SE'),
      text('Sweden'),
      text('SWEDEN\n'),
      text('Goodbye Sweden, see you'),
    ]);

    expect(words(parts.names)).toEqual(['Sweden', 'SWEDEN\n']);
    expect(words(parts.nameIn)).toEqual(['Goodbye Sweden, see you']);
  });

  it('knows a heart that is a picture by its file or the name', () => {
    const byFile = one([
      image(`${COMMONS}Eurovision_2026_heart_-_Malta.svg`),
      text('Welcome back!'),
    ]);

    expect(byFile.home.code).toBe('MT');
    expect(byFile.picture).toBeDefined();
    expect(byFile.names).toBeUndefined();

    const byName = one([image('asset:1'), text('Cyprus')]);

    expect(byName.home.code).toBe('CY');
    expect(byName.picture).toBeDefined();
  });

  it('leaves a background picture alone', () => {
    const parts = one([
      image('asset:1', { w: 1080, h: 1350 }),
      text('QATAR 9'),
    ]);

    expect(parts.picture).toBeUndefined();
    expect(words(parts.nameIn)).toEqual(['QATAR 9']);
  });

  it('a custom entry’s flag goes by the name beside it', () => {
    const parts = one([
      flag('custom-9', { flag: 'https://x.app/f.png' }),
      text('SCOTLAND '),
    ]);

    expect(parts.home.code).toBe('GB-SCT');
  });

  it('counts the points only when the text has them once', () => {
    expect(words(one([flag('PH'), text('WITH 211 POINTS')]).points)).toEqual([
      'WITH 211 POINTS',
    ]);
    expect(
      one([flag('PH'), text('1st: 25 points, 2nd: 22 points')]).points,
    ).toBeUndefined();
  });

  it('is nothing with a board, two pictures or no name', () => {
    expect(
      countryPartsOf(design([flag('GR'), { id: 's', type: 'scoreboard' }])),
    ).toBeNull();
    expect(
      countryPartsOf(
        design([image('asset:1'), image('asset:2'), text('Malta')]),
      ),
    ).toBeNull();
    expect(
      countryPartsOf(design([image('asset:1'), text('Hello')])),
    ).toBeNull();
    expect(countryPartsOf(design([text('Malta')]))).toBeNull();
  });
});

describe('what must not match', () => {
  it('a range of dates isn’t an artist and a song', () => {
    [
      '31 DECEMBER - 3 JANUARY',
      '18 - 20 mai',
      '3 січня - 5 лютого',
      '120 - 98',
      'Heat-one',
      'One line - and\nanother',
    ].forEach((value) => expect(readPair(value)).toBeNull());
  });

  it('digits set as several texts aren’t a number', () => {
    expect(
      one([flag('BR'), text('20'), text('3'), text('0')]).number,
    ).toBeUndefined();
    expect(one([flag('BR'), text('2030')]).number).toBeUndefined();
  });

  it('slogans and split names stay ordinary texts', () => {
    const parts = one([
      flag('MK'),
      text('“Not Enough Budget”'),
      text('GOODBYE'),
      text('North'),
      text('Macedonia!'),
    ]);

    expect(parts.names).toBeUndefined();
    expect(parts.nameIn).toBeUndefined();
    expect(parts.pair).toBeUndefined();
  });

  it('two songs: neither is the entry’s', () => {
    expect(
      one([flag('GR'), text('A – B'), text('C – D')]).pair,
    ).toBeUndefined();
  });
});

describe('the maker’s way of writing', () => {
  it('names', () => {
    expect(writeName('GREECE', 'Romania')).toBe('ROMANIA');
    expect(writeName(' Turkiye!! ', 'Romania')).toBe(' Romania!! ');
    expect(writeName('The NETHERLANDS', 'Romania')).toBe('ROMANIA');
    expect(writeName('Greece\n\n', 'Romania')).toBe('Romania\n\n');
  });

  it('artist and song', () => {
    expect(writePair('Naro – “BIM!”', ROMANIA)).toBe('Ana Pop – “Cercuri”');
    expect(writePair('MARO - KYMA', ROMANIA)).toBe('ANA POP - CERCURI');
    expect(writePair('MARO - Kyma-Kyma', ROMANIA)).toBe('Ana Pop - Cercuri');
    expect(writePair('Naro – "Bim"', { artist: 'Ana Pop' })).toBe('Ana Pop');
    expect(writePair('Naro – "Bim"', { song: 'Cercuri' })).toBe('"Cercuri"');
    expect(writePair('Naro – "Bim"', {})).toBe('');
  });

  it('number and points', () => {
    expect(writeNumber('06', 7)).toBe('07');
    expect(writeNumber('12', 7)).toBe('7');
    expect(writeNumber('06', 17)).toBe('17');
    expect(writeNumber('06')).toBe('');
    expect(writePoints('WITH 211 POINTS', 9)).toBe('WITH 9 POINTS');
    expect(writePoints('WITH 211 POINTS')).toBe('');
  });
});

describe('filling in', () => {
  const heart = () =>
    image(`${COMMONS}Eurovision_2026_heart_-_Malta.svg`, {
      x: 10,
      y: 20,
      rotation: 5,
    });

  it('changes the parts together and nothing else', () => {
    const base = design([
      flag('GR'),
      text('06'),
      text('GREECE'),
      text('MARO - KYMA'),
      text('Goodbye Greece'),
      text('Vote now'),
    ]);
    const parts = countryPartsOf(base) as OneCountryParts;
    const next = applyCountryFill(base, fillCountry(base, parts, ROMANIA));

    expect(
      next.elements.map((el) =>
        el.type === 'text' ? el.text : el.type === 'flag' ? el.countryCode : '',
      ),
    ).toEqual([
      '',
      'RO',
      '07',
      'ROMANIA',
      'ANA POP - CERCURI',
      'Goodbye Romania',
      'Vote now',
    ]);
    expect(next.elements[6]).toBe(base.elements[6]);
  });

  it('empties what isn’t known', () => {
    const base = design([flag('GR'), text('06'), text('Maro - Kyma')]);
    const fill = fillCountry(base, countryPartsOf(base) as OneCountryParts, {
      code: 'ES',
      name: 'Spain',
    });

    expect(Object.values(fill.texts)).toEqual(['', '']);
  });

  it('puts our 2026 heart in the picture’s place', () => {
    const base = design([heart(), text('Malta')]);
    const parts = countryPartsOf(base) as OneCountryParts;
    const [, el] = applyCountryFill(
      base,
      fillCountry(base, parts, ROMANIA),
    ).elements;

    expect(el).toMatchObject({
      type: 'flag',
      countryCode: 'RO',
      shape: 'heart',
      use2026WhiteHeart: true,
      x: 10,
      y: 20,
      w: 300,
      h: 310,
      rotation: 5,
    });
  });

  it('gives an own entry its picture, and takes it away again', () => {
    const base = design([flag('GR'), text('Greece')]);
    const parts = countryPartsOf(base) as OneCountryParts;
    const own = applyCountryFill(
      base,
      fillCountry(base, parts, {
        code: 'custom-1',
        name: 'Atlantis',
        flag: 'https://x.app/a.png',
      }),
    );

    expect(own.elements[1]).toMatchObject({
      countryCode: 'custom-1',
      flag: 'https://x.app/a.png',
    });
    expect(
      applyCountryFill(own, fillCountry(own, parts, ROMANIA)).elements[1],
    ).not.toHaveProperty('flag');
  });

  it('the design’s own country is what the maker saved', () => {
    const base = design([heart(), text('Malta')]);
    const fill = fillCountry(base, countryPartsOf(base) as OneCountryParts, {
      code: 'MT',
      name: 'Malta',
      number: 3,
    });

    expect(fill).toBe(EMPTY_FILL);
    expect(applyCountryFill(base, fill)).toBe(base);
  });
});

describe('several flags', () => {
  const row = (code: string, name: string, x: number, y: number) => [
    flag(code, { x, y, w: 60, h: 60 }),
    text(name, { x: x + 70, y, w: 200, h: 60 }),
  ];

  it('reads top to bottom, left to right', () => {
    const box = (id: string, x: number, y: number) => ({
      id,
      x,
      y,
      w: 9,
      h: 40,
    });

    expect(
      inReadingOrder([
        box('d', 300, 108),
        box('b', 300, 4),
        box('c', 0, 100),
        box('a', 0, 10),
      ]).map((b) => b.id),
    ).toEqual(['a', 'b', 'c', 'd']);
  });

  it('gives each flag the nearest text with its name', () => {
    const base = design([
      ...row('SE', 'Sweden', 0, 200),
      ...row('GR', 'Greece', 0, 0),
      ...row('SE', 'SWEDEN', 0, 400),
    ]);
    const parts = countryPartsOf(base);

    expect(parts?.kind).toBe('several');
    expect(
      parts?.kind === 'several' && parts.slots.map((s) => words(s.name)?.[0]),
    ).toEqual(['Greece', 'Sweden', 'SWEDEN']);
  });

  it('is a list from eight flags on', () => {
    const codes = ['SE', 'GR', 'FR', 'IT', 'ES', 'PT', 'NO', 'FI'];
    const flags = codes.map((c, i) => flag(c, { x: i * 100 }));

    expect(countryPartsOf(design(flags))?.kind).toBe('list');
    expect(countryPartsOf(design(flags.slice(1)))?.kind).toBe('several');
    expect(
      countryPartsOf(design([...flags, { id: 'p', type: 'participants' }])),
    ).toBeNull();
  });

  it('moves countries through the places and drops the left-over ones', () => {
    const base = design([
      ...row('SE', 'SWEDEN', 0, 0),
      ...row('GR', 'Greece', 0, 100),
      ...row('FR', 'France', 0, 200),
    ]);
    const parts = countryPartsOf(base);

    if (!parts || parts.kind === 'one') throw new Error('slots expected');
    const saved = savedCountries(base, parts);

    expect(saved.map((c) => c.name)).toEqual(['Sweden', 'Greece', 'France']);
    expect(applyCountryFill(base, fillSlots(base, parts, saved))).toBe(base);

    const next = applyCountryFill(
      base,
      fillSlots(base, parts, [ROMANIA, saved[0]]),
    );

    expect(
      next.elements
        .slice(1)
        .map((el) =>
          el.type === 'text'
            ? el.text
            : el.type === 'flag' && !el.hidden
            ? el.countryCode
            : null,
        ),
    ).toEqual(['RO', 'ROMANIA', 'SE', 'Sweden', null, '']);
  });
});

describe('the maker’s choice', () => {
  it('wins over the rules, without what has gone since', () => {
    const base = design([flag('GR', { id: 'flag' }), text('Greece')]);

    expect(countryPartsOf({ ...base, country: { kind: 'off' } })).toBeNull();
    expect(
      countryPartsOf({
        ...base,
        country: {
          kind: 'one',
          home: { code: 'GR', name: 'Greece' },
          flags: ['flag'],
          names: ['gone'],
        },
      }),
    ).toMatchObject({ flags: ['flag'], names: undefined });
    expect(
      countryPartsOf({
        ...base,
        country: {
          kind: 'one',
          home: { code: 'GR', name: 'Greece' },
          names: ['gone'],
        },
      }),
    ).toBeNull();
  });

  it('follows the flag and the name changed in the editor since', () => {
    const base = design([
      flag('SE', { id: 'flag' }),
      text('Sweden', { id: 'name' }),
    ]);

    expect(
      countryPartsOf({
        ...base,
        country: {
          kind: 'one',
          home: { code: 'GR', name: 'Greece' },
          flags: ['flag'],
          names: ['name'],
        },
      }),
    ).toMatchObject({ home: { code: 'SE', name: 'Sweden' } });
  });

  it('isn’t added to documents without one', () => {
    const base = design([flag('GR'), text('Greece')]);

    expect(
      serializeDesign(parseDesign(JSON.parse(serializeDesign(base)))),
    ).toBe(serializeDesign(base));
    expect(serializeDesign(base)).not.toMatch(/"country"|fieldsFinal/);
  });
});
