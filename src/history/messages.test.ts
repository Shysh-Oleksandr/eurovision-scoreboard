import fs from 'node:fs';
import path from 'node:path';

import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { FACT_ORDER } from './stats/facts';
import { FAN_TEXTS } from './yours/yoursContext';

import { languageTag, SUPPORTED_LOCALES } from '@/i18n/catalog';

/*
 * Every History string the components ask for exists, in every locale:
 * the static keys found in the source, and the families built from data
 * (series, eras, channels, stages).
 */

const root = process.cwd();
const read = (locale: string) =>
  JSON.parse(
    fs.readFileSync(path.join(root, 'messages', `${locale}.json`), 'utf8'),
  ).history as Record<string, unknown>;
const get = (tree: unknown, key: string) =>
  key
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        node && typeof node === 'object'
          ? (node as Record<string, unknown>)[part]
          : undefined,
      tree,
    );

const sourceKeys = () => {
  const dir = path.join(root, 'src', 'history', 'components');
  const keys = new Set<string>();

  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.tsx') || name.endsWith('.test.tsx')) continue;
    const text = fs.readFileSync(path.join(dir, name), 'utf8');

    for (const match of text.matchAll(/\bt\(\s*'([a-zA-Z.]+)'/g)) {
      keys.add(match[1]);
    }
  }

  return keys;
};

const FAMILIES = [
  ...['in', 'withOthers', 'several', 'withImaginary', 'imaginary'].map(
    (k) => `entry.sung.${k}`,
  ),
  'series.esc',
  'series.jesc',
  // Country pages (.scratch/history/spec-v2.md §4): the strip's legend and
  // the votes' channels.
  ...['won', 'top5', 'top10', 'final', 'nq', 'dq', 'cancelled', 'absent'].map(
    (kind) => `country.strip.${kind}`,
  ),
  ...['combined', 'jury', 'televote'].map((c) => `country.votes.${c}`),
  'country.strip.resultPlace',
  'country.strip.resultPoints',
  'records.title',
  ...['e1957', 'e1975', 'e2016', 'j2003', 'j2017'].map(
    (e) => `records.era.${e}`,
  ),
  ...['final', 'semi', 'semi1', 'semi2'].map((s) => `pair.short.${s}`),
  'fans.view',
  ...['combined', 'jury', 'televote'].map((c) => `share.perMeeting.${c}`),
  ...['atEsc', 'atJesc', 'lastMeetings', 'lastMeetingsSplit'].map(
    (k) => `share.${k}`,
  ),
  // The computed facts, a sentence per kind (docs/history.md §12).
  ...FACT_ORDER.map((kind) => `facts.${kind}`),
  'countries.title',
  'pair.title',
  'seriesTab.esc',
  'seriesTab.jesc',
  ...['final', 'semi', 'semi1', 'semi2'].map((s) => `edition.stages.${s}`),
  ...[
    'jury',
    'televote',
    'online',
    'kids',
    'adults',
    'experts',
    'national',
  ].map((c) => `edition.channels.${c}`),
];

describe('History messages', () => {
  it('has every key the components use, in every locale', () => {
    const en = read('en');
    const keys = [...sourceKeys()].filter(
      // `useTranslations('history.edition.stages')` keys
      (key) => !['final', 'semi', 'semi1', 'semi2'].includes(key),
    );
    const eras = Object.keys((en.era as object) ?? {}).map((k) => `era.${k}`);

    for (const locale of SUPPORTED_LOCALES) {
      const messages = read(locale);
      const missing = [...keys, ...FAMILIES, ...eras].filter(
        (key) => typeof get(messages, key) !== 'string',
      );

      expect(missing, locale).toEqual([]);
    }
  });

  it('has a sentence for every voting era', async () => {
    const { votingEraOf } = await import('./votingEras');
    const en = read('en');
    const eras = new Set<string>();

    for (let year = 1956; year <= 2030; year += 1) {
      eras.add(votingEraOf('esc', year));
      if (year >= 2003) eras.add(votingEraOf('jesc', year));
    }
    eras.add(votingEraOf('esc', 2020, true));

    for (const era of eras) {
      expect(typeof get(en, `era.${era}`), era).toBe('string');
    }
  });

  it('words Yours in every locale, whatever the numbers', () => {
    const dir = path.join(root, 'src', 'history', 'yours', 'components');
    const used = new Set<string>();

    for (const name of fs.readdirSync(dir)) {
      const text = fs.readFileSync(path.join(dir, name), 'utf8');

      for (const match of text.matchAll(/\bt\(\s*'([a-zA-Z0-9.]+)'/g)) {
        used.add(match[1]);
      }
    }
    expect(used.size).toBeGreaterThan(60);

    for (const locale of SUPPORTED_LOCALES) {
      const messages = { history: read(locale) };
      const t = createTranslator({
        locale: languageTag(locale),
        messages,
        namespace: 'history.yours',
        onError: (error) => {
          throw error;
        },
      }) as unknown as (key: string, values: Record<string, unknown>) => string;

      for (const key of used) {
        const text = get(messages.history, `yours.${key}`);

        expect(typeof text, `${locale} ${key}`).toBe('string');
        for (const n of [0, 1, 2, 5, 22]) {
          // Every argument any of them takes.
          const values = Object.fromEntries(
            [...(text as string).matchAll(/\{(\w+)/g)].map(([, name]) => [
              name,
              n,
            ]),
          );

          expect(t(key, values), `${locale} ${key} ${n}`).toBeTruthy();
        }
      }
    }
  });
});

describe('another fan’s pages', () => {
  it.each(SUPPORTED_LOCALES)('have their own words in %s', (locale) => {
    const yours = get(read(locale), 'yours');

    FAN_TEXTS.forEach((key) => {
      expect(typeof get(yours, key), key).toBe('string');
      expect(typeof get(yours, `fan.${key}`), `fan.${key}`).toBe('string');
    });
  });
});
