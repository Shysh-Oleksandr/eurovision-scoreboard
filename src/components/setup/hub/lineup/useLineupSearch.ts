import { useDeferredValue, useMemo } from 'react';

import { useSetupUiStore } from '../state/setupUiStore';
import { useStageAccordionStore } from '../state/stageAccordionStore';

import { useLineupModelContext } from './LineupProvider';
import { isStageCardList } from './listIds';

import { getCanonicalCountry } from '@/data/countries/entryOverrides';
import { foldForSearch } from '@/data/countries/entrySongs';
import { useEntrySongs } from '@/hooks/useEntrySongs';

/**
 * Deferred search over every list, by country name or by the entry's artist
 * and song. `matches` is null when the search is empty (render everything),
 * otherwise the set of matching country codes.
 */
export const useLineupSearch = () => {
  const search = useSetupUiStore((state) => state.search);
  const deferred = useDeferredValue(search);
  const { byCode } = useLineupModelContext();
  const songOf = useEntrySongs();

  const matches = useMemo(() => {
    const q = deferred.trim().toLowerCase();

    if (!q) return null;

    const folded = foldForSearch(q);
    const set = new Set<string>();

    byCode.forEach((country, code) => {
      // A country this contest renamed is found by either name.
      const builtIn = getCanonicalCountry(code)?.name;
      // And by its artist or song, accents or not ("kaarija").
      const song = songOf(code);

      if (
        country.name.toLowerCase().includes(q) ||
        (builtIn &&
          builtIn !== country.name &&
          builtIn.toLowerCase().includes(q)) ||
        [song?.artist, song?.song].some(
          (text) => !!text && foldForSearch(text).includes(folded),
        )
      ) {
        set.add(code);
      }
    });

    return set;
  }, [deferred, byCode, songOf]);

  return { search, matches, isSearching: matches !== null };
};

/**
 * Whether a list renders expanded: search hits win, then the remembered
 * collapse (stage cards) or the explicit toggle (pool lists), then the default.
 */
export const useListExpanded = (
  listId: string,
  defaultExpanded: boolean,
  codes: string[],
  matches: Set<string> | null,
) => {
  const explicit = useSetupUiStore((state) => state.expanded[listId]);
  const collapsedStage = useStageAccordionStore(
    (state) => !!state.collapsed[listId],
  );

  if (matches) {
    return codes.some((code) => matches.has(code));
  }

  if (isStageCardList(listId)) return !collapsedStage;

  return explicit ?? defaultExpanded;
};
