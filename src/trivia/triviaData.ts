import { DailySchedule } from './daily/schedule';
import { RoadFile } from './road/road';
import { TriviaData, TriviaIndex, indexTriviaData } from './triviaIndex';

import { readAppAsset, writeAppAsset } from '@/helpers/indexedDB';
import { IS_NATIVE_APP } from '@/native/platform';

/**
 * Trivia's data: every Eurovision entry since 1956 with its results
 * (`public/data/trivia/esc-trivia.json`, written by `yarn import:trivia`
 * from the EurovisionAPI dataset) and the daily puzzle's answers
 * (`daily.json`, `yarn gen:trivia-daily`) and the road to douze points
 * (`road.json`, `yarn gen:trivia-road`); docs/trivia.md §2, §4, §5 and §10.
 */

/** Bump after `yarn import:trivia`, `gen:trivia-daily` or `gen:trivia-road` changes a file. */
export const TRIVIA_DATA_VERSION = '2026-12-20.2';

export const TRIVIA_DATA_URL = `/data/trivia/esc-trivia.json?v=${TRIVIA_DATA_VERSION}`;
export const TRIVIA_DAILY_URL = `/data/trivia/daily.json?v=${TRIVIA_DATA_VERSION}`;
export const TRIVIA_ROAD_URL = `/data/trivia/road.json?v=${TRIVIA_DATA_VERSION}`;

/** The website's copies for offline use (the apps bundle the files). */
const DATA_COPY_KEY = 'trivia:esc';
const DAILY_COPY_KEY = 'trivia:daily';
const ROAD_COPY_KEY = 'trivia:road';

type OfflineCopy<T> = { version: string; data: T };

/**
 * A JSON file, fetched once per session. On the website a copy is kept in
 * IndexedDB, and a failed fetch (offline) falls back to it whatever its
 * version; the request rejects only when there's neither.
 */
const loadJsonOnce = <T>(url: string, copyKey: string) => {
  let loading: Promise<T> | null = null;

  return (): Promise<T> => {
    if (loading) return loading;

    const request = (async () => {
      try {
        const response = await fetch(url, { cache: 'force-cache' });

        if (!response.ok) {
          throw new Error(`${url} didn't load (${response.status})`);
        }

        const data = (await response.json()) as T;

        if (!IS_NATIVE_APP) {
          void readAppAsset<OfflineCopy<T>>(copyKey).then((copy) => {
            if (copy?.version !== TRIVIA_DATA_VERSION) {
              return writeAppAsset(copyKey, {
                version: TRIVIA_DATA_VERSION,
                data,
              } satisfies OfflineCopy<T>);
            }

            return undefined;
          });
        }

        return data;
      } catch (error) {
        const copy = IS_NATIVE_APP
          ? undefined
          : await readAppAsset<OfflineCopy<T>>(copyKey);

        if (copy?.data) return copy.data;
        throw error;
      }
    })();

    // A failure isn't kept: the next try fetches again.
    request.catch(() => {
      loading = null;
    });
    loading = request;

    return request;
  };
};

const loadData = loadJsonOnce<TriviaData>(TRIVIA_DATA_URL, DATA_COPY_KEY);
const loadSchedule = loadJsonOnce<DailySchedule>(
  TRIVIA_DAILY_URL,
  DAILY_COPY_KEY,
);

const loadRoadFile = loadJsonOnce<RoadFile>(TRIVIA_ROAD_URL, ROAD_COPY_KEY);

let indexed: Promise<TriviaIndex> | null = null;

/** The trivia data, indexed (`triviaIndex.ts`). */
export const loadTriviaData = (): Promise<TriviaIndex> => {
  if (!indexed) {
    indexed = loadData().then(indexTriviaData);
    indexed.catch(() => {
      indexed = null;
    });
  }

  return indexed;
};

/** The daily puzzle's schedule. */
export const loadDailySchedule = (): Promise<DailySchedule> => loadSchedule();

/** The road to douze points' order. */
export const loadRoad = (): Promise<RoadFile> => loadRoadFile();
