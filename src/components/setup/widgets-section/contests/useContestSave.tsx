'use client';

import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import dynamic from 'next/dynamic';

import type { SaveContestDialogMode } from './CreateContestModal';
import { useSaveOpenContest } from './hooks/useSaveOpenContest';
import { parseContestYear, replacesFinishedYear } from './saveContest';

import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useIsOffline } from '@/state/connectivityStore';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';

const CreateContestModal = dynamic(() => import('./CreateContestModal'), {
  ssr: false,
});

/**
 * Save for the open contest, shared by the contest card, the simulation's ⋯
 * menu and the load dialog's Save first: one tap on a contest the signed-in user already saved, the save
 * dialog otherwise (not saved yet, or someone else's: "Save a copy"), a
 * sign-in toast when signed out. With another year typed over a contest that
 * has a winner it asks first: save as new, or replace it. Render `dialogElement` next to the button.
 */
export function useContestSave({
  returnFocusTo,
  dialogOverlayClassName,
}: {
  /** Where focus goes after the dialog when its opener is gone (a menu). */
  returnFocusTo?: () => HTMLElement | null | undefined;
  /** The save dialog's layer, when it opens over another dialog. */
  dialogOverlayClassName?: string;
} = {}) {
  const t = useTranslations();
  const user = useAuthStore((state) => state.user);
  const activeContest = useGeneralStore((state) => state.activeContest);
  const offline = useIsOffline();
  const { save: saveOpenContest, isSaving } = useSaveOpenContest();
  const { confirm } = useConfirmation();
  // Stays set after closing so the dialog can animate out; `key` remounts
  // it per open so its form starts from the current state.
  const [dialog, setDialog] = useState<{
    mode: SaveContestDialogMode;
    key: number;
    open: boolean;
    focusLogo?: boolean;
  } | null>(null);

  const ownsOpenContest =
    !!activeContest && !!user && activeContest.userId.toString() === user._id;
  /** Signed in and the open contest is someone else's. */
  const isCopy = !!activeContest && !!user && !ownsOpenContest;

  const openDialog = (
    mode: SaveContestDialogMode,
    { focusLogo = false }: { focusLogo?: boolean } = {},
  ) =>
    setDialog((prev) => ({
      mode,
      key: (prev?.key ?? 0) + 1,
      open: true,
      focusLogo,
    }));

  const save = () => {
    if (!user) {
      toast.info(t('widgets.contests.pleaseSignInToSaveContests'));

      return;
    }
    if (ownsOpenContest) {
      const { contestYear } = useGeneralStore.getState().settings;

      if (replacesFinishedYear(activeContest, contestYear)) {
        // As text: a number would be grouped ("2,025").
        const savedYear = String(activeContest.year);

        confirm({
          key: 'save-over-finished-year',
          alwaysAsk: true,
          title: t('widgets.contests.saveDialog.otherYearTitle', {
            year: String(parseContestYear(contestYear)),
          }),
          description: t('widgets.contests.saveDialog.otherYearText', {
            name: activeContest.name,
            savedYear,
          }),
          confirmText: t('widgets.contests.saveDialog.buttonSaveAsNew'),
          onConfirm: () => openDialog('new'),
          secondaryAction: {
            text: t('widgets.contests.saveDialog.otherYearReplace', {
              savedYear,
            }),
            onSelect: () => void saveOpenContest(),
          },
        });

        return;
      }
      void saveOpenContest();

      return;
    }
    openDialog('new');
  };

  const dialogElement = dialog ? (
    <CreateContestModal
      key={dialog.key}
      isOpen={dialog.open}
      onClose={() =>
        setDialog((current) => current && { ...current, open: false })
      }
      mode={dialog.mode}
      contest={
        dialog.mode === 'details' ? activeContest ?? undefined : undefined
      }
      returnFocusTo={returnFocusTo}
      focusLogo={dialog.focusLogo}
      overlayClassName={dialogOverlayClassName}
    />
  ) : null;

  return {
    save,
    openDialog,
    ownsOpenContest,
    isCopy,
    isSaving,
    offline,
    dialogElement,
  };
}
