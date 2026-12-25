import {
  EditionFile,
  EditionsIndex,
  EditionSummary,
  entryIdOfSegment,
  entrySegmentOf,
} from './editionsData';
import { countryNameIn, countryNameNow } from './names';
import { canonicalPair, HistoryRoute, historyPath } from './route';
import {
  canonicalRoute,
  countryPageSeries,
  historyRouteExists,
} from './routeExists';
import { countryStats } from './stats/country';
import { pairDirection, pairMeetings } from './stats/relationships';
import type { VotesView } from './stats/votesView';
import type { HistoryStory } from './stories';

/**
 * What the website's History pages tell search engines and answer engines
 * (.scratch/history/spec.md §3): titles and descriptions per page, and
 * schema.org JSON-LD. English, like the rest of the site's metadata. Only
 * facts about the shows and the entries; no people but the artists.
 */

const SERIES_NAME = { esc: 'Eurovision', jesc: 'Junior Eurovision' } as const;
const CONTEST_NAME = {
  esc: 'Eurovision Song Contest',
  jesc: 'Junior Eurovision Song Contest',
} as const;

const ordinal = (n: number) => {
  const tens = n % 100;
  const suffix =
    tens >= 11 && tens <= 13
      ? 'th'
      : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ??
        'th';

  return `${n}${suffix}`;
};

export type HistoryPageData = {
  route: HistoryRoute;
  index: EditionsIndex;
  summary?: EditionSummary;
  edition?: EditionFile | null;
  /** votes.json by round: country pages, two countries, records. */
  votes?: VotesView | null;
  /** The page's computed facts in English, countries and years marked (`splitFactText`). */
  facts?: string[];
  /** The page's researched story. */
  story?: HistoryStory;
};

/** Two countries' pages in the sitemap: those that met at least this often (about 1,000 pages). */
export const PAIR_SITEMAP_MIN_MEETINGS = 12;

const listWords = (items: string[]) =>
  items.length > 1
    ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
    : items[0] ?? '';

export type HistoryMeta = { path: string; title: string; description: string };

const FRONT_DESCRIPTION =
  'Every Eurovision Song Contest since 1956 and every Junior Eurovision since 2003: the results, the songs and who gave whom 12 points.';

/** The page's title, description and canonical path; null for a page that doesn't exist. */
export const historyMeta = ({
  route,
  index,
  summary,
  edition,
  votes,
}: HistoryPageData): HistoryMeta | null => {
  const path = historyPath(canonicalRoute(route, index));

  if (!historyRouteExists(index, route)) return null;

  if (route.kind === 'front') {
    return route.series === 'esc'
      ? {
          path,
          title: 'Eurovision history: every contest since 1956',
          description: FRONT_DESCRIPTION,
        }
      : {
          path,
          title: 'Junior Eurovision history: every contest since 2003',
          description:
            'Every Junior Eurovision Song Contest since 2003: the results, the songs and the jury and online votes.',
        };
  }

  if (route.kind === 'country') {
    const series = countryPageSeries(index, route.code, route.series);
    const stats = countryStats(index, route.code, series);
    const name = countryNameNow(route.code);
    const contest = SERIES_NAME[series];
    const wins = stats.wins.length;
    const parts = [
      `${name} has taken part in ${contest} ${stats.appearances} ${
        stats.appearances === 1 ? 'time' : 'times'
      } since ${stats.debut}`,
      wins
        ? `won ${wins === 1 ? 'once' : `${wins} times`} (${listWords(
            stats.wins.map(String),
          )})`
        : 'without a win so far',
      ...(stats.hosted.length
        ? [
            `hosted ${
              stats.hosted.length === 1
                ? 'once'
                : `${stats.hosted.length} times`
            }`,
          ]
        : []),
    ];

    return {
      path,
      title:
        series === 'esc'
          ? `${name} at Eurovision: every entry, results and votes`
          : `${name} at Junior Eurovision: every entry and result`,
      description: `${listWords(parts)}.${
        stats.average
          ? ` Average place in the final: ${stats.average.place} over ${stats.average.finals} finals.`
          : ''
      }${
        series === 'esc'
          ? ' Who it gives most points to and gets most from.'
          : ''
      }`,
    };
  }

  if (route.kind === 'countries') {
    return {
      path,
      title: 'Every country at Eurovision and Junior Eurovision',
      description:
        'Every country that has taken part in the Eurovision Song Contest since 1956 and Junior Eurovision since 2003, with its entries, wins and years.',
    };
  }

  if (route.kind === 'records') {
    return route.series === 'esc'
      ? {
          path,
          title: 'Eurovision records: wins, nul points and highest scores',
          description:
            'Eurovision Song Contest records since 1956: most wins and appearances, the longest waits, every nul points, and the highest and lowest winning scores and margins in each points era.',
        }
      : {
          path,
          title: 'Junior Eurovision records: wins and highest scores',
          description:
            'Junior Eurovision Song Contest records since 2003: most wins and appearances, and the highest and lowest winning scores and margins in each points era.',
        };
  }

  if (route.kind === 'pair') {
    const { a, b } = canonicalPair(route.a, route.b) as {
      a: string;
      b: string;
    };
    const nameA = countryNameNow(a);
    const nameB = countryNameNow(b);
    const meetings = votes ? pairMeetings(votes, a, b) : [];
    const line = (from: string, to: string, dir: 'aToB' | 'bToA') => {
      const d = pairDirection(meetings, dir, 'combined');

      return d.meetings
        ? `${countryNameNow(from)} gave ${countryNameNow(to)} ${
            d.average
          } points a meeting and 12 points ${d.twelves} ${
            d.twelves === 1 ? 'time' : 'times'
          }`
        : '';
    };

    return {
      path,
      title: `${nameA} and ${nameB} at Eurovision: every vote between them`,
      description: meetings.length
        ? `${[line(a, b, 'aToB'), line(b, a, 'bToA')]
            .filter(Boolean)
            .join('; ')} (since 1975). Every one of their ${
            meetings.length
          } meetings in finals and semi-finals.`
        : `Every vote between ${nameA} and ${nameB} at the Eurovision Song Contest.`,
    };
  }

  // Countries, two countries and records: issue 26.
  if (route.kind !== 'edition' || !summary || !edition) return null;
  const series = SERIES_NAME[route.series];
  const final = edition.rounds.find((r) => r.stage === 'GF');
  const entryOf = (id: string) => edition.entries.find((e) => e.id === id);

  if (route.entry) {
    const entry = entryOf(entryIdOfSegment(route.year, route.entry));

    if (!entry) return null;
    const name = countryNameIn(entry.code, route.year);
    const result = final?.results.find((r) => r.id === entry.id);
    const how =
      result?.place !== undefined && result.points !== undefined
        ? `${ordinal(result.place)} in the final with ${result.points} points${
            final && final.channels.length
              ? ` (${final.channels
                  .map((c) => `${c} ${result[c] ?? 0}`)
                  .join(', ')})`
              : ''
          }.`
        : result?.place === 1
        ? 'The winner.'
        : final?.disqualified?.includes(entry.id)
        ? 'Disqualified before the final.'
        : final
        ? 'Out in the semi-final.'
        : 'Chosen for a contest that was cancelled.';

    return {
      path,
      title: `${name} at ${series} ${route.year}: ${entry.artist} – ${entry.song}`,
      description: `${entry.artist} sang “${entry.song}” for ${name} at ${series} ${route.year} in ${summary.city}. ${how} Every stage and the points it got from each country.`,
    };
  }

  const winners = summary.winners
    .map(entryOf)
    .filter((e): e is NonNullable<typeof e> => !!e);
  const winnerText = summary.cancelled
    ? 'The contest was cancelled; these are the songs chosen for it.'
    : winners.length > 1
    ? `${winners
        .map((w) => countryNameIn(w.code, route.year))
        .join(', ')} tied for first.`
    : winners[0]
    ? `${countryNameIn(winners[0].code, route.year)} won with ${
        winners[0].artist
      }, “${winners[0].song}”${
        final?.results.find((r) => r.id === winners[0].id)?.points !== undefined
          ? ` (${
              final?.results.find((r) => r.id === winners[0].id)?.points
            } points)`
          : ''
      }.`
    : '';

  return {
    path,
    title: `${series} ${route.year} in ${summary.city}: results and votes`,
    description: `${winnerText} Every result of ${series} ${route.year}${
      summary.stages.length > 1 ? ', the semi-finals and the final,' : ''
    } and who gave whom 12 points.`.replace(/\s+/g, ' '),
  };
};

/** schema.org JSON-LD for the page (an Event per edition, a MusicRecording per entry). */
export const historyJsonLd = (
  { route, index, summary, edition }: HistoryPageData,
  siteUrl: string,
): Record<string, unknown> | null => {
  if (route.kind === 'country') {
    return {
      '@context': 'https://schema.org',
      '@type': 'Country',
      name: countryNameNow(route.code),
      url: `${siteUrl}${historyPath(canonicalRoute(route, index))}`,
    };
  }
  if (route.kind !== 'edition' || !summary || !edition) return null;
  const url = `${siteUrl}${historyPath({ ...route, entry: undefined })}`;
  const event = {
    '@type': 'Event',
    '@id': `${url}#event`,
    name: `${CONTEST_NAME[route.series]} ${route.year}`,
    url,
    ...(summary.date ? { startDate: summary.date } : {}),
    eventStatus: summary.cancelled
      ? 'https://schema.org/EventCancelled'
      : 'https://schema.org/EventScheduled',
    location: {
      '@type': 'Place',
      ...(summary.arena ? { name: summary.arena } : {}),
      address: {
        '@type': 'PostalAddress',
        addressLocality: summary.city,
        addressCountry: summary.host,
      },
    },
  };

  if (!route.entry) return { '@context': 'https://schema.org', ...event };

  const entry = edition.entries.find(
    (e) => entrySegmentOf(e.id) === route.entry,
  );

  if (!entry) return null;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      event,
      {
        '@type': 'MusicRecording',
        name: entry.song,
        url: `${siteUrl}${historyPath(route)}`,
        byArtist: { '@type': 'MusicGroup', name: entry.artist },
        ...(entry.languages.length ? { inLanguage: entry.languages } : {}),
        subjectOf: { '@id': `${url}#event` },
      },
    ],
  };
};

/** Every History URL, for the sitemap (two countries' pages only with the votes). */
export const historyPaths = (
  index: EditionsIndex,
  votes: VotesView | null = null,
): string[] => [
  historyPath({ kind: 'countries' }),
  historyPath({ kind: 'records', series: 'esc' }),
  historyPath({ kind: 'records', series: 'jesc' }),
  historyPath({ kind: 'front', series: 'esc' }),
  historyPath({ kind: 'front', series: 'jesc' }),
  ...index.editions.map((e) =>
    historyPath({ kind: 'edition', series: e.series, year: e.year }),
  ),
  ...index.entries.map((e) =>
    historyPath({
      kind: 'edition',
      series: e.series,
      year: e.year,
      entry: entrySegmentOf(e.id),
    }),
  ),
  ...[...new Set(index.entries.map((e) => e.code))].map((code) =>
    historyPath({ kind: 'country', code }),
  ),
  // Junior pages of countries that also took part in Eurovision.
  ...[
    ...new Set(
      index.entries.filter((e) => e.series === 'jesc').map((e) => e.code),
    ),
  ]
    .filter((code) =>
      index.entries.some((e) => e.series === 'esc' && e.code === code),
    )
    .map((code) => historyPath({ kind: 'country', code, series: 'jesc' })),
  ...pairPaths(votes),
];

/** Two countries' pages worth a crawler: those that met often enough. */
const pairPaths = (votes: VotesView | null): string[] => {
  if (!votes) return [];

  const counts = new Map<string, number>();

  for (const round of votes) {
    for (const voter of round.voters) {
      for (const code of round.codes) {
        if (voter === code || voter === 'WW') continue;

        const [a, b] = voter < code ? [voter, code] : [code, voter];
        const key = `${a} ${b} ${round.year} ${round.stage}`;

        counts.set(key, 1);
      }
    }
  }

  const meetings = new Map<string, number>();

  for (const key of counts.keys()) {
    const pair = key.split(' ').slice(0, 2).join(' ');

    meetings.set(pair, (meetings.get(pair) ?? 0) + 1);
  }

  return [...meetings]
    .filter(([, n]) => n >= PAIR_SITEMAP_MIN_MEETINGS)
    .map(([pair]) => {
      const [a, b] = pair.split(' ');

      return historyPath({ kind: 'pair', a, b });
    })
    .sort();
};
