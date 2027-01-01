import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { Category, SettingsEnv, SettingsItem } from './model/types';

export interface SearchMatch {
  item: SettingsItem;
  /** The setting it belongs to. */
  parent?: SettingsItem;
}

interface OtherTab {
  tab: 'Odds' | 'Relations';
  entries: { id: string; labelKey: string; hintKey: string }[];
}

/** What the other two tabs have, so a search here finds it too. */
const OTHER_TABS: OtherTab[] = [
  {
    tab: 'Odds',
    entries: ['odds', 'randomness', 'spread'].map((id) => ({
      id,
      labelKey: `settings.search.${id}`,
      hintKey: `settings.search.${id}Hint`,
    })),
  },
  {
    tab: 'Relations',
    entries: ['relations', 'blocs'].map((id) => ({
      id,
      labelKey: `settings.search.${id}`,
      hintKey: `settings.search.${id}Hint`,
    })),
  },
];

export interface SearchResult {
  active: boolean;
  groups: { category: Category; matches: SearchMatch[] }[];
  elsewhere: OtherTab[];
  counts: Record<string, number>;
}

/** Each word on its own, so "heart flags" finds "Flags in lists: Hearts". */
export const hasEveryWord = (text: string, query: string) => {
  const lower = text.toLowerCase();

  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((word) => lower.includes(word));
};

const NOTHING: SearchResult = {
  active: false,
  groups: [],
  elsewhere: [],
  counts: {},
};

/**
 * The settings whose name, line, options or own words match, each with the
 * setting it belongs to, whether that one is on or not. Settings this device
 * doesn't have are left out.
 */
export function useSettingsSearch(
  categories: Category[],
  query: string,
  env: SettingsEnv,
): SearchResult {
  const t = useTranslations();
  const q = query.trim().toLowerCase();

  return useMemo(() => {
    if (!q) return NOTHING;

    const has = (keys: (string | undefined)[], words: string[] = []) =>
      hasEveryWord(
        [...keys.map((key) => (key ? t(key) : '')), ...words].join(' '),
        q,
      );

    const matches = (item: SettingsItem) => {
      const keys = [item.labelKey, item.descKey];

      if (item.kind === 'custom') keys.push(...item.searchTextKeys);
      if (!('options' in item)) return has(keys);

      const options = item.options();

      return has(
        [
          ...keys,
          ...options.flatMap((o) => [o.labelKey, o.descKey, o.captionKey]),
        ],
        options.map((o) => o.label ?? ''),
      );
    };

    const collect = (
      items: SettingsItem[],
      parent?: SettingsItem,
    ): SearchMatch[] =>
      items
        .filter((item) => !item.when || item.when(env))
        .flatMap((item) => [
          ...(matches(item) ? [{ item, parent }] : []),
          ...collect(item.children ?? [], item),
        ]);

    const groups = categories
      .map((category) => ({
        category,
        matches: category.sections.flatMap((s) => collect(s.items)),
      }))
      .filter((group) => group.matches.length > 0);

    return {
      active: true,
      groups,
      elsewhere: OTHER_TABS.map(({ tab, entries }) => ({
        tab,
        entries: entries.filter((e) => has([e.labelKey, e.hintKey])),
      })).filter(({ entries }) => entries.length > 0),
      counts: Object.fromEntries(
        groups.map((group) => [group.category.id, group.matches.length]),
      ),
    };
  }, [q, categories, env, t]);
}
