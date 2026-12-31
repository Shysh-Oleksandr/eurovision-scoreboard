'use client';

import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import { useUsersSearchQuery } from '@/api/users';
import PeopleDialog from '@/components/common/PeopleDialog';
import { useDebounce } from '@/hooks/useDebounce';
import { useQueryView } from '@/hooks/useQueryView';

interface SearchUsersModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SearchUsersModal: React.FC<SearchUsersModalProps> = ({
  isOpen,
  onClose,
}) => {
  const t = useTranslations();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 400);

  const usersQuery = useUsersSearchQuery({
    page,
    search: debouncedSearch,
  });
  const { data, isFetching } = usersQuery;
  const view = useQueryView(usersQuery);

  const hasQuery = debouncedSearch.trim().length > 0;

  return (
    <PeopleDialog
      isOpen={isOpen}
      onClose={onClose}
      onClosed={() => {
        setSearch('');
        setPage(1);
      }}
      title={t('widgets.searchUsers.title')}
      overlayClassName="!z-[1002]"
      search={{
        value: search,
        onChange: (value) => {
          setSearch(value);
          setPage(1);
        },
        placeholder: t('widgets.searchUsers.placeholder'),
      }}
      view={hasQuery && isFetching ? 'loading' : hasQuery ? view : 'ready'}
      onRetry={() => void usersQuery.refetch()}
      users={(hasQuery && data?.items) || []}
      empty={t(
        hasQuery
          ? 'widgets.searchUsers.noResults'
          : 'widgets.searchUsers.prompt',
      )}
      pages={
        hasQuery && data
          ? { page, total: data.totalPages, onPage: setPage }
          : undefined
      }
    />
  );
};

export default SearchUsersModal;
