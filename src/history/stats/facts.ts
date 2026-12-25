import {
  EditionFile,
  EditionIndexEntry,
  EditionSeries,
  EditionsIndex,
  entryCodeOf,
} from '../editionsData';

import { RECORD_ERAS, seriesRecords } from './records';

/**
 * What was remarkable about an edition, an entry or a country, worked out
 * from the editions data (.scratch/history/spec-v3.md §2, docs/history.md
 * §12). `yarn gen:history-facts` writes the result to
 * `public/data/editions/facts.json`: kinds, codes and numbers, never
 * sentences or names.
 *
 * Edition facts have a `year` and say what was true that night; those about
 * one entry also have its id and show on it. Country facts have neither and
 * are as of the latest contest.
 *
 * The script runs this file under ts-node, which doesn't know `@/`: import
 * nothing that leads there (`country.ts` does, through `names.ts`).
 */

/** An edition's fact. */
type OfEdition<K extends string, P = unknown> = {
  kind: K;
  series: EditionSeries;
  year: number;
} & P;

/** An edition's fact about one entry: it shows on both. */
type OfEntry<K extends string, P = unknown> = OfEdition<
  K,
  { code: string; entry: string } & P
>;

type OfCountry<K extends string, P = unknown> = {
  kind: K;
  series: EditionSeries;
  code: string;
} & P;

export type EditionFact =
  /** Several winners (1969), in the results' order. */
  | OfEdition<'sharedWin', { codes: string[]; points: number }>
  /** Won without topping either vote. `public`: the televote, Junior's online vote. */
  | OfEntry<'toppedNeither', { jury: string[]; public: string[] }>
  /** Won `run` contests in a row. */
  | OfEntry<'winRun', { run: number }>
  /** Won level on points with `over`. */
  | OfEntry<'tieBreak', { over: string; points: number }>
  /** The country's first win, at its `tries`th contest. */
  | OfEntry<'firstWin', { tries: number }>
  | OfEntry<'winAfter', { last: number; years: number }>
  | OfEntry<'onePoint', { over: string }>
  /** The highest winning score until then; `still`: to this day in its points era (`RECORD_ERAS`). */
  | OfEntry<'highestWin', { points: number; still?: true }>
  | OfEntry<'biggestMargin', { margin: number; over: string; still?: true }>
  /** The first winner with lyrics in `language`. */
  | OfEntry<'firstWinnerLang', { language: string }>
  /** The two votes had different favourites; the winner was one of them. */
  | OfEdition<'split', { jury: string[]; public: string[] }>
  | OfEdition<'nulPoints', { codes: string[] }>
  | OfEntry<'homeWin'>
  /** Back after `missed` contests; it last took part in `last`. */
  | OfEntry<'return', { last: number; missed: number }>
  | OfEntry<'toppedBoth'>
  /** The country's best place in a final until then; `still`: never matched. */
  | OfEntry<'bestYet', { place: number; still?: true }>
  /** `final`: say "in the final for the first time" (PRE_QUALIFYING_DEBUTS). */
  | OfEdition<'debuts', { codes: string[]; final?: true }>
  | OfEdition<'mostCountries', { count: number }>
  /** The first song with lyrics in `language`. */
  | OfEntry<'firstLang', { language: string }>;

export type CountryFact =
  /** Its longest run of wins; `only`: no other country has one as long. */
  | OfCountry<
      'longestWinRun',
      { run: number; from: number; to: number; only?: true }
    >
  /** The most wins of all, shared `with` others. */
  | OfCountry<'mostWins', { count: number; with?: string[] }>
  /**
   * Second in `years` and never a winner. `with`: the others with as many,
   * when no such country has more than these; `most`: it alone has the most.
   */
  | OfCountry<'secondNoWin', { years: number[]; most?: true; with?: string[] }>
  | OfCountry<'neverFinal', { count: number }>
  | OfCountry<'longWait', { from: number; to: number; years: number }>
  | OfCountry<'winlessSince', { last: number }>
  /** 0 points in the finals of `years`. */
  | OfCountry<'zeros', { years: number[] }>
  /** `now`: the run reaches the latest contest. */
  | OfCountry<
      'finalsInRow',
      { count: number; from: number; to: number; now?: true }
    >;

export type HistoryFact = EditionFact | CountryFact;
export type HistoryFactKind = HistoryFact['kind'];

/** Every kind, most surprising first: the order facts show in. */
export const FACT_ORDER: readonly HistoryFactKind[] = [
  'sharedWin',
  'toppedNeither',
  'winRun',
  'longestWinRun',
  'tieBreak',
  'mostWins',
  'secondNoWin',
  'firstWin',
  'neverFinal',
  'winAfter',
  'onePoint',
  'longWait',
  'highestWin',
  'biggestMargin',
  'firstWinnerLang',
  'winlessSince',
  'split',
  'nulPoints',
  'homeWin',
  'return',
  'zeros',
  'toppedBoth',
  'bestYet',
  'debuts',
  'mostCountries',
  'finalsInRow',
  'firstLang',
];

const WIN_GAP_YEARS = 10;
const LONG_WAIT_YEARS = 20;
const MISSED_CONTESTS = 5;
const FINALS_IN_ROW = 10;
const MIN_EARLIER_FINALS = 5;
/**
 * Languages no "first" is claimed for, because it would only follow the
 * dataset's labels: it calls Yugoslavia's songs Serbian, Croatian, Bosnian or
 * Serbo-Croatian from one to the next, and Montenegrin sits beside them; the
 * last three are dialects it names once, or that the import files under
 * another name (Viennese as Bavarian, Vorarlbergish as Alemannic).
 */
const NO_LANGUAGE_FIRSTS = new Set([
  'bs',
  'cnr',
  'hr',
  'sh',
  'sr',
  'aln',
  'bar',
  'gsw',
]);

/**
 * Medleys whose languages the data doesn't name could hold any: Norway's
 * song in 1973 (beside Israel's first in Hebrew) and Junior's from Serbia in
 * 2006, about learning foreign languages. No first song in a language is
 * claimed in that contest, nor in any later Junior one.
 */
const firstSongsKnown = (series: EditionSeries, year: number) =>
  series === 'esc' ? year !== 1973 : year < 2006;

/** Before this many contests every language was new. */
const LANGUAGES_FROM_CONTEST = 6;

/**
 * Debuts that need "in the final": in 1993 seven countries sang for three
 * places and in 1996 juries picked the finalists from recordings, and the
 * data has neither round. Estonia, Hungary, Romania and Slovakia (new in
 * 1994) and Macedonia (1998) had been turned down there before.
 */
const PRE_QUALIFYING_DEBUTS = new Set([1993, 1994, 1996, 1998]);

/** 1957–1974 changed its points system six times: scores there don't compare. */
const comparableEra = (series: EditionSeries, year: number) =>
  RECORD_ERAS[series].find(
    (era) =>
      year >= era.from &&
      year <= era.until &&
      !(series === 'esc' && era.from < 1975),
  );

/** The channels a "both votes" fact compares, from the first year they were apart. */
const TWO_VOTES = {
  esc: { from: 2016, public: 'televote' },
  jesc: { from: 2017, public: 'online' },
} as const;

/** It sang in the final. 1956 has no places, so a missing one says nothing. */
const inFinal = (entry: EditionIndexEntry) => !entry.nq && !entry.disqualified;

const unique = <T>(items: T[]) => [...new Set(items)];
const byCode = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const seriesFacts = (
  index: EditionsIndex,
  files: Map<string, EditionFile>,
  series: EditionSeries,
): HistoryFact[] => {
  const facts: HistoryFact[] = [];
  const contests = index.editions
    .filter((e) => e.series === series && !e.cancelled)
    .sort((a, b) => a.year - b.year);

  if (!contests.length) return facts;

  const held = new Set(contests.map((e) => e.year));
  const entries = index.entries.filter(
    (e) => e.series === series && held.has(e.year),
  );
  const latest = contests[contests.length - 1].year;
  const codes = unique(entries.map((e) => e.code)).sort(byCode);
  const entriesOf = new Map(
    codes.map((code) => [code, entries.filter((e) => e.code === code)]),
  );
  const ofCountry = (code: string) => entriesOf.get(code) ?? [];
  const yearsOf = (code: string) =>
    unique(ofCountry(code).map((e) => e.year)).sort((a, b) => a - b);
  const winsOf = (code: string) =>
    contests
      .filter((e) => e.winners.some((id) => entryCodeOf(id) === code))
      .map((e) => e.year);
  /** Contests held after `from` and before `to`. */
  const heldBetween = (from: number, to: number) =>
    contests.filter((e) => e.year > from && e.year < to).length;

  /* ------------------------------ editions ------------------------------ */

  const languagesSung = new Set<string>();
  const languagesWon = new Set<string>();
  /** How many finals each points era has had so far. */
  const eraFinals = new Map<string, number>();
  /** Each final's winning score and margin over the best other entry. */
  const finalOf = (year: number) => {
    const scored = entries
      .filter(
        (e) =>
          e.year === year && e.place !== undefined && e.points !== undefined,
      )
      .sort(
        (a, b) =>
          (b.points as number) - (a.points as number) ||
          (a.place as number) - (b.place as number),
      );
    const winners = scored.filter((e) => e.place === 1);
    const runnerUp = scored.find((e) => e.place !== 1);

    if (!winners.length || !runnerUp) return null;

    const points = winners[0].points as number;

    return {
      points,
      runnerUp: runnerUp.code,
      margin: winners.length > 1 ? 0 : points - (runnerUp.points as number),
      shared: winners.length > 1,
    };
  };
  let mostCountries = 0;

  contests.forEach((contest, position) => {
    const { year } = contest;
    const file = files.get(`${series}-${year}`);

    if (!file) throw new Error(`No edition file for ${series} ${year}`);

    const edition = { series, year };
    const list = entries.filter((e) => e.year === year);
    const taking = unique(list.map((e) => e.code)).sort(byCode);
    const languagesOf = (id: string) =>
      file.entries.find((e) => e.id === id)?.languages ?? [];
    const shared = contest.winners.length > 1;
    const final = finalOf(year);

    if (shared && final) {
      facts.push({
        kind: 'sharedWin',
        ...edition,
        codes: contest.winners.map(entryCodeOf),
        points: final.points,
      });
    }

    for (const id of contest.winners) {
      const code = entryCodeOf(id);
      const entry = { ...edition, code, entry: id };
      const earlierWins = winsOf(code).filter((y) => y < year);
      const lastWin = earlierWins[earlierWins.length - 1];

      // The very first contest: everything was a first.
      if (position > 0) {
        if (!earlierWins.length) {
          if (!shared) {
            facts.push({
              kind: 'firstWin',
              ...entry,
              tries: yearsOf(code).filter((y) => y <= year).length,
            });
          }
        } else {
          if (year - lastWin >= WIN_GAP_YEARS) {
            facts.push({
              kind: 'winAfter',
              ...entry,
              last: lastWin,
              years: year - lastWin,
            });
          }

          let run = 1;

          while (
            position - run >= 0 &&
            earlierWins.includes(contests[position - run].year)
          ) {
            run += 1;
          }
          if (run > 1) facts.push({ kind: 'winRun', ...entry, run });
        }
        if (contest.host === code) facts.push({ kind: 'homeWin', ...entry });
        for (const language of languagesOf(id)) {
          if (
            !languagesWon.has(language) &&
            !NO_LANGUAGE_FIRSTS.has(language)
          ) {
            facts.push({ kind: 'firstWinnerLang', ...entry, language });
          }
        }
      }
    }

    // Languages sung for the first time, by one entry only.
    const newLanguages = new Map<string, string[]>();

    for (const { id, languages } of file.entries) {
      for (const language of languages) {
        if (languagesSung.has(language)) continue;
        newLanguages.set(language, [...(newLanguages.get(language) ?? []), id]);
      }
    }
    for (const [language, ids] of newLanguages) {
      const wonIt =
        contest.winners.includes(ids[0]) && !languagesWon.has(language);

      if (
        position + 1 >= LANGUAGES_FROM_CONTEST &&
        firstSongsKnown(series, year) &&
        !NO_LANGUAGE_FIRSTS.has(language) &&
        ids.length === 1 &&
        !wonIt
      ) {
        facts.push({
          kind: 'firstLang',
          ...edition,
          code: entryCodeOf(ids[0]),
          entry: ids[0],
          language,
        });
      }
      languagesSung.add(language);
    }
    contest.winners
      .flatMap(languagesOf)
      .forEach((language) => languagesWon.add(language));

    // Who took part.
    if (position > 0) {
      const debuts = taking.filter((code) => yearsOf(code)[0] === year);

      if (debuts.length) {
        facts.push({
          kind: 'debuts',
          ...edition,
          codes: debuts,
          ...(series === 'esc' && PRE_QUALIFYING_DEBUTS.has(year)
            ? { final: true as const }
            : {}),
        });
      }
      for (const code of taking) {
        const before = yearsOf(code).filter((y) => y < year);
        const last = before[before.length - 1];

        if (last === undefined) continue;

        const missed = heldBetween(last, year);

        if (missed >= MISSED_CONTESTS) {
          facts.push({
            kind: 'return',
            ...edition,
            code,
            entry: list.find((e) => e.code === code)?.id ?? `${year}-${code}`,
            last,
            missed,
          });
        }
      }
      if (taking.length > mostCountries) {
        facts.push({ kind: 'mostCountries', ...edition, count: taking.length });
      }
    }
    mostCountries = Math.max(mostCountries, taking.length);

    // Places and points.
    const zeros = list
      .filter((e) => e.place !== undefined && e.points === 0)
      .map((e) => e.code)
      .sort(byCode);

    if (zeros.length)
      facts.push({ kind: 'nulPoints', ...edition, codes: zeros });

    for (const { id, code, place } of list) {
      if (place === undefined || place === 1 || place > 5) continue;

      const places = ofCountry(code).filter((e) => e.place !== undefined);
      const earlier = places.filter((e) => e.year < year);

      if (
        earlier.length >= MIN_EARLIER_FINALS &&
        earlier.every((e) => (e.place as number) > place)
      ) {
        facts.push({
          kind: 'bestYet',
          ...edition,
          code,
          entry: id,
          place,
          ...(places.every((e) => e.year <= year || (e.place as number) > place)
            ? { still: true as const }
            : {}),
        });
      }
    }

    const [winner] = contest.winners;

    if (final && !shared) {
      const entry = { ...edition, code: entryCodeOf(winner), entry: winner };
      const { margin, points, runnerUp: over } = final;
      const era = comparableEra(series, year);

      if (margin === 0)
        facts.push({ kind: 'tieBreak', ...entry, over, points });
      if (margin === 1) facts.push({ kind: 'onePoint', ...entry, over });

      if (era) {
        const earlier = eraFinals.get(era.id) ?? 0;
        // Not only its era's: "the biggest until then" has to hold for them all.
        const before = contests
          .filter((e) => e.year < year)
          .map((e) => finalOf(e.year));
        const later = contests
          .filter((e) => e.year > year && e.year <= era.until)
          .map((e) => finalOf(e.year));

        if (earlier >= MIN_EARLIER_FINALS) {
          if (before.every((f) => !f || f.points < points)) {
            facts.push({
              kind: 'highestWin',
              ...entry,
              points,
              ...(later.every((f) => !f || f.points < points)
                ? { still: true as const }
                : {}),
            });
          }
          if (before.every((f) => !f || f.margin < margin)) {
            facts.push({
              kind: 'biggestMargin',
              ...entry,
              margin,
              over,
              ...(later.every((f) => !f || f.margin < margin)
                ? { still: true as const }
                : {}),
            });
          }
        }
        eraFinals.set(era.id, earlier + 1);
      }
    }

    // The jury against the public.
    const votes = TWO_VOTES[series];
    const round = file.rounds.find((r) => r.stage === 'GF');

    if (
      round &&
      !shared &&
      year >= votes.from &&
      round.channels.includes('jury') &&
      round.channels.includes(votes.public)
    ) {
      const favourites = (channel: 'jury' | 'televote' | 'online') => {
        const best = Math.max(...round.results.map((r) => r[channel] ?? 0));

        return round.results
          .filter((r) => r[channel] === best)
          .map((r) => entryCodeOf(r.id))
          .sort(byCode);
      };
      const jury = favourites('jury');
      const publicFavourites = favourites(votes.public);
      const code = entryCodeOf(winner);
      const topped = [jury, publicFavourites].filter((f) => f.includes(code));
      const entry = { ...edition, code, entry: winner };

      if (topped.length === 0) {
        facts.push({
          kind: 'toppedNeither',
          ...entry,
          jury,
          public: publicFavourites,
        });
      } else if (topped.length === 1) {
        facts.push({
          kind: 'split',
          ...edition,
          jury,
          public: publicFavourites,
        });
      } else {
        facts.push({ kind: 'toppedBoth', ...entry });
      }
    }
  });

  /* ------------------------------ countries ------------------------------ */

  /** The longest run of contests a country was in `years` for (the first, when tied). */
  const longestRun = (years: number[]) => {
    const has = new Set(years);
    let best = { count: 0, from: 0, to: 0 };
    let count = 0;
    let from = 0;

    for (const { year } of contests) {
      if (has.has(year)) {
        if (!count) from = year;
        count += 1;
        if (count > best.count) best = { count, from, to: year };
      } else {
        count = 0;
      }
    }

    return best;
  };
  const winRuns = new Map(
    codes.map((code) => [code, longestRun(winsOf(code))]),
  );
  const secondsOf = new Map(
    codes
      .filter((code) => !winsOf(code).length)
      .map((code) => [
        code,
        ofCountry(code)
          .filter((e) => e.place === 2)
          .map((e) => e.year)
          .sort((a, b) => a - b),
      ]),
  );
  const mostSeconds = Math.max(
    0,
    ...[...secondsOf.values()].map((years) => years.length),
  );
  const { mostWins } = seriesRecords(index, series, null);
  const record = mostWins[0]?.value ?? 0;
  const holders = mostWins.filter((r) => r.value === record).map((r) => r.code);
  const lastTwo = contests.slice(-2).map((e) => e.year);

  for (const code of codes) {
    const country = { series, code };
    const list = ofCountry(code);
    const years = yearsOf(code);
    const wins = winsOf(code);
    const run = winRuns.get(code) as ReturnType<typeof longestRun>;
    const seconds = secondsOf.get(code) ?? [];
    const finals = longestRun(list.filter(inFinal).map((e) => e.year));

    if (run.count >= 2) {
      facts.push({
        kind: 'longestWinRun',
        ...country,
        run: run.count,
        from: run.from,
        to: run.to,
        ...([...winRuns].every(([c, r]) => c === code || r.count < run.count)
          ? { only: true as const }
          : {}),
      });
    }
    if (record >= 2 && holders.includes(code)) {
      const others = holders.filter((c) => c !== code).sort(byCode);

      facts.push({
        kind: 'mostWins',
        ...country,
        count: record,
        ...(others.length ? { with: others } : {}),
      });
    }
    if (seconds.length) {
      // Once each is no record worth naming the others for.
      const top = seconds.length === mostSeconds && mostSeconds > 1;
      const others = [...secondsOf]
        .filter(([c, y]) => c !== code && y.length === mostSeconds)
        .map(([c]) => c)
        .sort(byCode);

      facts.push({
        kind: 'secondNoWin',
        ...country,
        years: seconds,
        ...(top ? (others.length ? { with: others } : { most: true }) : {}),
      });
    }
    if (years.length >= 3 && !list.some(inFinal)) {
      facts.push({ kind: 'neverFinal', ...country, count: years.length });
    }

    let wait = { from: 0, to: 0, years: 0 };

    for (let i = 1; i < wins.length; i += 1) {
      const gap = wins[i] - wins[i - 1];

      if (gap > wait.years)
        wait = { from: wins[i - 1], to: wins[i], years: gap };
    }
    if (wait.years >= LONG_WAIT_YEARS) {
      facts.push({ kind: 'longWait', ...country, ...wait });
    }

    const last = wins[wins.length - 1];

    if (
      last !== undefined &&
      latest - last >= LONG_WAIT_YEARS &&
      years.some((year) => lastTwo.includes(year))
    ) {
      facts.push({ kind: 'winlessSince', ...country, last });
    }

    const zeros = list
      .filter((e) => e.place !== undefined && e.points === 0)
      .map((e) => e.year)
      .sort((a, b) => a - b);

    if (zeros.length >= 2) {
      facts.push({ kind: 'zeros', ...country, years: zeros });
    }
    if (finals.count >= FINALS_IN_ROW) {
      facts.push({
        kind: 'finalsInRow',
        ...country,
        ...finals,
        ...(finals.to === latest ? { now: true as const } : {}),
      });
    }
  }

  return facts;
};

/** Between two facts of one kind: the longer gap or the better place first. */
const amountOf = (fact: HistoryFact) => {
  if (fact.kind === 'winAfter') return fact.years;
  if (fact.kind === 'return') return fact.missed;
  if (fact.kind === 'bestYet') return -fact.place;

  return 0;
};
const yearOf = (fact: HistoryFact) =>
  'year' in fact ? fact.year : Number.MAX_SAFE_INTEGER;
const codeOf = (fact: HistoryFact) => ('code' in fact ? fact.code : '');

/** The file's order: a series' editions by year, then its countries by code; each one's facts as they show. */
const inFileOrder = (a: HistoryFact, b: HistoryFact) =>
  byCode(a.series, b.series) ||
  yearOf(a) - yearOf(b) ||
  ('year' in a ? 0 : byCode(codeOf(a), codeOf(b))) ||
  FACT_ORDER.indexOf(a.kind) - FACT_ORDER.indexOf(b.kind) ||
  amountOf(b) - amountOf(a) ||
  byCode(codeOf(a), codeOf(b));

/** Every fact, in the file's order. `editions`: every held edition's own file. */
export const historyFacts = (
  index: EditionsIndex,
  editions: EditionFile[],
): HistoryFact[] => {
  const files = new Map(editions.map((e) => [`${e.series}-${e.year}`, e]));

  return (['esc', 'jesc'] as const)
    .flatMap((series) => seriesFacts(index, files, series))
    .sort(inFileOrder);
};

/** facts.json's text: one fact per line, so a rerun's diff shows what changed. */
export const factsFileText = (facts: HistoryFact[]) =>
  `[\n${facts.map((fact) => `  ${JSON.stringify(fact)}`).join(',\n')}\n]\n`;

/* ------------------------------- selecting ------------------------------- */

const isEditionFact = (fact: HistoryFact): fact is EditionFact =>
  'year' in fact;

/** An edition's facts, most surprising first. */
export const factsOfEdition = (
  facts: readonly HistoryFact[],
  series: EditionSeries,
  year: number,
): EditionFact[] =>
  facts
    .filter(isEditionFact)
    .filter((fact) => fact.series === series && fact.year === year);

/** The facts about one entry, most surprising first. */
export const factsOfEntry = (
  facts: readonly HistoryFact[],
  series: EditionSeries,
  entryId: string,
): EditionFact[] =>
  facts
    .filter(isEditionFact)
    .filter(
      (fact) =>
        fact.series === series && 'entry' in fact && fact.entry === entryId,
    );

/** A country's facts, most surprising first. */
export const factsOfCountry = (
  facts: readonly HistoryFact[],
  series: EditionSeries,
  code: string,
): CountryFact[] =>
  facts.filter(
    (fact): fact is CountryFact =>
      !isEditionFact(fact) && fact.series === series && fact.code === code,
  );
