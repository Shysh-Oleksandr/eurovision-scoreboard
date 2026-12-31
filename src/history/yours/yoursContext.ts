'use client';
import { useTranslations } from 'next-intl';
import { createContext, useCallback, useContext, useMemo } from 'react';

import { countryNamesOf } from '../names';
import { YoursPage, yoursPath } from '../route';

import {
  activeFilter,
  ALL_CONTESTS,
  applyFilter,
  filterOptions,
  YoursFilter,
  YoursFilterOption,
} from './contests';
import { buildEntries, YoursEntries } from './stats';
import { useYoursStore } from './yoursStore';

import {
  useContestGroupsQuery,
  useFanResultsQuery,
  useMyResultsQuery,
} from '@/api/contests';
import { CONTEST_TYPE_NAMES } from '@/data/contestTypes';
import { getCanonicalCountry } from '@/data/countries/entryOverrides';
import { plainSpaces } from '@/helpers/plainSpaces';
import { QueryView, useQueryView } from '@/hooks/useQueryView';
import type { BaseCountry } from '@/models';
import { useAuthStore } from '@/state/useAuthStore';
import type { MyContestResult } from '@/types/myResults';

/** Another fan, when the pages show theirs (docs/history.md §14). */
export type YoursFan = { id: string; name: string; avatarUrl?: string };

/** Whose contests these pages show; null: your own. */
export const YoursFanContext = createContext<YoursFan | null>(null);

export const useYoursFan = () => useContext(YoursFanContext);

/** A page of the contests on screen, yours or another fan's. */
export const useYoursPath = () => {
  const fan = useYoursFan()?.id;

  return useCallback((page: YoursPage) => yoursPath(page, fan), [fan]);
};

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
  /** A contest's group by name. */
  groupOf: (contest: MyContestResult) => string | undefined;
  /** An entry under its standard name and flag: these pages span contests. */
  entryOf: (code: string) => BaseCountry;
  namesOf: (code: string) => string[];
};

export type YoursState =
  | { status: 'signedOut' }
  /** No such fan, or a block between the two of you. */
  | { status: 'gone' }
  | {
      status: 'waiting';
      view: Exclude<QueryView, 'ready'>;
      retry: () => void;
    }
  | { status: 'empty' }
  | { status: 'ready'; yours: Yours };

/** Texts that say "you": another fan's pages have their own (`yours.fan.…`). */
export const FAN_TEXTS = new Set([
  'title',
  'footer',
  'nothing',
  'notYours',
  'toYours',
  'publicIn',
  'votesOffline',
  'empty.title',
  'real.lower',
  'real.higher',
  'real.same',
  'country.own',
  'countries.summaryOwn',
  'records.title',
  'share.mine',
]);

/**
 * `history.yours` texts, safe for grouped numbers (DESIGN.md), in the words
 * for whose contests they are.
 */
export const useYoursText = () => {
  const t = useTranslations('history.yours');
  const name = useYoursFan()?.name;

  return useCallback(
    (key: string, values?: Record<string, string | number>) =>
      plainSpaces(
        name !== undefined && FAN_TEXTS.has(key)
          ? t(`fan.${key}` as never, { ...values, name } as never)
          : t(key as never, values as never),
      ),
    [t, name],
  );
};

/** @param fan another fan's id; none: your own contests */
export const useYoursState = (fan?: string): YoursState => {
  const t = useYoursText();
  const tStats = useTranslations('widgets.contests.entryStats');
  const user = useAuthStore((state) => state.user);
  const own = useMyResultsQuery(!!user && !fan);
  const theirs = useFanResultsQuery(fan);
  const { data: ownGroups } = useContestGroupsQuery(!!user && !fan);
  const groups = fan ? theirs.data?.groups : ownGroups;
  const query = fan ? theirs : own;
  const view = useQueryView(query);
  const isGone = (query.error as any)?.response?.status === 404 && !!fan;
  const stored = useYoursStore((state) =>
    !fan
      ? state.filter
      : state.fanFilter?.fan === fan
      ? state.fanFilter.filter
      : ALL_CONTESTS,
  );
  const setOwnFilter = useYoursStore((state) => state.setFilter);
  const setFanFilter = useYoursStore((state) => state.setFanFilter);
  const setFilter = useCallback(
    (filter: YoursFilter) =>
      fan ? setFanFilter({ fan, filter }) : setOwnFilter(filter),
    [fan, setFanFilter, setOwnFilter],
  );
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
    if (!user && !fan) return { status: 'signedOut' };
    if (isGone) return { status: 'gone' };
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
        groupOf: (contest) =>
          groups?.find((g) => g._id === contest.groupId)?.name,
        entryOf,
        namesOf: (code) =>
          getCanonicalCountry(code)
            ? countryNamesOf(code)
            : [entryOf(code).name],
      },
    };
  }, [
    user,
    fan,
    isGone,
    groups,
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
