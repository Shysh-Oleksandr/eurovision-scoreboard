'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect, useState } from 'react';

import { useFollowersQuery } from '@/api/follows';
import PeopleDialog from '@/components/common/PeopleDialog';
import { useDebounce } from '@/hooks/useDebounce';
import { useQueryView } from '@/hooks/useQueryView';
import type { ThemeCreator } from '@/types/customTheme';

/** Up to this many are read at a glance, without a search. */
const SEARCH_FROM = 8;

interface FollowersModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  /** All of them: a search doesn't change the title. */
  count: number;
}

const FollowersModal: React.FC<FollowersModalProps> = ({
  isOpen,
  onClose,
  userId,
  count,
}) => {
  const t = useTranslations();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 400);

  useEffect(() => {
    if (!isOpen) {
      setSearch('');
      setPage(1);
    }
  }, [isOpen]);

  const followersQuery = useFollowersQuery(userId, {
    page,
    search: debouncedSearch || undefined,
    enabled: isOpen,
  });
  const { data } = followersQuery;
  const view = useQueryView(followersQuery);

  return (
    <PeopleDialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('widgets.profile.followers', { count })}
      overlayClassName="!z-[1101]"
      search={
        count > SEARCH_FROM
          ? {
              value: search,
              onChange: (value) => {
                setSearch(value);
                setPage(1);
              },
              placeholder: t('common.searchPlaceholder'),
            }
          : undefined
      }
      view={view}
      onRetry={() => void followersQuery.refetch()}
      users={(data?.items ?? []) as ThemeCreator[]}
      empty={t(
        debouncedSearch
          ? 'widgets.searchUsers.noResults'
          : 'widgets.profile.noFollowers',
      )}
      pages={data && { page, total: data.totalPages, onPage: setPage }}
    />
  );
};

export default FollowersModal;
