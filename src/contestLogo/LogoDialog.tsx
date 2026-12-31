'use client';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import LogoField from './LogoField';
import { copyOfLogo, type LogoValue } from './model';
import { toDraftLogo } from './saveLogo';

import Dialog from '@/components/common/Modal/Dialog';
import { useSeasonStore } from '@/seasons/seasonStore';
import { useGeneralStore } from '@/state/generalStore';
import { getChainDefaults } from '@/state/nextYearStore';
import { useAuthStore } from '@/state/useAuthStore';

interface LogoDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * The logo of a contest that isn't saved yet, or is someone else's: it
 * stays on this device and shows on the scoreboard right away, signed in or
 * not; saving the contest uploads it. Saved contests have the same field in
 * Edit details. Mounted per open.
 */
const LogoDialog: React.FC<LogoDialogProps> = ({ isOpen, onClose }) => {
  const t = useTranslations();
  const user = useAuthStore((state) => state.user);
  const inSeason = useSeasonStore((state) => !!state.season);
  const settings = useGeneralStore((state) => state.settings);
  const [setup] = useState(() => {
    const state = useGeneralStore.getState();
    const theirs = copyOfLogo(state.activeContest);

    return {
      contest: state.activeContest,
      theirs,
      start: (state.draftLogo ?? theirs) as LogoValue | null,
      lastYear: state.activeContest
        ? null
        : getChainDefaults(state.settings)?.lastLogo ?? null,
    };
  });
  const [value, setValue] = useState(setup.start);
  const [busy, setBusy] = useState(false);

  // A season keeps its contests on the account: one that isn't there yet
  // can't have a logo (docs/contest-logo.md §4).
  const locked = !inSeason
    ? null
    : user
    ? t('offline.needsConnection')
    : t('seasons.details.logoSignIn');

  // A season keeps its contests on the account: one that isn't there yet
  const done = async () => {
    if (busy) return;
    if (value !== setup.start && !locked) {
      const draft =
        value && value.kind !== 'saved' && value !== setup.theirs
          ? await toDraftLogo(value)
          : null;

      useGeneralStore.getState().setDraftLogo(draft);
    }
    onClose();
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      overlayClassName="!z-[1002]"
      title={t('contestLogo.title')}
      text={
        setup.contest
          ? t('contestLogo.dialogHintOther')
          : t('contestLogo.dialogHint')
      }
      action={{
        label: t('common.done'),
        onClick: () => void done(),
        disabled: busy || !!locked,
      }}
    >
      <LogoField
        value={value}
        onChange={(next) =>
          // Without a logo of their own, theirs is back.
          setValue(next ?? setup.theirs)
        }
        contestLabel={`${settings.contestName} ${settings.contestYear}`.trim()}
        hostCode={settings.hostingCountryCode}
        lastYear={setup.lastYear}
        locked={locked}
        canRemove={value !== setup.theirs}
        onBusyChange={setBusy}
      />
    </Dialog>
  );
};

export default LogoDialog;
