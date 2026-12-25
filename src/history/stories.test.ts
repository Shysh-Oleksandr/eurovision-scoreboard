import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import type { EditionsIndex } from './editionsData';
import { FACT_ORDER, HistoryFact } from './stats/facts';
import {
  HistoryStory,
  sourcesOf,
  storyOfEdition,
  storyOfEntry,
} from './stories';

import { SUPPORTED_LOCALES } from '@/i18n/catalog';

/* stories.json holds only what the review allows (.scratch/history/spec-v3.md §3). */

const read = (name: string) =>
  fs.readFileSync(
    path.join(process.cwd(), 'public', 'data', 'editions', name),
    'utf8',
  );
const text = read('stories.json');
const stories = JSON.parse(text) as HistoryStory[];
const index = JSON.parse(read('index.json')) as EditionsIndex;
const facts = JSON.parse(read('facts.json')) as HistoryFact[];

describe('stories.json', () => {
  it('has one story per line and one per edition', () => {
    expect(text.trim().split('\n')).toHaveLength(stories.length + 2);
    expect(new Set(stories.map((s) => s.id)).size).toBe(stories.length);
    expect(new Set(stories.map((s) => `${s.series} ${s.year}`)).size).toBe(
      stories.length,
    );
  });

  it.each(stories.map((s) => [s.id, s] as const))('%s is complete', (_, s) => {
    expect(
      index.editions.some((e) => e.series === s.series && e.year === s.year),
    ).toBe(true);
    if (s.entry) {
      expect(
        index.entries.some((e) => e.series === s.series && e.id === s.entry),
      ).toBe(true);
    }
    for (const kind of s.replaces ?? []) {
      expect(FACT_ORDER).toContain(kind);
      expect(
        facts.some(
          (f) =>
            f.kind === kind &&
            f.series === s.series &&
            'year' in f &&
            f.year === s.year,
        ),
      ).toBe(true);
    }

    expect(Object.keys(s.text).sort()).toEqual([...SUPPORTED_LOCALES].sort());
    for (const line of Object.values(s.text)) {
      expect(line).toMatch(/^\S.*[.»“”]$/);
      expect(line).not.toMatch(/\u00a0|'|\s{2}/);
      expect(line.length).toBeLessThanOrEqual(230);
    }

    expect(s.sources.length).toBeGreaterThan(0);
    for (const { name, url } of s.sources) {
      expect(name).toBeTruthy();
      expect(new URL(url).protocol).toBe('https:');
      expect(new URL(url).hostname).not.toMatch(
        /wikipedia|wikiwand|fandom|escunited|esctoday|wiwibloggs/,
      );
    }
    expect(s.checked).toMatch(/^20\d\d-\d\d-\d\d$/);
  });

  it('is found by edition and entry', () => {
    expect(storyOfEdition(stories, 'esc', 1969)?.replaces).toEqual([
      'sharedWin',
    ]);
    expect(storyOfEntry(stories, 'esc', '1958-IT')?.year).toBe(1958);
    expect(storyOfEdition(stories, 'jesc', 1969)).toBeUndefined();
    expect(storyOfEdition(stories, 'esc', 2016)).toBeUndefined();
  });

  it('names a source once', () => {
    const iceland = storyOfEdition(stories, 'esc', 2021) as HistoryStory;

    expect(iceland.sources).toHaveLength(2);
    expect(sourcesOf(iceland).map((s) => s.name)).toEqual(['RTÉ']);
  });
});
