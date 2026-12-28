'use client';

import { useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import dynamic from 'next/dynamic';

import {
  ContestLoadMode,
  hasSavedVotes,
  openLoadOptions,
} from './contestLoadOptions';
import { useApplyContestTheme } from './hooks/useApplyContestTheme';

import { useApplyContestMutation } from '@/api/contests';
import {
  isOpenContestDirty,
  markContestSetupClean,
} from '@/helpers/contestFingerprint';
import {
  applyContestSnapshotToStores,
  LoadContestOptions,
} from '@/helpers/contestSnapshot';
import { toast } from '@/helpers/toast';
import { leaveSeason, openSeasonById } from '@/seasons/seasonActions';
import { isSeasonOpen } from '@/seasons/seasonStore';
import { ContestLoadRequest, useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';

const LoadContestModal = dynamic(() => import('./LoadContestModal'), {
  ssr: false,
});

/**
 * Loads the contest in `contestToLoad`, from anywhere that sets it (the
 * contests library, a profile, a share link, the calendar, country stats,
 * the header's quick select). Opening a contest takes one tap: the dialog
 * shows only when there's something to decide, which is how a simulated
 * contest should start, or unsaved changes the load would replace. Copying
 * parts into the open contest always asks which parts.
 */
const ContestLoadFlow: React.FC = () => {
  const t = useTranslations();
  const user = useAuthStore((state) => state.user);
  const contestToLoad = useGeneralStore((state) => state.contestToLoad);
  const { mutateAsync: applyContestToProfile } = useApplyContestMutation();
  const applyTheme = useApplyContestTheme();

  const [dialog, setDialog] = useState<{
    request: ContestLoadRequest;
    mode: ContestLoadMode;
  } | null>(null);
  const handledRef = useRef<ContestLoadRequest | null>(null);

  /** Resolves to whether the load worked; a failure leaves the stores as they were up to the step that threw. */
  const load = useCallback(
    async (
      request: ContestLoadRequest,
      options: LoadContestOptions,
      mode: ContestLoadMode,
    ): Promise<boolean> => {
      const { contest, snapshot } = request;

      try {
        // A season's contest of the fan's opens in its season, where it was
        // left; someone else's public season's opens on its own.
        if (
          mode === 'open' &&
          contest.seasonId &&
          String(contest.userId) === useAuthStore.getState().user?._id
        ) {
          await openSeasonById(contest.seasonId, contest._id);
          useGeneralStore.getState().setIsContestsModalOpen(false);

          return true;
        }
        // Any other contest leaves the open season, saved.
        // (Copy parts keeps the open contest, season or not.)
        if (mode === 'open' && isSeasonOpen()) await leaveSeason();

        if (options.theme) {
          await applyTheme(contest.themeId, contest.standardThemeId);
        }

        // Copying only the name and details (or only the theme) leaves the
        // line-up and the scoreboard alone.
        const metadataOnly = mode === 'copy' && !options.setup;

        if (!metadataOnly || options.generalInfo) {
          await applyContestSnapshotToStores(
            snapshot,
            contest,
            metadataOnly,
            options,
          );
        }

        // Only a whole contest becomes the setup's contest. A copy keeps the
        // open one (and its save state): Save then saves the open contest
        // with the copied parts, never the copied contest with another line-up.
        if (mode === 'open') {
          useGeneralStore.getState().setActiveContest(contest);
          // The same contest loaded again is as it was saved.
          useGeneralStore.getState().setDraftLogo(null);
          markContestSetupClean();
        }

        const general = useGeneralStore.getState();

        general.setIsContestsModalOpen(false);
        general.setSelectedProfileUser(null);
        general.setSelectedShareContest(null);

        toast.success(
          mode === 'open'
            ? t('widgets.contests.contestLoaded')
            : t('widgets.contests.loadDialog.copied'),
        );

        // Sync across devices; the contest is loaded here either way.
        if (mode === 'open' && user) {
          applyContestToProfile(contest._id).catch(() => undefined);
        }

        return true;
      } catch (e: any) {
        console.error('Failed to load contest:', e);

        return false;
      }
    },
    [applyTheme, applyContestToProfile, t, user],
  );

  useEffect(() => {
    if (!contestToLoad || handledRef.current === contestToLoad) return;
    handledRef.current = contestToLoad;

    const mode: ContestLoadMode = contestToLoad.mode ?? 'open';

    if (
      mode === 'copy' ||
      hasSavedVotes(contestToLoad) ||
      isOpenContestDirty()
    ) {
      setDialog({ request: contestToLoad, mode });

      return;
    }

    // Nothing to decide: load it now.
    const request = contestToLoad;

    useGeneralStore.getState().setContestToLoad(null);
    void load(request, openLoadOptions(request), 'open').then((ok) => {
      if (!ok) toast.error(t('widgets.contests.failedToLoadContest'));
    });
  }, [contestToLoad, load, t]);

  const close = useCallback(() => {
    setDialog(null);
    const { contestToLoad: pending, setContestToLoad } =
      useGeneralStore.getState();

    if (pending === dialog?.request) setContestToLoad(null);
  }, [dialog]);

  if (!dialog) return null;

  return (
    <LoadContestModal
      key={dialog.request.contest._id}
      request={dialog.request}
      initialMode={dialog.mode}
      onClose={close}
      onLoad={async (options, mode) => {
        const ok = await load(dialog.request, options, mode);

        if (ok) close();

        return ok;
      }}
    />
  );
};

export default ContestLoadFlow;
