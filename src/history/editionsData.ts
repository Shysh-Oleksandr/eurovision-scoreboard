/**
 * History's data: every Eurovision (1956 on) and Junior Eurovision (2003 on)
 * edition, from the EurovisionAPI dataset (`yarn import:editions`;
 * docs/history.md, .scratch/history/spec.md §10).
 *
 * - `public/data/editions/index.json`: every edition and every entry's
 *   searchable fields (the front page and search);
 * - `public/data/editions/<series>-<year>.json`: one edition in full;
 * - `public/data/editions/votes.json`: every Eurovision round's entries and
 *   ballots, for what spans years (country pages, two countries' votes,
 *   records; .scratch/history/spec-v2.md §9);
 * - `public/data/editions/facts.json`: what was remarkable about each
 *   edition, entry and country (`yarn gen:history-facts`, `stats/facts.ts`).
 *
 * The apps bundle the files (they're in `public/`); the website fetches them
 * as they're needed.
 */
import type { HistoryFact } from './stats/facts';
import { HISTORY_STORIES_URL, HistoryStory } from './stories';

/** Bump after `yarn import:editions` or `yarn gen:history-facts` changes a file. */
export const EDITIONS_DATA_VERSION = '2026-12-25';

export type EditionSeries = 'esc' | 'jesc';

/** The app's stage ids. Editions with one semi-final (2004–2007) call it SF1. */
export type EditionStage = 'SF1' | 'SF2' | 'GF';

/**
 * How a round's points were split. Eurovision: jury and televote (2016 on).
 * Junior: jury and online (2017 on), kids and national juries (2015), kids,
 * adult and expert juries (2016).
 */
export type EditionChannel =
  | 'jury'
  | 'televote'
  | 'online'
  | 'kids'
  | 'adults'
  | 'experts'
  | 'national';

/** A round's ballots: by channel, or "total" when the channels weren't apart. */
export type BallotChannel = 'total' | EditionChannel;

/** One country's ballot: entry code → points, highest first. */
export type EditionBallot = Record<string, number>;

/** What every edition has, in the index and its own file. */
export type EditionFacts = {
  series: EditionSeries;
  year: number;
  /** Host country code (the app's codes: WW is the Rest of the World). */
  host: string;
  /** The country it was hosted for (the United Kingdom for Ukraine, 2023). */
  onBehalfOf?: string;
  city: string;
  arena?: string;
  slogan?: string;
  /** The final's date, `YYYY-MM-DD`. Missing when cancelled. */
  date?: string;
  /** 2020: chosen songs, no show. */
  cancelled?: true;
};

/** A show: its date and its 1st place (On this day). */
export type EditionShow = {
  stage: EditionStage;
  /** `YYYY-MM-DD`. */
  date: string;
  /** The 1st place entry ids (four in the 1969 final). */
  first: string[];
};

export type EditionSummary = EditionFacts & {
  /** In show order. Empty when cancelled. */
  stages: EditionStage[];
  /** The same stages with their dates and 1st places. */
  shows: EditionShow[];
  /** The final's 1st place entry ids (four in 1969). */
  winners: string[];
  /** Some round has ballots (who gave which points). Junior never has. */
  ballots?: true;
  /** The final's channels, when its points were split. */
  channels?: EditionChannel[];
};

export type EditionIndexEntry = {
  series: EditionSeries;
  year: number;
  id: string;
  code: string;
  artist: string;
  song: string;
  /** Its place in the final. */
  place?: number;
  /** Its points in the final (none in 1956). */
  points?: number;
  /** Out in a semi-final. */
  nq?: true;
  /** Qualified, then disqualified before the final (the Netherlands, 2024). */
  disqualified?: true;
};

export type EditionsIndex = {
  editions: EditionSummary[];
  entries: EditionIndexEntry[];
};

export type EditionEntry = {
  /** `<year>-<code>`; in 1956 each country's second song is `<year>-<code>-2`. */
  id: string;
  code: string;
  artist: string;
  song: string;
  /** ISO 639 codes, in the order the lyrics name them. */
  languages: string[];
  /**
   * The dataset calls it multilingual: "and other languages", or "several
   * languages" when no language is named (six entries, Romania 2007's).
   */
  otherLanguages?: true;
  /** Sung (partly) in an imaginary language. */
  imaginaryLanguage?: true;
  /** The first YouTube video's id: the performance (spot-checked). */
  video?: string;
};

export type EditionResult = {
  id: string;
  /** The slot it sang in, from 1. Can skip a number (a disqualified entry). */
  running: number;
  /** Missing where only the winner is known (1956). Ties share a place. */
  place?: number;
  points?: number;
} & Partial<Record<EditionChannel, number>>;

export type EditionRound = {
  stage: EditionStage;
  date: string;
  /** The channels its points were split into, jury first; empty when not split. */
  channels: EditionChannel[];
  /** Final only: entries that qualified and were disqualified before it. */
  disqualified?: string[];
  /** In running order. */
  results: EditionResult[];
  /** Voter code → ballot, per channel. Empty when unknown (Junior, 1956). */
  ballots: Partial<Record<BallotChannel, Record<string, EditionBallot>>>;
};

export type EditionFile = EditionFacts & {
  entries: EditionEntry[];
  /** In show order: SF1, SF2, GF. */
  rounds: EditionRound[];
};

/** A Eurovision round with ballots: year, stage, its entries' codes in running order. */
export type VotesRound = [year: number, stage: EditionStage, codes: string[]];

/** One ballot: year, stage, channel, the voter's code, the ballot. */
export type VotesBallot = [
  year: number,
  stage: EditionStage,
  channel: BallotChannel,
  voter: string,
  ballot: EditionBallot,
];

/** votes.json: every Eurovision round with ballots (finals 1957 on, semi-finals 2004 on). */
export type EditionsVotes = {
  rounds: VotesRound[];
  ballots: VotesBallot[];
};

export const EDITIONS_INDEX_URL = `/data/editions/index.json?v=${EDITIONS_DATA_VERSION}`;

export const EDITIONS_VOTES_URL = `/data/editions/votes.json?v=${EDITIONS_DATA_VERSION}`;

export const HISTORY_FACTS_URL = `/data/editions/facts.json?v=${EDITIONS_DATA_VERSION}`;

export const buildEditionUrl = (series: EditionSeries, year: number) =>
  `/data/editions/${series}-${year}.json?v=${EDITIONS_DATA_VERSION}`;

const fetchJson = async <T>(url: string): Promise<T> => {
  const response = await fetch(url, { cache: 'force-cache' });

  if (!response.ok) throw new Error(`${url} didn't load (${response.status})`);

  return (await response.json()) as T;
};

let indexRequest: Promise<EditionsIndex> | null = null;

/** Every edition and entry, fetched once per session. */
export const loadEditionsIndex = (): Promise<EditionsIndex> => {
  if (!indexRequest) {
    indexRequest = fetchJson<EditionsIndex>(EDITIONS_INDEX_URL);
    // A failure isn't kept: the next try fetches again.
    indexRequest.catch(() => {
      indexRequest = null;
    });
  }

  return indexRequest;
};

let votesRequest: Promise<EditionsVotes> | null = null;

/** Every Eurovision ballot, fetched once per session (country pages, records). */
export const loadEditionsVotes = (): Promise<EditionsVotes> => {
  if (!votesRequest) {
    votesRequest = fetchJson<EditionsVotes>(EDITIONS_VOTES_URL);
    votesRequest.catch(() => {
      votesRequest = null;
    });
  }

  return votesRequest;
};

let factsRequest: Promise<HistoryFact[]> | null = null;

/** Every computed fact, fetched once per session (editions, entries, country pages). */
export const loadHistoryFacts = (): Promise<HistoryFact[]> => {
  if (!factsRequest) {
    factsRequest = fetchJson<HistoryFact[]>(HISTORY_FACTS_URL);
    factsRequest.catch(() => {
      factsRequest = null;
    });
  }

  return factsRequest;
};

let storiesRequest: Promise<HistoryStory[]> | null = null;

/** Every researched story, fetched once per session (editions, entries). */
export const loadHistoryStories = (): Promise<HistoryStory[]> => {
  if (!storiesRequest) {
    storiesRequest = fetchJson<HistoryStory[]>(HISTORY_STORIES_URL);
    storiesRequest.catch(() => {
      storiesRequest = null;
    });
  }

  return storiesRequest;
};

const editionRequests = new Map<string, Promise<EditionFile>>();

/** One edition in full, fetched once per session. */
export const loadEdition = (
  series: EditionSeries,
  year: number,
): Promise<EditionFile> => {
  const key = `${series}-${year}`;
  const cached = editionRequests.get(key);

  if (cached) return cached;

  const request = fetchJson<EditionFile>(buildEditionUrl(series, year));

  request.catch(() => editionRequests.delete(key));
  editionRequests.set(key, request);

  return request;
};

/** The entry's URL segment: `2024-CH` → `ch`, `1956-CH-2` → `ch-2`. */
export const entrySegmentOf = (entryId: string) =>
  entryId.replace(/^\d{4}-/, '').toLowerCase();

/** The entry's country code: `1956-CH-2` → `CH`, `2018-GB-WLS` → `GB-WLS`. */
export const entryCodeOf = (entryId: string) =>
  entryId.replace(/^\d{4}-/, '').replace(/-\d$/, '');

/** The entry id for a URL segment: (2024, `ch`) → `2024-CH`. */
export const entryIdOfSegment = (year: number, segment: string) =>
  `${year}-${segment.toUpperCase()}`;

export const isEditionSeries = (value: string): value is EditionSeries =>
  value === 'esc' || value === 'jesc';
