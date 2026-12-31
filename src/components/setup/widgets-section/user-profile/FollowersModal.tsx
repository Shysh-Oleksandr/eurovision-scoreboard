'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect, useState } from 'react';

import { useFollowersQuery } from '@/api/follows';
import PeopleDialog from '@/components/common/PeopleDialog';
import { useDebounce } from '@/hooks/useDebounce';
import { useQueryView } from '@/hooks/useQueryView';
import type { ThemeCreator } from '@/types/customTheme';

interface FollowersModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
}

const FollowersModal: React.FC<FollowersModalProps> = ({
  isOpen,
  onClose,
  userId,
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
      title={t('widgets.profile.followers', { count: data?.total ?? 0 })}
      overlayClassName="!z-[1101]"
      search={{
        value: search,
        onChange: (value) => {
          setSearch(value);
          setPage(1);
        },
        placeholder: t('common.searchPlaceholder'),
      }}
      view={view}
      onRetry={() => void followersQuery.refetch()}
      users={(data?.items ?? []) as ThemeCreator[]}
      empty={t('widgets.userProfile.noContentFound')}
      pages={data && { page, total: data.totalPages, onPage: setPage }}
    />
  );
};

export default FollowersModal;
