'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useState } from 'react';

import SeasonDialog from './SeasonDialog';
import { useSeasonUiStore } from './seasonUiStore';

import ChoiceRow from '@/components/common/ChoiceRow';
import { toast } from '@/helpers/toast';
import { copyPublicSeason } from '@/seasons/seasonActions';
import { seasonErrorData } from '@/seasons/seasonApi';
import { useGeneralStore } from '@/state/generalStore';

/**
 * "Make it yours" on someone's public season (spec §4 Phase 4, decisions
 * round 3 #1): Start fresh (the default: same countries, lineups and
 * formats, no results) or Keep their results. The copy is a season of
 * yours, "Based on <season> by <name>", and opens at once.
 */
const CopySeasonDialog: React.FC = () => {
  const t = useTranslations('seasons.copy');
  const tc = useTranslations('common');
  const request = useSeasonUiStore((state) => state.copy);
  const ids = useId();
  const [keep, setKeep] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (request) setKeep(false);
  }, [request]);

  const close = () => useSeasonUiStore.setState({ copy: null });

  const copy = async () => {
    if (!request) return;
    setBusy(true);
    try {
      const { limit } = await copyPublicSeason(request.seasonId, keep);

      close();
      useSeasonUiStore.setState({ sharedSeasonId: null });
      useGeneralStore.getState().setIsContestsModalOpen(false);
      if (limit) toast.info(t('keptOnDevice', { limit }));
    } catch (error) {
      const data = seasonErrorData(error);

      toast.error(
        data.code === 'contest_daily_limit' ? t('dailyLimit') : t('failed'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SeasonDialog
      isOpen={!!request}
      onClose={close}
      title={t('title')}
      subtitle={
        request?.username
          ? t('subtitle', { season: request.name, user: request.username })
          : request?.name
      }
      quiet={{ label: tc('cancel'), onClick: close }}
      cta={{
        label: t('cta'),
        onClick: () => void copy(),
        isLoading: busy,
      }}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">{t('title')}</legend>
        <ChoiceRow
          type="radio"
          name={`${ids}-keep`}
          checked={!keep}
          onChange={() => setKeep(false)}
          title={t('fresh')}
          hint={t('freshHint')}
        />
        <ChoiceRow
          type="radio"
          name={`${ids}-keep`}
          checked={keep}
          onChange={() => setKeep(true)}
          title={t('keep')}
          hint={t('keepHint')}
        />
      </fieldset>
      <p className="mt-3 text-[12.5px] font-semibold leading-[1.45] text-white/65 text-pretty">
        {t('where')}
      </p>
    </SeasonDialog>
  );
};

export default CopySeasonDialog;
