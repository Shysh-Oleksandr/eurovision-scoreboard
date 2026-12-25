'use client';
import { useLocale } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import {
  EditionFile,
  EditionSeries,
  EditionsIndex,
  loadEdition,
  loadEditionsIndex,
  loadEditionsVotes,
  loadHistoryFacts,
  loadHistoryStories,
} from './editionsData';
import type { HistoryFact } from './stats/facts';
import { buildVotesView, VotesView } from './stats/votesView';
import type { HistoryStory } from './stories';

import { languageTag } from '@/i18n/catalog';

export type IndexState =
  | { status: 'loading' }
  | { status: 'ready'; index: EditionsIndex }
  | { status: 'failed' };

/** The editions index, with a retry after a failed load. */
export const useEditionsIndex = () => {
  const [state, setState] = useState<IndexState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;

    setState({ status: 'loading' });
    loadEditionsIndex().then(
      (index) => live && setState({ status: 'ready', index }),
      () => live && setState({ status: 'failed' }),
    );

    return () => {
      live = false;
    };
  }, [attempt]);

  return { state, retry: () => setAttempt((n) => n + 1) };
};

export type EditionState =
  | { status: 'loading' }
  | { status: 'ready'; edition: EditionFile }
  | { status: 'failed' };

/** One edition in full (null series: nothing to load). */
export const useEdition = (
  series: EditionSeries | null,
  year: number | null,
): EditionState => {
  const [state, setState] = useState<EditionState>({ status: 'loading' });

  useEffect(() => {
    if (!series || !year) return undefined;
    let live = true;

    setState({ status: 'loading' });
    loadEdition(series, year).then(
      (edition) => live && setState({ status: 'ready', edition }),
      () => live && setState({ status: 'failed' }),
    );

    return () => {
      live = false;
    };
  }, [series, year]);

  return state;
};

export type VotesState =
  | { status: 'loading' }
  | { status: 'ready'; votes: VotesView }
  | { status: 'failed' };

let votesView: VotesView | null = null;

/** Every Eurovision ballot, grouped by round (country pages, records); off: nothing to load. */
export const useEditionsVotes = (on = true): VotesState => {
  const [state, setState] = useState<VotesState>(() =>
    votesView ? { status: 'ready', votes: votesView } : { status: 'loading' },
  );

  useEffect(() => {
    if (!on || votesView) return undefined;
    let live = true;

    loadEditionsVotes().then(
      (votes) => {
        votesView = votesView ?? buildVotesView(votes);
        if (live) setState({ status: 'ready', votes: votesView });
      },
      () => live && setState({ status: 'failed' }),
    );

    return () => {
      live = false;
    };
  }, [on]);

  return state;
};

export type FactsState =
  | { status: 'loading' }
  | { status: 'ready'; facts: HistoryFact[] }
  | { status: 'failed' };

let loadedFacts: HistoryFact[] | null = null;

/** Every computed fact (`stats/facts.ts`); pick a page's with its `factsOf…`. */
export const useHistoryFacts = (): FactsState => {
  const [state, setState] = useState<FactsState>(() =>
    loadedFacts
      ? { status: 'ready', facts: loadedFacts }
      : { status: 'loading' },
  );

  useEffect(() => {
    if (loadedFacts) return undefined;
    let live = true;

    loadHistoryFacts().then(
      (facts) => {
        loadedFacts = facts;
        if (live) setState({ status: 'ready', facts });
      },
      () => live && setState({ status: 'failed' }),
    );

    return () => {
      live = false;
    };
  }, []);

  return state;
};

export type StoriesState =
  | { status: 'loading' }
  | { status: 'ready'; stories: HistoryStory[] }
  | { status: 'failed' };

let loadedStories: HistoryStory[] | null = null;

/** Every researched story (`stories.ts`). */
export const useHistoryStories = (): StoriesState => {
  const [state, setState] = useState<StoriesState>(() =>
    loadedStories
      ? { status: 'ready', stories: loadedStories }
      : { status: 'loading' },
  );

  useEffect(() => {
    if (loadedStories) return undefined;
    let live = true;

    loadHistoryStories().then(
      (stories) => {
        loadedStories = stories;
        if (live) setState({ status: 'ready', stories });
      },
      () => live && setState({ status: 'failed' }),
    );

    return () => {
      live = false;
    };
  }, []);

  return state;
};

/** "11 May 2024" in the UI language. */
export const useFormatDate = () => {
  const locale = useLocale();

  return useCallback(
    (date: string | undefined) => {
      if (!date) return '';

      return new Intl.DateTimeFormat(languageTag(locale), {
        dateStyle: 'long',
        timeZone: 'UTC',
      }).format(new Date(`${date}T12:00:00Z`));
    },
    [locale],
  );
};
