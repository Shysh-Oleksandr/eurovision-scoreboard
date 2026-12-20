import { useEffect, useMemo, useState } from 'react';

import { triviaCountryName } from './countryNames';
import { isDailyCandidate } from './daily/pools';
import { SearchableEntry, buildSearchIndex } from './daily/search';
import { Road, RoadFile, buildRoad } from './road/road';
import { loadRoad, loadTriviaData } from './triviaData';
import { TriviaIndex } from './triviaIndex';

/** Just the road's order (13 kB): enough for the card's count. */
export const useRoadFile = (enabled = true) => {
  const [file, setFile] = useState<RoadFile | null>(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;

    loadRoad().then(
      (loaded) => !cancelled && setFile(loaded),
      () => undefined,
    );

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return file;
};

export type RoadData =
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'ready';
      road: Road;
      index: TriviaIndex;
      search: SearchableEntry[];
      /** Every possible answer: "still fits" lists from all of them. */
      pool: string[];
    };

/** The road and the trivia data, loaded for the open screen. */
export const useRoad = (): RoadData => {
  const [file, setFile] = useState<RoadFile | null>(null);
  const [index, setIndex] = useState<TriviaIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    Promise.all([loadRoad(), loadTriviaData()]).then(
      ([loadedRoad, loadedIndex]) => {
        if (cancelled) return;
        setFile(loadedRoad);
        setIndex(loadedIndex);
      },
      () => !cancelled && setFailed(true),
    );

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Offline at the first open: try again when the connection comes back.
  useEffect(() => {
    if (!failed) return undefined;
    const retry = () => {
      setFailed(false);
      setAttempt((n) => n + 1);
    };

    window.addEventListener('online', retry);

    return () => window.removeEventListener('online', retry);
  }, [failed]);

  const road = useMemo(() => (file ? buildRoad(file) : null), [file]);
  const search = useMemo(
    () => (index ? buildSearchIndex(index.entries, triviaCountryName) : null),
    [index],
  );
  const pool = useMemo(
    () =>
      index ? index.entries.filter(isDailyCandidate).map((e) => e.id) : null,
    [index],
  );

  if (failed) return { status: 'error' };
  if (!road || !index || !search || !pool) return { status: 'loading' };

  return { status: 'ready', road, index, search, pool };
};
