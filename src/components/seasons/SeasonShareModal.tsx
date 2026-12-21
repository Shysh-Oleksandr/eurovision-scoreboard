'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect } from 'react';

import SeasonCard from './SeasonCard';
import { useSeasonUiStore } from './seasonUiStore';

import Modal from '@/components/common/Modal/Modal';
import ModalBottomCloseButton from '@/components/common/Modal/ModalBottomCloseButton';
import { toast } from '@/helpers/toast';
import {
  useSeasonQuery,
  useSeasonsStateQuery,
  useToggleSeasonMutation,
} from '@/seasons/seasonQueries';

/**
 * A `?season=` link (web-only until a store build): the season's card over
 * the hub, as a shared contest opens (`ContestShareModal`).
 */
const SeasonShareModal: React.FC = () => {
  const t = useTranslations('seasons.library');
  const seasonId = useSeasonUiStore((state) => state.sharedSeasonId);
  const { data: season, isError } = useSeasonQuery(seasonId);
  const { data: state } = useSeasonsStateQuery(season ? [season._id] : []);
  const like = useToggleSeasonMutation('like');
  const save = useToggleSeasonMutation('save');
  const close = () => useSeasonUiStore.setState({ sharedSeasonId: null });

  // A private or deleted season answers 404.
  useEffect(() => {
    if (!isError || !seasonId) return;
    toast.error(t('notFound'));
    close();
  }, [isError, seasonId, t]);

  if (!seasonId || !season) return null;

  return (
    <Modal
      isOpen
      onClose={close}
      containerClassName="!w-[min(100%,750px)]"
      overlayClassName="!z-[1002]"
      contentClassName="!p-4"
      bottomContent={<ModalBottomCloseButton onClose={close} />}
    >
      <SeasonCard
        season={season}
        likedByMe={!!state?.likedIds.includes(season._id)}
        savedByMe={!!state?.savedIds.includes(season._id)}
        onLike={(id) => like.mutate(id)}
        onSave={(id) => save.mutate(id)}
      />
    </Modal>
  );
};

export default SeasonShareModal;
