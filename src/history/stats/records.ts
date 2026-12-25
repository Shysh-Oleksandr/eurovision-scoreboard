import type {
  EditionIndexEntry,
  EditionSeries,
  EditionStage,
  EditionsIndex,
} from '../editionsData';

import { receivedIn, topWithTies, VotesView } from './votesView';

/**
 * Records (.scratch/history/spec-v2.md §6): counts are all-time; points
 * records per era, because the points system changed. Top 10 with ties kept.
 */

export type RecordEra = { id: string; from: number; until: number };

export const RECORD_ERAS: Record<EditionSeries, RecordEra[]> = {
  esc: [
    { id: '1957-1974', from: 1957, until: 1974 },
    { id: '1975-2015', from: 1975, until: 2015 },
    { id: '2016', from: 2016, until: 9999 },
  ],
  jesc: [
    { id: '2003-2016', from: 2003, until: 2016 },
    { id: '2017', from: 2017, until: 9999 },
  ],
};

/** A country record: its code, the number, and what it's made of. */
export type CountryRecord = {
  code: string;
  value: number;
  /** Most wins: the years. Longest wait: the two wins. */
  years: number[];
  /** Most appearances: the debut. */
  since?: number;
};

/** A record held by one entry in one show. */
export type EntryRecord = {
  entry: EditionIndexEntry;
  value: number;
  stage: EditionStage;
};

export type MarginRecord = EntryRecord & {
  /** The runner-up (the next entry by points). */
  runnerUp?: EditionIndexEntry;
  /** Several entries shared 1st place (1969). */
  shared: boolean;
};

export type ChannelZero = EntryRecord & {
  channel: 'jury' | 'televote';
  /** What it still got in all. */
  points: number;
};

export type EraRecords = {
  era: RecordEra;
  highestWinning: EntryRecord[];
  lowestWinning: EntryRecord[];
  biggestMargin: MarginRecord[];
  smallestMargin: MarginRecord[];
  highestNotWinning: EntryRecord[];
  /** Most 12s in one show (Eurovision from 1975; null otherwise). */
  mostTwelves: EntryRecord[] | null;
};

export type SeriesRecords = {
  mostWins: CountryRecord[];
  mostAppearances: CountryRecord[];
  mostAppearancesWithoutWin: CountryRecord[];
  longestWait: CountryRecord[];
  nulPoints: {
    /** Every 0 in a final, newest first. */
    finals: EntryRecord[];
    /** Every 0 in a semi-final from 2004, newest first. */
    semiFinals: EntryRecord[];
    /** A 0 from the jury or the televote in a final from 2016, newest first. */
    channels: ChannelZero[];
  };
  eras: EraRecords[];
};

const desc =
  <T>(valueOf: (item: T) => number) =>
  (a: T, b: T) =>
    valueOf(b) - valueOf(a);
const asc =
  <T>(valueOf: (item: T) => number) =>
  (a: T, b: T) =>
    valueOf(a) - valueOf(b);
const value = (r: { value: number }) => r.value;
/** Ties in the order: newest first. */
const newest = (
  a: { entry: EditionIndexEntry },
  b: { entry: EditionIndexEntry },
) => b.entry.year - a.entry.year;

export const seriesRecords = (
  index: EditionsIndex,
  series: EditionSeries,
  votes: VotesView | null,
): SeriesRecords => {
  const editions = index.editions.filter((e) => e.series === series);
  const cancelled = new Set(
    editions.filter((e) => e.cancelled).map((e) => e.year),
  );
  const entries = index.entries.filter(
    (e) => e.series === series && !cancelled.has(e.year),
  );
  const entryOf = new Map(entries.map((e) => [`${e.year}-${e.code}`, e]));

  // Countries.
  const byCode = new Map<string, EditionIndexEntry[]>();

  for (const entry of entries) {
    byCode.set(entry.code, [...(byCode.get(entry.code) ?? []), entry]);
  }

  const countries = [...byCode].map(([code, list]) => {
    const years = [...new Set(list.map((e) => e.year))].sort((a, b) => a - b);
    const wins = [
      ...new Set(list.filter((e) => e.place === 1).map((e) => e.year)),
    ].sort((a, b) => a - b);
    let wait: [number, number] | null = null;

    for (let i = 1; i < wins.length; i += 1) {
      if (!wait || wins[i] - wins[i - 1] > wait[1] - wait[0])
        wait = [wins[i - 1], wins[i]];
    }

    return { code, years, wins, wait };
  });
  const byName = (a: CountryRecord, b: CountryRecord) =>
    a.code.localeCompare(b.code);
  const sorted = (list: CountryRecord[]) =>
    topWithTies(
      list
        .filter((r) => r.value > 0)
        .sort((a, b) => b.value - a.value || byName(a, b)),
      value,
    );

  // Finals: every entry with a place, by year.
  const finalsByYear = new Map<number, EditionIndexEntry[]>();

  for (const entry of entries) {
    if (entry.place === undefined || entry.points === undefined) continue;
    finalsByYear.set(entry.year, [
      ...(finalsByYear.get(entry.year) ?? []),
      entry,
    ]);
  }

  const finalRound = (year: number) =>
    votes?.find((r) => r.year === year && r.stage === 'GF');

  const eras = RECORD_ERAS[series].map((era): EraRecords => {
    const years = [...finalsByYear.keys()].filter(
      (year) => year >= era.from && year <= era.until,
    );
    const winning: EntryRecord[] = [];
    const notWinning: EntryRecord[] = [];
    const margins: MarginRecord[] = [];
    const twelves: EntryRecord[] = [];

    for (const year of years) {
      const list = [...(finalsByYear.get(year) ?? [])].sort(
        (a, b) =>
          (b.points ?? 0) - (a.points ?? 0) || (a.place ?? 0) - (b.place ?? 0),
      );
      const winners = list.filter((e) => e.place === 1);
      const runnerUp = list.find((e) => e.place !== 1);

      for (const entry of list) {
        (entry.place === 1 ? winning : notWinning).push({
          entry,
          value: entry.points ?? 0,
          stage: 'GF',
        });
      }
      for (const winner of winners) {
        margins.push({
          entry: winner,
          stage: 'GF',
          value:
            winners.length > 1
              ? 0
              : (winner.points ?? 0) - (runnerUp?.points ?? 0),
          ...(winners.length > 1 ? {} : runnerUp ? { runnerUp } : {}),
          shared: winners.length > 1,
        });
      }

      const round =
        series === 'esc' && year >= 1975 ? finalRound(year) : undefined;

      if (round) {
        for (const code of round.codes) {
          const entry = entryOf.get(`${year}-${code}`);
          const got = receivedIn(round, code).twelves;

          if (entry && got) twelves.push({ entry, value: got, stage: 'GF' });
        }
      }
    }

    const top = <T extends EntryRecord>(
      list: T[],
      order: (a: T, b: T) => number,
    ) =>
      topWithTies(
        [...list].sort((a, b) => order(a, b) || newest(a, b)),
        value,
      );

    return {
      era,
      highestWinning: top(winning, desc(value)),
      lowestWinning: top(winning, asc(value)),
      biggestMargin: top(margins, desc(value)),
      smallestMargin: top(margins, asc(value)),
      highestNotWinning: top(notWinning, desc(value)),
      mostTwelves:
        series === 'esc' && era.from >= 1975 ? top(twelves, desc(value)) : null,
    };
  });

  // Nul points.
  const finals: EntryRecord[] = entries
    .filter((e) => e.place !== undefined && e.points === 0)
    .map((entry) => ({ entry, value: 0, stage: 'GF' as const }));
  const semiFinals: EntryRecord[] = [];
  const channels: ChannelZero[] = [];

  for (const round of votes ?? []) {
    if (series !== 'esc') break;

    for (const code of round.codes) {
      const entry = entryOf.get(`${round.year}-${code}`);

      if (!entry) continue;

      const got = receivedIn(round, code);

      if (round.stage !== 'GF') {
        if (round.year >= 2004 && got.total === 0)
          semiFinals.push({ entry, value: 0, stage: round.stage });
      } else if (round.year >= 2016 && got.total > 0) {
        for (const channel of ['jury', 'televote'] as const) {
          if (got[channel] === 0)
            channels.push({
              entry,
              value: 0,
              stage: 'GF',
              channel,
              points: got.total,
            });
        }
      }
    }
  }

  return {
    mostWins: sorted(
      countries.map((c) => ({
        code: c.code,
        value: c.wins.length,
        years: c.wins,
      })),
    ),
    mostAppearances: sorted(
      countries.map((c) => ({
        code: c.code,
        value: c.years.length,
        years: [],
        since: c.years[0],
      })),
    ),
    mostAppearancesWithoutWin: sorted(
      countries
        .filter((c) => !c.wins.length)
        .map((c) => ({
          code: c.code,
          value: c.years.length,
          years: [],
          since: c.years[0],
        })),
    ),
    longestWait: sorted(
      countries
        .filter((c) => c.wait)
        .map((c) => ({
          code: c.code,
          value:
            (c.wait as [number, number])[1] - (c.wait as [number, number])[0],
          years: c.wait as [number, number],
        })),
    ),
    nulPoints: {
      finals: finals.sort(newest),
      semiFinals: semiFinals.sort(newest),
      channels: channels.sort(newest),
    },
    eras,
  };
};
