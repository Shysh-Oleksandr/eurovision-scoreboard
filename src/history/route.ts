import type { EditionSeries } from './editionsData';

/**
 * History's URLs (docs/history.md, .scratch/history/spec.md §3):
 *
 *   /history                       the front page, Eurovision
 *   /history/jesc                  the front page, Junior
 *   /history/<series>/<year>       an edition
 *   /history/<series>/<year>/<id>  an edition with an entry open (`ch`,
 *                                  `gb-wls`, `ch-2`: `entrySegmentOf`)
 *   /history/countries             every country (.scratch/history/spec-v2.md §2)
 *   /history/country/<code>        a country's Eurovision page (Junior for a
 *                                  Junior-only country)
 *   /history/jesc/country/<code>   its Junior page
 *   /history/country/<a>/<b>       the votes between two countries (both
 *                                  orders; canonical: alphabetical)
 *   /history/records               Eurovision records
 *   /history/jesc/records          Junior records
 *   /history/yours                 the signed-in fan's own contests (§13):
 *                                  private, never indexed
 *   /history/yours/contest/<id>[/<code>], /countries, /country/<code>,
 *   /history/yours/records
 *   /history/fan/<user id>[/…]     the same pages over another fan's public
 *                                  contests (§14): never indexed
 */
/** Pages of a fan's contests (docs/history.md §13). */
export type YoursPage =
  | { page: 'front' }
  | { page: 'countries' }
  | { page: 'records' }
  /** A country's or custom entry's code. */
  | { page: 'country'; code: string }
  /** `entry`: the code of the entry that's open. */
  | { page: 'contest'; id: string; entry?: string };

export type HistoryRoute =
  /** `fan`: another fan's public contests, by their id; none: your own. */
  | ({ kind: 'yours'; fan?: string } & YoursPage)
  | { kind: 'front'; series: EditionSeries }
  | {
      kind: 'country';
      code: string;
      /** From the URL: `jesc` only for /history/jesc/country/…; none means Eurovision, or Junior for a Junior-only country. */
      series?: EditionSeries;
    }
  | { kind: 'countries' }
  | { kind: 'pair'; a: string; b: string }
  | { kind: 'records'; series: EditionSeries }
  | {
      kind: 'edition';
      series: EditionSeries;
      year: number;
      /** The open entry's URL segment. */
      entry?: string;
    };

export const HISTORY_PATH = '/history';

const YEAR = /^\d{4}$/;
const ENTRY = /^[a-z]{2}(?:-[a-z]{2,3})?(?:-\d)?$/;
const COUNTRY = /^[a-z]{2}(?:-[a-z]{2,3})?$/;

/** Mongo ids: contests, fans. */
const MONGO_ID = /^[a-f0-9]{24}$/;
const CUSTOM_ENTRY = /^custom-[\w-]{1,80}$/;

/** An entry of a fan's contest: a country's code in small letters, or a custom entry's as it is. */
const yoursCodeOf = (segment: string | undefined): string | null => {
  if (!segment) return null;
  if (CUSTOM_ENTRY.test(segment)) return segment;

  return COUNTRY.test(segment) ? segment.toUpperCase() : null;
};

const yoursSegmentOf = (code: string) =>
  code.startsWith('custom-') ? code : code.toLowerCase();

const parseYours = (segments: string[]): HistoryRoute | null => {
  const [page, value, entry, ...rest] = segments;

  if (rest.length) return null;
  if (page === undefined) return { kind: 'yours', page: 'front' };
  if (page === 'countries' || page === 'records') {
    return value === undefined ? { kind: 'yours', page } : null;
  }
  if (page === 'country') {
    const code = yoursCodeOf(value);

    return code && entry === undefined ? { kind: 'yours', page, code } : null;
  }
  if (page === 'contest' && value && MONGO_ID.test(value)) {
    if (entry === undefined) return { kind: 'yours', page, id: value };
    const code = yoursCodeOf(entry);

    return code ? { kind: 'yours', page, id: value, entry: code } : null;
  }

  return null;
};

export const isHistoryPath = (pathname: string | null | undefined) =>
  !!pathname &&
  (pathname === HISTORY_PATH || pathname.startsWith(`${HISTORY_PATH}/`));

/** The route for a History path, or null when it isn't a valid one. */
export const parseHistoryPath = (
  pathname: string | null | undefined,
): HistoryRoute | null => {
  if (!isHistoryPath(pathname)) return null;

  const raw = (pathname as string)
    .slice(HISTORY_PATH.length)
    .split('/')
    .filter(Boolean)
    .map((segment) => decodeURIComponent(segment));
  const segments = raw.map((segment) => segment.toLowerCase());
  const [series, year, entry, ...rest] = segments;

  if (!segments.length) return { kind: 'front', series: 'esc' };
  // A custom entry's code keeps its case.
  if (series === 'yours') return parseYours(raw.slice(1));
  if (series === 'fan') {
    const [, fan] = segments;
    const page = fan && MONGO_ID.test(fan) ? parseYours(raw.slice(2)) : null;

    return page?.kind === 'yours' ? { ...page, fan } : null;
  }
  if (series === 'countries') {
    return segments.length === 1 ? { kind: 'countries' } : null;
  }
  if (series === 'records') {
    return segments.length === 1 ? { kind: 'records', series: 'esc' } : null;
  }
  if (series === 'country') {
    const [, a, b] = segments;

    if (!a || !COUNTRY.test(a) || segments.length > 3) return null;
    if (b === undefined) return { kind: 'country', code: a.toUpperCase() };

    return COUNTRY.test(b) && a !== b
      ? { kind: 'pair', a: a.toUpperCase(), b: b.toUpperCase() }
      : null;
  }
  if (series !== 'esc' && series !== 'jesc') return null;
  if (year === undefined) return { kind: 'front', series };
  if (year === 'records') {
    return entry === undefined ? { kind: 'records', series } : null;
  }
  if (year === 'country') {
    return entry && COUNTRY.test(entry) && !rest.length
      ? series === 'jesc'
        ? { kind: 'country', code: entry.toUpperCase(), series }
        : { kind: 'country', code: entry.toUpperCase() }
      : null;
  }
  if (!YEAR.test(year) || rest.length) return null;
  if (entry !== undefined && !ENTRY.test(entry)) return null;

  return {
    kind: 'edition',
    series,
    year: Number(year),
    ...(entry ? { entry } : {}),
  };
};

/** The path for a route; the front page of Eurovision is plain `/history`. */
export const historyPath = (route: HistoryRoute): string => {
  if (route.kind === 'yours') {
    const yours = route.fan
      ? `${HISTORY_PATH}/fan/${route.fan}`
      : `${HISTORY_PATH}/yours`;

    if (route.page === 'front') return yours;
    if (route.page === 'country') {
      return `${yours}/country/${yoursSegmentOf(route.code)}`;
    }
    if (route.page === 'contest') {
      return `${yours}/contest/${route.id}${
        route.entry ? `/${yoursSegmentOf(route.entry)}` : ''
      }`;
    }

    return `${yours}/${route.page}`;
  }
  if (route.kind === 'front') {
    return route.series === 'esc' ? HISTORY_PATH : `${HISTORY_PATH}/jesc`;
  }
  if (route.kind === 'country') {
    return `${HISTORY_PATH}${
      route.series === 'jesc' ? '/jesc' : ''
    }/country/${route.code.toLowerCase()}`;
  }
  if (route.kind === 'countries') return `${HISTORY_PATH}/countries`;
  if (route.kind === 'pair') {
    return `${HISTORY_PATH}/country/${route.a.toLowerCase()}/${route.b.toLowerCase()}`;
  }
  if (route.kind === 'records') {
    return `${HISTORY_PATH}${route.series === 'jesc' ? '/jesc' : ''}/records`;
  }

  const edition = `${HISTORY_PATH}/${route.series}/${route.year}`;

  return route.entry ? `${edition}/${route.entry}` : edition;
};

/** A two countries' page with its codes in alphabetical order (the canonical URL). */
export const canonicalPair = (a: string, b: string): HistoryRoute =>
  a <= b ? { kind: 'pair', a, b } : { kind: 'pair', a: b, b: a };

/**
 * A page of your own contests, or of another fan's. The pages themselves take
 * it from `useYoursPath`, which knows whose they are.
 */
export const yoursPath = (page: YoursPage, fan?: string): string =>
  historyPath({ kind: 'yours', ...page, ...(fan ? { fan } : {}) });
