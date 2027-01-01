'use client';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import {
  isFilterSet,
  LibraryFilter,
  resetFilter,
} from '../library/libraryFilters';
import { LibraryEmpty, LibraryListHeader } from '../library/LibraryLayout';
import LibraryToolbar from '../library/LibraryToolbar';
import WidgetPager from '../WidgetPager';

import PicksStrip from './PicksStrip';
import { useOpenCloudDesign } from './useOpenCloudDesign';

import {
  DesignSortBy,
  usePickedDesignsQuery,
  usePublicDesignsQuery,
} from '@/api/designs';
import { QueryNotice } from '@/components/offline/OfflineNotice';
import { CloudGrid } from '@/graphics/components/CloudDesignCards';
import DesignGrid from '@/graphics/components/DesignGrid';
import type { SizeClass } from '@/graphics/model/presets';
import { useOwnInCommunity } from '@/graphics/page/own/useOwnInCommunity';
import { DESIGN_KINDS, DesignKind } from '@/graphics/templates/designKind';
import { useDebounce } from '@/hooks/useDebounce';
import { useQueryView } from '@/hooks/useQueryView';

const SORT = {
  newest: 'createdAt',
  used: 'duplicatesCount',
  liked: 'likes',
} satisfies Record<string, DesignSortBy>;

type SortKey = keyof typeof SORT;

const SORT_KEYS = Object.keys(SORT) as SortKey[];
const SHAPES = [
  'landscape',
  'portrait',
  'square',
  'story',
  'broadcast',
] as const satisfies readonly SizeClass[];

type Shape = (typeof SHAPES)[number] | 'any';
type Kind = DesignKind | 'any';

/** Community's search, sort, filters and page: the modal keeps them. */
export const useCommunityList = () => {
  const [search, setSearch] = useState('');
  const q = useDebounce(search, 350).trim();
  const [sort, setSort] = useState<SortKey>('newest');
  const [kind, setKind] = useState<Kind>('any');
  const [shape, setShape] = useState<Shape>('any');
  const [includes, setIncludes] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  /** Any change starts over at page 1. */
  const fromTop =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };

  return {
    search,
    setSearch: fromTop(setSearch),
    q,
    sort,
    setSort: fromTop(setSort),
    kind,
    setKind: fromTop(setKind),
    shape,
    setShape: fromTop(setShape),
    includes,
    setIncludes: fromTop(setIncludes),
    page,
    setPage,
    /** Another list: the place scrolls back to its top. */
    scrollKey: [page, q, sort, kind, shape, ...includes].join('|'),
  };
};

/** Graphics' Community: everyone's public designs. */
const CommunityDesigns: React.FC<{
  list: ReturnType<typeof useCommunityList>;
  active: boolean;
}> = ({ list, active }) => {
  const t = useTranslations('graphics.gallery');
  const tl = useTranslations('widgets');
  const openDesign = useOpenCloudDesign();
  const tk = useTranslations('graphics.kinds');
  const { q, sort, kind, shape, includes, page, setPage } = list;

  const query = usePublicDesignsQuery({
    search: q,
    sortBy: SORT[sort],
    sortOrder: 'desc',
    kind: kind === 'any' ? undefined : kind,
    sizeClass: shape === 'any' ? undefined : shape,
    hasScoreboard: includes.includes('scoreboard') || undefined,
    hasStats: includes.includes('stats') || undefined,
    page,
    enabled: active,
  });
  const view = useQueryView(query);
  const designs = query.data?.designs ?? [];
  const totalPages = query.data?.totalPages ?? 0;

  const sortFilter: LibraryFilter = {
    kind: 'select',
    id: 'sort',
    caption: tl('sortBadges.sortBy'),
    value: sort,
    defaultValue: 'newest',
    options: SORT_KEYS.map((key) => ({ value: key, label: t(`sort.${key}`) })),
    onChange: (value) => list.setSort(value as SortKey),
  };
  const narrowing: LibraryFilter[] = [
    {
      kind: 'select',
      id: 'kind',
      caption: t('type'),
      value: kind,
      defaultValue: 'any',
      options: [
        { value: 'any', label: t('anyType') },
        ...DESIGN_KINDS.map((key) => ({ value: key, label: tk(key) })),
      ],
      onChange: (value) => list.setKind(value as Kind),
    },
    {
      kind: 'select',
      id: 'shape',
      caption: t('shape'),
      value: shape,
      defaultValue: 'any',
      options: [
        { value: 'any', label: t('anyShape') },
        ...SHAPES.map((key) => ({ value: key, label: t(`sizes.${key}`) })),
      ],
      onChange: (value) => list.setShape(value as Shape),
    },
    {
      kind: 'multi',
      id: 'includes',
      caption: tl('library.includes'),
      emptyLabel: tl('library.anything'),
      values: includes,
      options: [
        { value: 'scoreboard', label: t('scoreboard') },
        { value: 'stats', label: t('templates.stats.name') },
      ],
      onChange: list.setIncludes,
    },
  ];
  const narrowed = narrowing.some(isFilterSet);
  const clearFilters = () => narrowing.forEach(resetFilter);
  // The picks open Community; whoever looks for something gets just that.
  // The list never waits for them, and without any there's no gap.
  const isFront = !q && !narrowed && page === 1;
  const picks = usePickedDesignsQuery(active && isFront).data?.designs ?? [];
  const showPicks = isFront && picks.length > 0;
  const ours = useOwnInCommunity({
    kind: kind !== 'any' && !q && page === 1 ? kind : null,
    shape: shape === 'any' ? undefined : shape,
    includes,
  });

  return (
    <>
      <LibraryToolbar
        search={list.search}
        onSearchChange={list.setSearch}
        searchPlaceholder={t('searchCommunity')}
        shortSearchPlaceholder={tl('library.search')}
        filters={[sortFilter, ...narrowing]}
      />
      {view !== 'ready' ? (
        <>
          {/* Ours are in the app: there offline too. */}
          {view !== 'loading' && ours.length > 0 && (
            <div className="pt-3.5">
              <DesignGrid items={ours} />
            </div>
          )}
          <QueryNotice view={view} onRetry={() => query.refetch()} />
        </>
      ) : (
        <>
          {showPicks && <PicksStrip picks={picks} onOpen={openDesign} />}
          <LibraryListHeader
            label={
              showPicks ? (
                <>
                  <span className="gfx-list-h">{t('allDesigns')}</span>{' '}
                  {query.data?.total ?? 0}
                </>
              ) : // Ours aren't counted: "0 designs" over one would be odd.
              ours.length > 0 && !query.data?.total ? undefined : (
                t('nDesigns', { count: query.data?.total ?? 0 })
              )
            }
            // An empty list offers it below.
            onClearFilters={
              narrowed && designs.length + ours.length > 0
                ? clearFilters
                : undefined
            }
          />
          {designs.length + ours.length > 0 ? (
            <CloudGrid designs={designs} onUse={openDesign} first={ours} />
          ) : (
            <LibraryEmpty
              message={narrowed || q ? t('noMatch') : t('noCommunity')}
              action={
                narrowed
                  ? { label: tl('library.clearFilters'), onClick: clearFilters }
                  : q
                  ? {
                      label: tl('library.clearSearch'),
                      onClick: () => list.setSearch(''),
                    }
                  : undefined
              }
            />
          )}
          {totalPages > 1 && (
            <WidgetPager
              page={page}
              totalPages={totalPages}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
            />
          )}
        </>
      )}
    </>
  );
};

export default CommunityDesigns;
