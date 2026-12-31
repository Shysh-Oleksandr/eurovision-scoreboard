'use client';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import {
  LibraryEmpty,
  LibraryListHeader,
  LibrarySignIn,
} from '../library/LibraryLayout';
import LibrarySearchField from '../library/LibrarySearchField';
import WidgetPager from '../WidgetPager';

import { useOpenCloudDesign } from './useOpenCloudDesign';

import { useSavedDesignsQuery } from '@/api/designs';
import { QueryNotice } from '@/components/offline/OfflineNotice';
import { CloudGrid } from '@/graphics/components/CloudDesignCards';
import { useDebounce } from '@/hooks/useDebounce';
import { useQueryView } from '@/hooks/useQueryView';
import { useAuthStore } from '@/state/useAuthStore';

/** Saved's search and page: the modal keeps them. */
export const useSavedList = () => {
  const [search, setSearch] = useState('');
  const q = useDebounce(search, 350).trim();
  const [page, setPage] = useState(1);

  return {
    search,
    setSearch: (value: string) => {
      setSearch(value);
      setPage(1);
    },
    q,
    page,
    setPage,
    scrollKey: `${page}|${q}`,
  };
};

/** Graphics' Saved: the community designs you kept. */
const SavedDesigns: React.FC<{
  list: ReturnType<typeof useSavedList>;
  active: boolean;
  onBrowse: () => void;
}> = ({ list, active, onBrowse }) => {
  const t = useTranslations('graphics.gallery');
  const tl = useTranslations('widgets.library');
  const user = useAuthStore((s) => s.user);
  const openDesign = useOpenCloudDesign();
  const { q, page, setPage } = list;
  const query = useSavedDesignsQuery({
    search: q,
    page,
    enabled: active && !!user,
  });
  const view = useQueryView(query);

  if (!user) return <LibrarySignIn message={t('savedSignIn')} />;

  const designs = query.data?.designs ?? [];
  const totalPages = query.data?.totalPages ?? 0;

  if (view === 'ready' && designs.length === 0 && !list.search) {
    return (
      <LibraryEmpty
        message={t('nothingSaved')}
        action={{ label: tl('browseCommunity'), onClick: onBrowse }}
      />
    );
  }

  return (
    <>
      <div className="flex">
        <LibrarySearchField
          value={list.search}
          onChange={list.setSearch}
          placeholder={t('searchSaved')}
        />
      </div>
      {view !== 'ready' ? (
        <QueryNotice view={view} onRetry={() => query.refetch()} />
      ) : (
        <>
          <LibraryListHeader
            label={t('nDesigns', { count: query.data?.total ?? 0 })}
          />
          {designs.length > 0 ? (
            <CloudGrid designs={designs} onUse={openDesign} />
          ) : (
            <LibraryEmpty
              message={t('noMatch')}
              action={{
                label: tl('clearSearch'),
                onClick: () => list.setSearch(''),
              }}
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

export default SavedDesigns;
