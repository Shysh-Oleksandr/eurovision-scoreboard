import { describe, expect, it } from 'vitest';

import { Design, parseDesign } from './design';
import {
  DesignColors,
  designColors,
  readDesignColor,
  usesDesignColors,
  withShownColors,
} from './designColors';
import { parseGradient } from './presets';

import { ALL_COUNTRIES } from '@/data/countries/common-countries';
import { FLAG_COLORS } from '@/data/countries/flagColors.generated';

const design = (fill: string, color = '#ffffff'): Design =>
  parseDesign({
    id: 'd',
    name: 'd',
    version: 1,
    data: { source: 'live' },
    canvas: {
      width: 100,
      height: 100,
      background: [{ kind: 'color', value: 'var(--design-bg, #000000)' }],
    },
    elements: [
      {
        id: 's',
        type: 'stack',
        children: [{ id: 't', type: 'text', text: 'x', fontSize: 10, color }],
      },
      { id: 'r', type: 'shape', fill: { kind: 'gradient', value: fill } },
    ],
  });
const year = (y: string) => ({ kind: 'year' as const, year: y });
const RED = ['#cc0000', '#00aa00'];

describe('designColors', () => {
  it('repeats a flag’s colours when it has fewer than three', () => {
    const c = designColors(year('2026'), 'flag', RED);

    expect([c['--flag-1'], c['--flag-2'], c['--flag-3']]).toEqual([
      '#cc0000',
      '#00aa00',
      '#cc0000',
    ]);
  });

  it('puts black on a light flag colour and white on a dark one', () => {
    const c = designColors(year('2026'), 'flag', ['#ffffff', '#000033']);

    expect(c['--flag-ink-1']).toBe('#111111');
    expect(c['--flag-ink-2']).toBe('#ffffff');
  });

  it('uses the theme’s accent without a country', () => {
    const c = designColors(year('2026'), 'flag', null);

    expect(c['--flag-1']).toBe(c['--design-bar-1']);
    expect(c['--design-bg']).toBe(
      designColors(year('2026'), 'dark', null)['--design-bg'],
    );
  });

  it('differs by theme, and by palette', () => {
    const at = (y: string, p: 'bright' | 'dark') =>
      designColors(year(y), p, null)['--design-bg'];

    expect(new Set([at('2026', 'dark'), at('2024', 'dark')]).size).toBe(2);
    expect(new Set([at('2026', 'dark'), at('2026', 'bright')]).size).toBe(2);
  });
});

describe('withShownColors', () => {
  const shown = {
    '--flag-1': '#123456',
    '--design-bg': '#abcdef',
  } as DesignColors;

  it('writes the shown colours into every fill and text', () => {
    const out = withShownColors(
      design(
        'linear-gradient(0deg, transparent, var(--flag-1, #c60b1e))',
        'var(--flag-1)',
      ),
      shown,
    );

    expect(out.canvas.background[0]).toMatchObject({
      value: 'var(--design-bg, #abcdef)',
    });
    expect(JSON.stringify(out.elements)).toContain(
      'linear-gradient(0deg, transparent, var(--flag-1, #123456))',
    );
    expect(JSON.stringify(out.elements)).toContain(
      '"color":"var(--flag-1, #123456)"',
    );
  });

  it('leaves everything else, and the document itself, alone', () => {
    const plain = design('linear-gradient(0deg, #000, var(--accent))');

    plain.canvas.background = [];
    expect(withShownColors(plain, shown)).toBe(plain);
    expect(usesDesignColors(plain)).toBe(false);
    expect(usesDesignColors(design('#fff'))).toBe(true);
  });
});

it('reads a colour that follows something', () => {
  expect(readDesignColor('var(--flag-2, #ffffff)')).toEqual({
    name: '--flag-2',
    fallback: '#ffffff',
  });
  expect(readDesignColor('#ffffff')).toBeNull();
  expect(readDesignColor('var(--accent)')).toBeNull();
  expect(
    readDesignColor('color-mix(in srgb, var(--flag-1, #fff) 40%, #000)'),
  ).toBeNull();
});

it('splits a gradient between its stops', () => {
  expect(
    parseGradient('linear-gradient(90deg, rgba(0, 0, 0, 0.5), var(--a, #fff))'),
  ).toEqual({ angle: 90, from: 'rgba(0, 0, 0, 0.5)', to: 'var(--a, #fff)' });
});

it('knows every built-in flag (yarn gen:flag-colors)', () => {
  expect(ALL_COUNTRIES.filter((c) => !FLAG_COLORS[c.code])).toEqual([]);
});
