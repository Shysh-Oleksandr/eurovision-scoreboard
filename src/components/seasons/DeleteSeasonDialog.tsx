'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect, useState } from 'react';

import SeasonDialog from './SeasonDialog';
import { useSeasonUiStore } from './seasonUiStore';

import ChoiceRow from '@/components/common/ChoiceRow';
import { toast } from '@/helpers/toast';
import { deleteSeason } from '@/seasons/seasonActions';
import { contestTitle } from '@/seasons/seasonFacts';
import { useAllMySeasons } from '@/seasons/seasonQueries';
import { useSeasonStore } from '@/seasons/seasonStore';

/**
 * Delete the season (spec §4): all its contests go, and the dialog says how
 * many; "Keep <main contest> as a regular contest" is off by default.
 */
const DeleteSeasonDialog: React.FC = () => {
  const t = useTranslations('seasons.delete');
  const tc = useTranslations('common');
  const seasonId = useSeasonUiStore((state) => state.deleteSeasonId);
  const open = useSeasonStore((state) => state.season);
  const all = useAllMySeasons();
  const season =
    open && open._id === seasonId
      ? open
      : all.find((s) => s._id === seasonId) ?? null;
  const [keepMain, setKeepMain] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (seasonId) setKeepMain(false);
  }, [seasonId]);

  if (!season) return null;

  const close = () => useSeasonUiStore.setState({ deleteSeasonId: null });
  const main = season.contests.find((c) => c._id === season.mainContestId);
  const mainName = main ? contestTitle(main) : season.name;
  const finals = season.contests.filter(
    (c) => c.seasonRole === 'national-final',
  ).length;
  const count = finals + (keepMain ? 0 : 1);

  const confirm = async () => {
    setBusy(true);
    try {
      await deleteSeason(season._id, keepMain);
      close();
    } catch {
      toast.error(t('failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SeasonDialog
      isOpen={!!seasonId}
      onClose={close}
      title={t('title', { season: season.name })}
      subtitle={t('contests', { count: finals + 1, finals, main: mainName })}
      quiet={{ label: tc('cancel'), onClick: close }}
      cta={{
        label: t('cta', { count }),
        onClick: () => void confirm(),
        isLoading: busy,
      }}
    >
      <p className="text-[13.5px] font-semibold leading-[1.5] text-white/80">
        {t('body')}
      </p>
      <div className="mt-3">
        <ChoiceRow
          type="checkbox"
          checked={keepMain}
          onChange={() => setKeepMain((v) => !v)}
          title={t('keepMain', { main: mainName })}
          hint={t('keepMainHint')}
        />
      </div>
    </SeasonDialog>
  );
};

export default DeleteSeasonDialog;
