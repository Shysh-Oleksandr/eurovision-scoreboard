'use client';

import { useTranslations } from 'next-intl';
import React, { useCallback, useMemo, useState } from 'react';

import SeasonCard from './SeasonCard';

import { QueryNotice } from '@/components/offline/OfflineNotice';
import {
  DEFAULT_SORT,
  contestServerSort,
  type LibrarySelectFilter,
  useSortFilter,
} from '@/components/setup/widgets-section/library/libraryFilters';
import {
  LibraryEmpty,
  LibraryListHeader,
  LibraryPlaceLayout,
  LibrarySignIn,
} from '@/components/setup/widgets-section/library/LibraryLayout';
import type { LibraryPlace } from '@/components/setup/widgets-section/library/LibraryModal';
import LibraryToolbar from '@/components/setup/widgets-section/library/LibraryToolbar';
import WidgetPager from '@/components/setup/widgets-section/WidgetPager';
import type { PublicSortKey } from '@/components/setup/widgets-section/WidgetSortBadges';
import { useDebounce } from '@/hooks/useDebounce';
import { useQueryView } from '@/hooks/useQueryView';
import {
  useAllMySeasons,
  usePublicSeasonsQuery,
  useSavedSeasonsQuery,
  useSeasonsStateQuery,
  useToggleSeasonMutation,
} from '@/seasons/seasonQueries';
import type { ContestSeason } from '@/seasons/types';
import { useAuthStore } from '@/state/useAuthStore';

const PAGE_SIZE = 20;

/**
 * The Contests library with Seasons picked (spec §4, Phase 4): Yours (the
 * account's and this device's seasons), Saved and Community, one card per
 * season. The Contests / Seasons select sits with the other filters.
 */
const SeasonsPlace: React.FC<{
  place: LibraryPlace;
  showFilter: LibrarySelectFilter;
}> = ({ place, showFilter }) => {
  const t = useTranslations();
  const user = useAuthStore((state) => state.user);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<PublicSortKey>(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search, 400);
  const { sortBy, sortOrder } = contestServerSort(sortKey);
  const toFirstPage = useCallback(() => setPage(1), []);
  const sortFilter = useSortFilter(
    sortKey,
    (next) => {
      setSortKey(next);
      toFirstPage();
    },
    { remixable: false },
  );

  const params = {
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch,
    sortBy: sortBy as 'createdAt' | 'likes' | 'saves',
    sortOrder,
  };
  const community = usePublicSeasonsQuery(params, place === 'community');
  const saved = useSavedSeasonsQuery(params, place === 'saved');
  const mine = useAllMySeasons();
  const listQuery = place === 'community' ? community : saved;
  const view = useQueryView(listQuery);

  // Yours: every season of the fan's, searched and sorted here.
  const yours = useMemo(() => {
    const needle = debouncedSearch.trim().toLowerCase();
    const found = needle
      ? mine.filter((s) => s.name.toLowerCase().includes(needle))
      : mine;

    return sortKey === 'oldest' ? [...found].reverse() : found;
  }, [mine, debouncedSearch, sortKey]);

  const listed = listQuery.data?.seasons;
  const seasons: ContestSeason[] = useMemo(
    () => (place === 'yours' ? yours : listed ?? []),
    [place, yours, listed],
  );
  const total = place === 'yours' ? yours.length : listQuery.data?.total ?? 0;
  const totalPages = place === 'yours' ? 1 : listQuery.data?.totalPages ?? 0;

  const ids = useMemo(
    () => (place === 'yours' ? [] : seasons.map((s) => s._id)),
    [place, seasons],
  );
  const { data: state } = useSeasonsStateQuery(ids);
  const like = useToggleSeasonMutation('like');
  const save = useToggleSeasonMutation('save');

  if (place === 'saved' && !user) {
    return (
      <LibrarySignIn
        message={t(
          'widgets.contests.authenticateToViewAndCreateYourOwnContests',
        )}
      />
    );
  }

  const ready = place === 'yours' || view === 'ready';

  return (
    <LibraryPlaceLayout
      scrollKey={`seasons|${place}|${page}|${debouncedSearch}|${sortKey}`}
      toolbar={
        <LibraryToolbar
          search={search}
          onSearchChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          searchPlaceholder={t('seasons.library.search')}
          shortSearchPlaceholder={t('widgets.library.search')}
          filters={[showFilter, sortFilter]}
        />
      }
    >
      <LibraryListHeader
        label={
          ready ? t('seasons.library.nSeasons', { count: total }) : undefined
        }
      />
      {!ready ? (
        <QueryNotice
          view={view}
          onRetry={() => listQuery.refetch()}
          className="py-8"
        />
      ) : seasons.length > 0 ? (
        <>
          <div className="grid gap-4">
            {seasons.map((season) => (
              <SeasonCard
                key={season._id}
                season={season}
                likedByMe={!!state?.likedIds.includes(season._id)}
                savedByMe={!!state?.savedIds.includes(season._id)}
                onLike={(id) => like.mutate(id)}
                onSave={(id) => save.mutate(id)}
              />
            ))}
          </div>
          {totalPages > 1 && (
            <WidgetPager
              page={page}
              totalPages={totalPages}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
            />
          )}
        </>
      ) : (
        <LibraryEmpty
          message={
            debouncedSearch.trim()
              ? t('seasons.library.noMatches')
              : place === 'community'
              ? t('seasons.library.emptyCommunity')
              : place === 'saved'
              ? t('seasons.library.emptySaved')
              : t('seasons.library.emptyYours')
          }
          action={
            debouncedSearch.trim()
              ? {
                  label: t('widgets.library.clearSearch'),
                  onClick: () => setSearch(''),
                }
              : undefined
          }
        />
      )}
    </LibraryPlaceLayout>
  );
};

export default SeasonsPlace;
