'use client';

import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import { useBlockActions } from './useBlockActions';

import { useBlockedUsersQuery } from '@/api/blocks';
import Button from '@/components/common/Button';
import PeopleDialog from '@/components/common/PeopleDialog';
import { useQueryView } from '@/hooks/useQueryView';
import type { ThemeCreator } from '@/types/customTheme';

interface BlockedUsersModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/** The signed-in user's block list, with Unblock per row. */
const BlockedUsersModal: React.FC<BlockedUsersModalProps> = ({
  isOpen,
  onClose,
}) => {
  const t = useTranslations('moderation');
  const blockedQuery = useBlockedUsersQuery(isOpen);
  const { data } = blockedQuery;
  const view = useQueryView(blockedQuery);
  const { unblockUser } = useBlockActions();
  const [pendingId, setPendingId] = useState<string | null>(null);

  return (
    <PeopleDialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('blockedUsers')}
      text={t('blockedUsersDescription')}
      overlayClassName="!z-[1002]"
      view={view}
      onRetry={() => void blockedQuery.refetch()}
      users={(data?.items ?? []) as ThemeCreator[]}
      empty={t('noBlockedUsers')}
      actionFor={(user) => (
        <Button
          size="sm"
          isLoading={pendingId === user._id}
          disabled={!!pendingId}
          onClick={async () => {
            setPendingId(user._id);
            await unblockUser(user);
            setPendingId(null);
          }}
        >
          {t('unblock')}
        </Button>
      )}
    />
  );
};

export default BlockedUsersModal;
