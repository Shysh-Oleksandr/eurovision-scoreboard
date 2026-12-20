/**
 * The trivia data's types and its index, with no browser or app imports, so
 * the scripts (`gen:trivia-daily`) and tests can use them too. Loading is in
 * triviaData.ts; the file's format is in docs/trivia.md §2.
 */

export type TriviaStage = 'SF1' | 'SF2' | 'GF';

/** Who gave an entry its best single score in the final. */
export type TriviaTopMarks = {
  /** 12 when it got any 12; otherwise its best score. */
  points: number;
  /** Rounds with one ballot per country (before 2016). */
  from?: string[];
  /** Rounds with the juries and the televote apart (2016 on). */
  jury?: string[];
  televote?: string[];
};

export type TriviaResult = {
  /** The slot it sang in, from 1. */
  running: number;
  /** Unknown for 1956's unplaced songs. Before 2008 places can be shared. */
  place?: number;
  /** Unknown for 1956. */
  points?: number;
  /** Rounds with the jury and the televote apart. */
  jury?: number;
  televote?: number;
};

export type TriviaFinalResult = TriviaResult & {
  /** Missing when it got no points at all (and in 1956). */
  top?: TriviaTopMarks;
};

export type TriviaSemiResult = TriviaResult & {
  stage: 'SF1' | 'SF2';
  /** It reached the final, or was disqualified before it (NL 2024). */
  qualified: boolean;
};

export type TriviaEntry = {
  /** `<year>-<code>`; 1956's second song of a country is `<year>-<code>-2`. */
  id: string;
  year: number;
  code: string;
  artist: string;
  song: string;
  /** 2004 on, for entries that sang in a semi-final. */
  semi?: TriviaSemiResult;
  /** Missing for entries out in a semi-final, and for 2020. */
  final?: TriviaFinalResult;
  /** Disqualified after qualifying (NL 2024). */
  disqualified?: true;
};

export type TriviaRound = {
  stage: TriviaStage;
  date: string;
  /** Its last running slot (slots can skip a number). */
  slots: number;
};

export type TriviaEdition = {
  year: number;
  /** The host country's code. */
  host: string;
  /** The winner the show was hosted for (UA in 2023). */
  onBehalfOf?: string;
  city: string;
  /** Since 2002, missing in 2009. */
  slogan?: string;
  /** The final's date, `YYYY-MM-DD`. Missing for 2020. */
  date?: string;
  /** In show order. Missing for 2020. */
  rounds?: TriviaRound[];
  /** 2020: entries chosen, no show. */
  cancelled?: true;
};

export type TriviaData = {
  series: 'esc';
  /** Every edition, oldest first. */
  years: TriviaEdition[];
  /** Every entry, by year and code. */
  entries: TriviaEntry[];
};

export type TriviaIndex = {
  data: TriviaData;
  entries: readonly TriviaEntry[];
  byId: ReadonlyMap<string, TriviaEntry>;
  /** Each edition's entries, by code. */
  byYear: ReadonlyMap<number, readonly TriviaEntry[]>;
  editions: ReadonlyMap<number, TriviaEdition>;
};

export const indexTriviaData = (data: TriviaData): TriviaIndex => {
  const byYear = new Map<number, TriviaEntry[]>();

  data.entries.forEach((entry) => {
    const list = byYear.get(entry.year);

    if (list) list.push(entry);
    else byYear.set(entry.year, [entry]);
  });

  return {
    data,
    entries: data.entries,
    byId: new Map(data.entries.map((entry) => [entry.id, entry])),
    byYear,
    editions: new Map(data.years.map((edition) => [edition.year, edition])),
  };
};

/** The final's entries, best place first (1956's unplaced songs last). */
export const finalistsOf = (index: TriviaIndex, year: number) =>
  (index.byYear.get(year) ?? [])
    .filter((entry) => entry.final)
    .sort(
      (a, b) =>
        (a.final?.place ?? Infinity) - (b.final?.place ?? Infinity) ||
        (a.final?.running ?? 0) - (b.final?.running ?? 0),
    );

/** The year's winners: one, or four in 1969, or none in 2020. */
export const winnersOf = (index: TriviaIndex, year: number) =>
  (index.byYear.get(year) ?? []).filter((entry) => entry.final?.place === 1);

/** The number of running slots in one of the edition's rounds. */
export const slotsOf = (edition: TriviaEdition, stage: TriviaStage) =>
  edition.rounds?.find((round) => round.stage === stage)?.slots;
