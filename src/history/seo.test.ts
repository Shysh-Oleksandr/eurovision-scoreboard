import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import type { EditionFile, EditionsIndex, EditionsVotes } from './editionsData';
import { parseHistoryPath } from './route';
import {
  historyJsonLd,
  historyMeta,
  historyPaths,
  PAIR_SITEMAP_MIN_MEETINGS,
} from './seo';
import { buildVotesView } from './stats/votesView';

const dir = path.join(process.cwd(), 'public', 'data', 'editions');
const index = JSON.parse(
  fs.readFileSync(path.join(dir, 'index.json'), 'utf8'),
) as EditionsIndex;
const votes = buildVotesView(
  JSON.parse(
    fs.readFileSync(path.join(dir, 'votes.json'), 'utf8'),
  ) as EditionsVotes,
);
const dataFor = (pathname: string) => {
  const route = parseHistoryPath(pathname);

  if (!route) throw new Error(pathname);
  if (route.kind !== 'edition') return { route, index, votes };
  const summary = index.editions.find(
    (e) => e.series === route.series && e.year === route.year,
  );
  const file = path.join(dir, `${route.series}-${route.year}.json`);

  return {
    route,
    index,
    summary,
    edition: summary
      ? (JSON.parse(fs.readFileSync(file, 'utf8')) as EditionFile)
      : null,
  };
};

describe('History SEO', () => {
  it('titles an edition with its city and winner', () => {
    const meta = historyMeta(dataFor('/history/esc/2024'));

    expect(meta?.title).toBe('Eurovision 2024 in Malmö: results and votes');
    expect(meta?.description).toContain(
      'Switzerland won with Nemo, “The Code”',
    );
    expect(meta?.description).toContain('591 points');
  });

  it('titles an entry with its country, artist and song', () => {
    const meta = historyMeta(dataFor('/history/esc/2024/ua'));

    expect(meta?.title).toBe(
      'Ukraine at Eurovision 2024: alyona alyona & Jerry Heil – Teresa & Maria',
    );
    expect(meta?.description).toContain('3rd in the final with 453 points');
    expect(meta?.path).toBe('/history/esc/2024/ua');
  });

  it('says what happened to the odd ones', () => {
    expect(historyMeta(dataFor('/history/esc/2024/nl'))?.description).toContain(
      'Disqualified before the final',
    );
    expect(historyMeta(dataFor('/history/esc/1969'))?.description).toContain(
      'tied for first',
    );
    expect(historyMeta(dataFor('/history/esc/2020'))?.description).toContain(
      'cancelled',
    );
    expect(historyMeta(dataFor('/history/country/ie'))?.title).toBe(
      'Ireland at Eurovision: every entry, results and votes',
    );
  });

  it('titles v2’s pages and gives them canonical paths', () => {
    const ireland = historyMeta(dataFor('/history/country/ie'));

    expect(ireland?.description).toContain(
      'Ireland has taken part in Eurovision 58 times since 1965',
    );
    expect(ireland?.description).toContain('1970, 1980');
    expect(historyMeta(dataFor('/history/jesc/country/ie'))).toMatchObject({
      path: '/history/jesc/country/ie',
      title: 'Ireland at Junior Eurovision: every entry and result',
    });
    // A Junior-only country's page has no /jesc.
    expect(historyMeta(dataFor('/history/jesc/country/kz'))?.path).toBe(
      '/history/country/kz',
    );
    const pair = historyMeta(dataFor('/history/country/gr/cy'));

    expect(pair?.path).toBe('/history/country/cy/gr');
    expect(pair?.title).toBe(
      'Cyprus and Greece at Eurovision: every vote between them',
    );
    expect(pair?.description).toContain('Greece gave Cyprus');
    expect(historyMeta(dataFor('/history/records'))?.title).toBe(
      'Eurovision records: wins, nul points and highest scores',
    );
    expect(historyMeta(dataFor('/history/countries'))?.path).toBe(
      '/history/countries',
    );
    expect(historyMeta(dataFor('/history/country/ie/zz'))).toBeNull();
    expect(
      historyJsonLd(dataFor('/history/country/ie'), 'https://x.y'),
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Country',
      name: 'Ireland',
      url: 'https://x.y/history/country/ie',
    });
  });

  it('turns down pages that don’t exist', () => {
    expect(historyMeta(dataFor('/history/esc/1950'))).toBeNull();
    expect(historyMeta(dataFor('/history/esc/2024/zz'))).toBeNull();
    expect(historyMeta(dataFor('/history/country/zz'))).toBeNull();
  });

  it('describes an edition as an Event and an entry as a MusicRecording', () => {
    const event = historyJsonLd(dataFor('/history/esc/2020'), 'https://x.y');

    expect(event).toMatchObject({
      '@type': 'Event',
      name: 'Eurovision Song Contest 2020',
      eventStatus: 'https://schema.org/EventCancelled',
    });
    const entry = historyJsonLd(dataFor('/history/esc/2024/ch'), 'https://x.y');
    const graph = (entry?.['@graph'] ?? []) as Record<string, unknown>[];

    expect(graph[1]).toMatchObject({
      '@type': 'MusicRecording',
      name: 'The Code',
      byArtist: { name: 'Nemo' },
    });
  });

  it('lists every page for the sitemap', () => {
    const paths = historyPaths(index, votes);
    const codes = (series: string) =>
      new Set(
        index.entries.filter((e) => e.series === series).map((e) => e.code),
      );
    const both = [...codes('jesc')].filter((code) => codes('esc').has(code));
    const pairs = paths.filter((p) =>
      /^\/history\/country\/[^/]+\/[^/]+$/.test(p),
    );

    expect(paths).toContain('/history/esc/2024/ua');
    expect(paths).toContain('/history/jesc');
    expect(paths).toContain('/history/country/ie');
    expect(paths).toContain('/history/jesc/country/ie');
    expect(paths).toContain('/history/records');
    expect(paths).toContain('/history/countries');
    expect(paths).toContain('/history/country/cy/gr');
    expect(paths).not.toContain('/history/country/gr/cy');
    expect(new Set(paths).size).toBe(paths.length);
    expect(PAIR_SITEMAP_MIN_MEETINGS).toBe(12);
    expect(pairs.length).toBeGreaterThan(900);
    expect(pairs.length).toBeLessThan(1100);
    expect(paths.length).toBe(
      5 +
        index.editions.length +
        index.entries.length +
        new Set(index.entries.map((e) => e.code)).size +
        both.length +
        pairs.length,
    );
    expect(historyPaths(index).some((p) => pairs.includes(p))).toBe(false);
  });

  it('keeps the fan’s own pages out of search engines', () => {
    // Private pages: never listed, and nothing to say about them.
    expect(historyPaths(index, votes).some((p) => p.includes('yours'))).toBe(
      false,
    );
    expect(
      historyMeta({ route: { kind: 'yours', page: 'front' }, index }),
    ).toBeNull();
    expect(
      historyJsonLd(
        { route: { kind: 'yours', page: 'records' }, index },
        'https://douzepoints.app',
      ),
    ).toBeNull();
  });
});
