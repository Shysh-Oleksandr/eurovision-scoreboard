import { describe, expect, it } from 'vitest';

import {
  fromHsv,
  fromRgb,
  readColor,
  readTypedColor,
  toHex,
  toHsv,
  writeColor,
  writeRgba,
} from './color';
import { readGradient, writeGradient } from './gradient';
import FIXTURE from './storedColors.fixture.json';
import {
  isGradientValue,
  isSameValue,
  normalizeValue,
  paintValue,
  readValue,
  toStoredValue,
  valueToHex,
} from './value';

import {
  colorToHex,
  hslStringToHex,
  parseColor,
} from '@/helpers/colorConversion';

const collapse = (text: string) => text.replace(/\s+/g, ' ');

describe('stored values', () => {
  it('reads every solid from saved themes and writes it back the same', () => {
    for (const value of FIXTURE.solids) {
      const read = readValue(value);

      expect(read?.color, value).toBeDefined();
      if (/^\d/.test(value)) {
        expect(toStoredValue(value)).toBe(value.replace(/ 1$/, ''));
      }
    }
  });

  it('reads every gradient from saved themes and writes it back the same', () => {
    for (const value of FIXTURE.gradients) {
      const read = readValue(value);

      expect(read?.gradient, value).toBeDefined();

      const written = writeGradient(read!.gradient!);

      if (!value.includes('(deg')) {
        expect(collapse(written)).toBe(collapse(value));
      }
      expect(normalizeValue(written)).toBe(normalizeValue(value));
    }
  });

  it('agrees with the helpers the board uses', () => {
    for (const value of FIXTURE.solids) {
      if (/^\d/.test(value) && value.split(' ').length === 3) {
        expect(valueToHex(value)?.toLowerCase()).toBe(hslStringToHex(value));
      }
    }
  });
});

describe('readColor', () => {
  it.each([
    ['#03a', '#0033AA', 1],
    ['#0033A0', '#0033A0', 1],
    ['#0033a080', '#0033A0', 0.5],
    ['rgb(0, 51, 160)', '#0033A0', 1],
    ['RGBA(0,51,160, 0.25)', '#0033A0', 0.25],
    ['rgb(0 51 160 / 50%)', '#0033A0', 0.5],
    ['rgba(255, 237, 109.00000000000001, 1)', '#FFED6D', 1],
    ['hsl(0, 100%, 50%)', '#FF0000', 1],
    ['hsla(0, 100%, 50%, .5)', '#FF0000', 0.5],
    ['hsl(-240deg 100% 50%)', '#00FF00', 1],
    ['120 100% 50%', '#00FF00', 1],
    ['120 100% 50% 0.4', '#00FF00', 0.4],
    ['360 100% 50%', '#FF0000', 1],
  ])('%s', (text, hex, alpha) => {
    const color = readColor(text)!;

    expect(toHex(color)).toBe(hex);
    expect(color.a).toBe(alpha);
  });

  it.each(['', 'red', '#12', '#12345', 'NaN NaN% NaN%', '12 40', 'rgb(1, 2)'])(
    'gives nothing for %j',
    (text) => {
      expect(readColor(text)).toBeNull();
      expect(readValue(text)).toBeNull();
      expect(paintValue(text)).toBeUndefined();
      expect(toStoredValue(text)).toBeUndefined();
    },
  );

  it('reads what is typed: without #, short, with its own opacity', () => {
    expect(toHex(readTypedColor('0033a0')!.color)).toBe('#0033A0');
    expect(readTypedColor(' 03a ')).toMatchObject({ isShort: true });
    expect(readTypedColor('0033a0')).toMatchObject({
      isShort: false,
      hasAlpha: false,
    });
    expect(readTypedColor('#0033a080')).toMatchObject({ hasAlpha: true });
    expect(readTypedColor('rgb(1, 2, 3)')).toMatchObject({ hasAlpha: false });
    expect(readTypedColor('rgba(1, 2, 3, 1);')).toMatchObject({
      hasAlpha: true,
    });
    expect(readTypedColor('hello')).toBeNull();
  });
});

describe('writing a solid', () => {
  it('gives every hex back exactly, to the picker and to the board', () => {
    // Primes, so the channels don't move together.
    for (let n = 0; n < 16777216; n += 7919) {
      const rgb: [number, number, number] = [n >> 16, (n >> 8) & 255, n & 255];
      const stored = writeColor(fromRgb(rgb));
      const hex = `#${n.toString(16).padStart(6, '0')}`;

      expect(valueToHex(stored)).toBe(hex.toUpperCase());
      expect(hslStringToHex(stored)).toBe(hex);
      expect(colorToHex(stored)).toBe(hex);
      expect(parseColor(stored)).toBe(stored);
    }
  });

  it('writes the transparency only when there is some', () => {
    expect(writeColor({ h: 120, s: 100, l: 50, a: 1 })).toBe('120 100% 50%');
    expect(writeColor({ h: 120, s: 100, l: 50, a: 0.999 })).toBe(
      '120 100% 50%',
    );
    expect(writeColor({ h: 120, s: 100, l: 50, a: 0.25 })).toBe(
      '120 100% 50% 0.25',
    );
    expect(writeRgba({ h: 120, s: 100, l: 50, a: 0 })).toBe(
      'rgba(0, 255, 0, 0)',
    );
  });
});

describe('the thumbs', () => {
  it('keep the hue of grey and the saturation of black', () => {
    const last = { h: 210, s: 0.6, v: 0.5 };

    expect(toHsv(readColor('#808080')!, last)).toMatchObject({ h: 210, s: 0 });
    expect(toHsv(readColor('#000000')!, last)).toEqual({
      h: 210,
      s: 0.6,
      v: 0,
    });
  });

  it('come back from a colour they gave', () => {
    const color = fromHsv({ h: 210, s: 0.6, v: 0.5 }, 1);
    const { h, s, v } = toHsv(color);

    expect(toHex(color)).toBe('#335980');
    expect(h).toBeCloseTo(210, -1);
    expect(s).toBeCloseTo(0.6, 2);
    expect(v).toBeCloseTo(0.5, 2);
  });
});

describe('comparing', () => {
  it('ignores how a colour is written', () => {
    const same = ['#00FF00', '#0f0', 'rgb(0, 255, 0)', 'hsl(120, 100%, 50%)'];

    same.forEach((value) =>
      expect(normalizeValue(value)).toBe(normalizeValue('120 100% 50%')),
    );
    expect(normalizeValue('0 0% 100% 0.5')).not.toBe(
      normalizeValue('0 0% 100%'),
    );
    expect(normalizeValue('  what?')).toBe('what?');
  });

  it('ignores how a gradient is written', () => {
    expect(
      normalizeValue('linear-gradient(to right, #f00, rgb(0, 0, 255))'),
    ).toBe(
      normalizeValue(
        'linear-gradient(90deg, RGBA(255,0,0,1) 0%, hsl(240, 100%, 50%) 100%)',
      ),
    );
    expect(normalizeValue('linear-gradient(90deg, #f00, #00f)')).not.toBe(
      normalizeValue('linear-gradient(80deg, #f00, #00f)'),
    );
  });

  it('knows the whole numbers the old picker stored', () => {
    expect(isSameValue('221 100% 31%', '#0033A0')).toBe(true);
    expect(normalizeValue('221 100% 31%')).not.toBe(normalizeValue('#0033A0'));
    expect(isSameValue('#0033A1', '#0033A0')).toBe(false);
    expect(isSameValue('221 100% 31%', '221 100% 31% 0.5')).toBe(false);
    expect(isSameValue('0 0% 100%', 'hsl(210, 0%, 100%)')).toBe(true);

    for (const value of FIXTURE.solids) {
      const stored = parseColor(valueToHex(value)!);

      if (readColor(value)!.a === 1) {
        expect(isSameValue(stored, valueToHex(value)), value).toBe(true);
      }
    }
  });
});

describe('painting', () => {
  it('gives CSS for every value', () => {
    expect(paintValue('120 100% 50%')).toBe('#00FF00');
    expect(paintValue('120 100% 50% 0.5')).toBe('rgba(0, 255, 0, 0.5)');
    expect(paintValue('linear-gradient(deg, #f00 0%, #00f 100%)')).toBe(
      'linear-gradient(0deg, #f00 0%, #00f 100%)',
    );
    expect(isGradientValue('radial-gradient(circle, #f00, #00f)')).toBe(true);
    expect(isGradientValue(undefined)).toBe(false);
    expect(readGradient('#fff')).toBeNull();
  });
});
