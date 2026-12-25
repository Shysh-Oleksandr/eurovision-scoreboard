import type {
  EditionIndexEntry,
  EditionSeries,
  EditionsIndex,
} from '../editionsData';
import { countryNameIn, countryNameNow } from '../names';

import type { VotesView } from './votesView';

/**
 * A country's numbers in one series (.scratch/history/spec-v2.md §4): places
 * count finals only, semi-finals from 2004, 2020 isn't an appearance.
 */

export type StripKind =
  | 'won'
  | 'top5'
  | 'top10'
  | 'final'
  | 'nq'
  | 'dq'
  | 'cancelled'
  | 'absent';

export type StripCell = {
  year: number;
  kind: StripKind;
  /** The final place, when known. */
  place?: number;
  /** The entry (its best one in 1956, when each country sang twice). */
  entry?: EditionIndexEntry;
};

export type HostedEdition = {
  year: number;
  city: string;
  /** Held for another country (the United Kingdom for Ukraine, 2023). */
  onBehalfOf?: string;
};

export type CountryStats = {
  code: string;
  series: EditionSeries;
  /** Newest first. */
  entries: EditionIndexEntry[];
  /** Years it took part, 2020 not counted. */
  appearances: number;
  debut: number | null;
  /** Years it won, oldest first. */
  wins: number[];
  hosted: HostedEdition[];
  /** Editions held elsewhere on its behalf (2023 for Ukraine). */
  heldForIt: { year: number; city: string; host: string }[];
  best: { place: number; years: number[] } | null;
  worst: { place: number; years: number[] } | null;
  /** The average final place and how many finals it counts. */
  average: { place: number; finals: number } | null;
  /** Semi-finals from 2004 (Eurovision only): in and qualified from. */
  semiFinals: { entered: number; qualified: number } | null;
  /** Names it competed under besides today's, with their years. */
  otherNames: { name: string; from: number; until: number }[];
  /** A cell per year of the series, oldest first. */
  strip: StripCell[];
};

const kindOf = (
  entry: EditionIndexEntry | undefined,
  year: number,
  series: EditionSeries,
): StripKind => {
  if (!entry) return 'absent';
  if (series === 'esc' && year === 2020) return 'cancelled';
  if (entry.disqualified) return 'dq';
  if (entry.nq) return 'nq';

  const { place } = entry;

  if (place === undefined) return 'final';
  if (place === 1) return 'won';
  if (place <= 5) return 'top5';
  if (place <= 10) return 'top10';

  return 'final';
};

/** 1956: each country sang twice; the strip shows the better song. */
const better = (a: EditionIndexEntry, b: EditionIndexEntry) =>
  (a.place ?? Infinity) <= (b.place ?? Infinity) ? a : b;

export const countryStats = (
  index: EditionsIndex,
  code: string,
  series: EditionSeries,
  votes: VotesView | null = null,
): CountryStats => {
  const editions = index.editions.filter((e) => e.series === series);
  const entries = index.entries
    .filter((e) => e.series === series && e.code === code)
    .sort((a, b) => b.year - a.year || a.id.localeCompare(b.id));
  const cancelled = new Set(
    editions.filter((e) => e.cancelled).map((e) => e.year),
  );
  const years = [...new Set(entries.map((e) => e.year))];
  const finals = entries.filter((e) => e.place !== undefined);
  const places = finals.map((e) => e.place as number);
  const extreme = (pick: (a: number, b: number) => number) => {
    if (!places.length) return null;

    const place = places.reduce((a, b) => pick(a, b));

    return {
      place,
      years: [
        ...new Set(finals.filter((e) => e.place === place).map((e) => e.year)),
      ].sort((a, b) => a - b),
    };
  };

  let semiFinals: CountryStats['semiFinals'] = null;

  if (series === 'esc' && votes) {
    const semiYears = votes
      .filter(
        (r) => r.stage !== 'GF' && r.year >= 2004 && r.competing.has(code),
      )
      .map((r) => r.year);
    const through = new Set(
      entries
        .filter((e) => e.place !== undefined || e.disqualified)
        .map((e) => e.year),
    );

    semiFinals = {
      entered: semiYears.length,
      qualified: semiYears.filter((year) => through.has(year)).length,
    };
  }

  const otherNames = new Map<string, { from: number; until: number }>();

  for (const entry of entries) {
    const name = countryNameIn(code, entry.year);

    if (name === countryNameNow(code)) continue;

    const span = otherNames.get(name);

    otherNames.set(name, {
      from: Math.min(span?.from ?? entry.year, entry.year),
      until: Math.max(span?.until ?? entry.year, entry.year),
    });
  }

  const byYear = new Map<number, EditionIndexEntry>();

  for (const entry of entries) {
    const had = byYear.get(entry.year);

    byYear.set(entry.year, had ? better(had, entry) : entry);
  }

  return {
    code,
    series,
    entries,
    appearances: years.filter((year) => !cancelled.has(year)).length,
    debut: years.length ? Math.min(...years) : null,
    wins: [
      ...new Set(finals.filter((e) => e.place === 1).map((e) => e.year)),
    ].sort((a, b) => a - b),
    hosted: editions
      .filter((e) => e.host === code && !e.cancelled)
      .map((e) => ({
        year: e.year,
        city: e.city,
        ...(e.onBehalfOf ? { onBehalfOf: e.onBehalfOf } : {}),
      })),
    heldForIt: editions
      .filter((e) => e.onBehalfOf === code && !e.cancelled)
      .map((e) => ({ year: e.year, city: e.city, host: e.host })),
    best: extreme(Math.min),
    worst: extreme(Math.max),
    average: places.length
      ? {
          place:
            Math.round(
              (places.reduce((sum, p) => sum + p, 0) / places.length) * 10,
            ) / 10,
          finals: places.length,
        }
      : null,
    semiFinals,
    otherNames: [...otherNames].map(([name, span]) => ({ name, ...span })),
    strip: editions.map(({ year }) => {
      const entry = byYear.get(year);

      return {
        year,
        kind: kindOf(entry, year, series),
        ...(entry?.place !== undefined ? { place: entry.place } : {}),
        ...(entry ? { entry } : {}),
      };
    }),
  };
};

/** Every country of a series, with its entries, wins and years (the Countries page). */
export const countriesOf = (index: EditionsIndex, series: EditionSeries) => {
  const byCode = new Map<string, EditionIndexEntry[]>();
  const cancelled = new Set(
    index.editions
      .filter((e) => e.series === series && e.cancelled)
      .map((e) => e.year),
  );

  for (const entry of index.entries) {
    if (entry.series !== series) continue;
    byCode.set(entry.code, [...(byCode.get(entry.code) ?? []), entry]);
  }

  return [...byCode].map(([code, entries]) => {
    const years = [...new Set(entries.map((e) => e.year))].filter(
      (year) => !cancelled.has(year),
    );

    return {
      code,
      appearances: years.length,
      wins: new Set(entries.filter((e) => e.place === 1).map((e) => e.year))
        .size,
      first: Math.min(...years),
      last: Math.max(...years),
    };
  });
};
