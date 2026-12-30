'use client';
import { useTranslations } from 'next-intl';
import { createContext, useCallback, useContext, useMemo } from 'react';

import { countryNamesOf } from '../names';

import {
  activeFilter,
  applyFilter,
  filterOptions,
  YoursFilter,
  YoursFilterOption,
} from './contests';
import { buildEntries, YoursEntries } from './stats';
import { useYoursStore } from './yoursStore';

import { useContestGroupsQuery, useMyResultsQuery } from '@/api/contests';
import { CONTEST_TYPE_NAMES } from '@/data/contestTypes';
import { getCanonicalCountry } from '@/data/countries/entryOverrides';
import { QueryView, useQueryView } from '@/hooks/useQueryView';
import type { BaseCountry } from '@/models';
import { useAuthStore } from '@/state/useAuthStore';
import type { MyContestResult } from '@/types/myResults';

/** The data every page of Yours reads (docs/history.md §13). */
export type Yours = {
  /** Every finished contest, whatever the filter. */
  all: MyContestResult[];
  /** Those the filter lets in, with who took part. */
  entries: YoursEntries;
  filter: YoursFilter;
  options: YoursFilterOption[];
  setFilter: (filter: YoursFilter) => void;
  filterLabel: (option: YoursFilterOption) => string;
  /** An entry under its standard name and flag: these pages span contests. */
  entryOf: (code: string) => BaseCountry;
  namesOf: (code: string) => string[];
};

export type YoursState =
  | { status: 'signedOut' }
  | {
      status: 'waiting';
      view: Exclude<QueryView, 'ready'>;
      retry: () => void;
    }
  | { status: 'empty' }
  | { status: 'ready'; yours: Yours };

/** Counts are grouped with a space the 2026 theme's Gotham draws 25em wide. */
export const plainSpaces = (text: string) =>
  text.replace(/[\u00a0\u202f]/g, ' ');

/** `history.yours` texts, safe for grouped numbers (DESIGN.md). */
export const useYoursText = () => {
  const t = useTranslations('history.yours');

  return useCallback(
    (key: string, values?: Record<string, string | number>) =>
      plainSpaces(t(key as never, values as never)),
    [t],
  );
};

export const useYoursState = (): YoursState => {
  const t = useYoursText();
  const tStats = useTranslations('widgets.contests.entryStats');
  const user = useAuthStore((state) => state.user);
  const query = useMyResultsQuery(!!user);
  const { data: groups } = useContestGroupsQuery(!!user);
  const view = useQueryView(query);
  const stored = useYoursStore((state) => state.filter);
  const setFilter = useYoursStore((state) => state.setFilter);
  const { data, refetch } = query;
  const customName = tStats('customEntryName');
  const allLabel = t('all');

  const options = useMemo(
    () => filterOptions(data?.contests ?? [], groups ?? []),
    [data, groups],
  );
  const filter = activeFilter(stored, options);
  const entries = useMemo(
    () => buildEntries(applyFilter(data?.contests ?? [], filter)),
    [data, filter],
  );
  const entryOf = useMemo(() => {
    const custom = new Map(
      (data?.customEntries ?? []).map((entry) => [entry.code, entry]),
    );

    return (code: string): BaseCountry => {
      const canonical = getCanonicalCountry(code);

      if (canonical) return { code, name: canonical.name };
      const own = custom.get(code);

      return {
        code,
        name: own?.name || (code.startsWith('custom-') ? customName : code),
        ...(own?.flag ? { flag: own.flag } : {}),
      };
    };
  }, [data, customName]);

  return useMemo((): YoursState => {
    if (!user) return { status: 'signedOut' };
    if (!data) {
      return {
        status: 'waiting',
        view: view === 'ready' ? 'loading' : view,
        retry: () => void refetch(),
      };
    }
    if (!data.contests.length) return { status: 'empty' };

    return {
      status: 'ready',
      yours: {
        all: data.contests,
        entries,
        filter,
        options,
        setFilter,
        filterLabel: (option) =>
          option.kind === 'group'
            ? option.name ?? ''
            : option.type
            ? CONTEST_TYPE_NAMES[option.type]
            : allLabel,
        entryOf,
        namesOf: (code) =>
          getCanonicalCountry(code)
            ? countryNamesOf(code)
            : [entryOf(code).name],
      },
    };
  }, [
    user,
    data,
    view,
    refetch,
    entries,
    filter,
    options,
    setFilter,
    allLabel,
    entryOf,
  ]);
};

export const YoursContext = createContext<Yours | null>(null);

export const useYours = (): Yours => {
  const yours = useContext(YoursContext);

  if (!yours) throw new Error('useYours outside History’s Yours');

  return yours;
};
