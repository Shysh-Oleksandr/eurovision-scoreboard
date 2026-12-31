'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect } from 'react';

import SeasonCard from './SeasonCard';
import { useSeasonUiStore } from './seasonUiStore';

import SharedCardDialog from '@/components/common/Modal/SharedCardDialog';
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
  const tSeason = useTranslations('seasons');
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
    <SharedCardDialog title={tSeason('caption')} onClose={close}>
      <SeasonCard
        season={season}
        likedByMe={!!state?.likedIds.includes(season._id)}
        savedByMe={!!state?.savedIds.includes(season._id)}
        onLike={(id) => like.mutate(id)}
        onSave={(id) => save.mutate(id)}
      />
    </SharedCardDialog>
  );
};

export default SeasonShareModal;
