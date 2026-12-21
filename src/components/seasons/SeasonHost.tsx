'use client';

import { useLocale, useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';

import SeasonDialog from './SeasonDialog';

import { toast } from '@/helpers/toast';
import { languageTag } from '@/i18n/catalog';
import {
  flushSeasonNow,
  isSeasonLoadInProgress,
  leaveSeason,
  resolveSeasonConflict,
  restoreOpenSeason,
  saveOpenSeasonContest,
  uploadDeviceSeasons,
} from '@/seasons/seasonActions';
import { createSeasonAutosave } from '@/seasons/seasonAutosave';
import {
  clearAccountSeasonsFromDevice,
  idbSeasonDevice,
} from '@/seasons/seasonDevice';
import { isOpenSeasonContest, useSeasonStore } from '@/seasons/seasonStore';
import { isLocalId } from '@/seasons/types';
import { onReconnect } from '@/state/connectivityStore';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';

/**
 * Headless, plus the one dialog every screen may need: keeps the open
 * season saved and synced (spec §3).
 *
 * - After a reload, reopens the season from the device copy.
 * - Saves the open contest when a stage ends, a winner is decided and a few
 *   seconds after a setup edit (`seasonAutosave.ts`).
 * - Sends what's pending on reconnect; after sign-in, uploads the device's
 *   seasons ("2 seasons saved to your account").
 * - On logout, the account's seasons leave the device; device seasons stay.
 * - Asks "This season changed on another device" when a save was stale.
 */
const SeasonHost: React.FC = () => {
  const t = useTranslations('seasons');
  const locale = useLocale();
  const user = useAuthStore((state) => state.user);
  const conflict = useSeasonStore((state) => state.conflict);
  const season = useSeasonStore((state) => state.season);
  const [resolving, setResolving] = useState<'newer' | 'mine' | null>(null);
  const [conflictName, setConflictName] = useState<string | null>(null);
  const hadUserRef = useRef<boolean | null>(null);

  useEffect(() => {
    void restoreOpenSeason();
  }, []);

  // The open contest saves itself at the moments the spec names.
  useEffect(
    () =>
      createSeasonAutosave({
        save: (reason) => {
          if (!useSeasonStore.getState().season) return;
          void saveOpenSeasonContest({ winnerDecided: reason === 'winner' });
        },
        isPaused: () =>
          !useSeasonStore.getState().season ||
          !!useSeasonStore.getState().switchingTo ||
          isSeasonLoadInProgress(),
      }).start(),
    [],
  );

  // Pending saves go up when the connection comes back.
  useEffect(
    () =>
      onReconnect(() => {
        if (!useAuthStore.getState().user) return;
        void flushSeasonNow();
        void uploadAndSay();
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const uploadAndSay = async () => {
    const result = await uploadDeviceSeasons().catch(() => null);

    if (!result) return;
    if (result.uploaded > 0) {
      toast.success(t('upload.done', { count: result.uploaded }));
    }
    if (result.limit && result.keptOnDevice > 0) {
      toast.info(t('upload.kept', { count: result.keptOnDevice }));
    }
  };

  // Sign-in uploads the device's seasons; logout takes the account's off it.
  useEffect(() => {
    const had = hadUserRef.current;

    hadUserRef.current = !!user;
    if (had === null) {
      if (user) void uploadAndSay();

      return;
    }
    if (!had && user) {
      void uploadAndSay();
    } else if (had && !user) {
      const open = useSeasonStore.getState().season;

      if (open && !isLocalId(open._id)) void leaveSeason({ save: false });
      void clearAccountSeasonsFromDevice();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // A contest of another kind opened (Save a copy outside the season, a
  // load the season didn't make): the season is left, saved.
  useEffect(
    () =>
      useGeneralStore.subscribe((state, previous) => {
        const {
          season: open,
          openContestId,
          switchingTo,
        } = useSeasonStore.getState();

        if (!open || switchingTo || isSeasonLoadInProgress()) return;
        const next = state.activeContest;

        if (next === previous.activeContest) return;
        if (next && !isOpenSeasonContest(next._id)) {
          void leaveSeason({ save: false });

          return;
        }
        // The contest's own saves (Edit details) move the version a stale
        // check compares with.
        if (
          next &&
          next._id === openContestId &&
          next.updatedAt !== previous.activeContest?.updatedAt
        ) {
          void idbSeasonDevice.getContest(next._id).then((copy) => {
            if (copy && !copy.pending) {
              void idbSeasonDevice.putContest({
                ...copy,
                serverUpdatedAt: next.updatedAt,
              });
            }
          });
        }
      }),
    [],
  );

  // The conflicting contest's name, for the dialog's line.
  useEffect(() => {
    if (!conflict) return;
    if (conflict.kind === 'season') {
      setConflictName(season?.name ?? null);

      return;
    }
    setConflictName(
      season?.contests.find((c) => c._id === conflict.id)?.name ?? null,
    );
  }, [conflict, season]);

  const choose = async (choice: 'newer' | 'mine') => {
    setResolving(choice);
    try {
      await resolveSeasonConflict(choice);
    } catch {
      toast.error(t('conflict.failed'));
    } finally {
      setResolving(null);
    }
  };

  const savedThere = conflict?.theirUpdatedAt
    ? new Date(conflict.theirUpdatedAt).toLocaleTimeString(
        languageTag(locale),
        { hour: '2-digit', minute: '2-digit' },
      )
    : null;

  return (
    <SeasonDialog
      isOpen={!!conflict}
      onClose={() => undefined}
      title={t('conflict.title')}
      subtitle={
        conflictName && savedThere
          ? t('conflict.savedThere', { name: conflictName, time: savedThere })
          : undefined
      }
      quiet={{
        label: t('conflict.keepMine'),
        onClick: () => void choose('mine'),
      }}
      cta={{
        label: t('conflict.loadNewer'),
        onClick: () => void choose('newer'),
        isLoading: resolving === 'newer',
        disabled: !!resolving,
      }}
    >
      <p className="text-[13.5px] font-semibold leading-[1.5] text-white/80">
        {t('conflict.body')}
      </p>
    </SeasonDialog>
  );
};

export default SeasonHost;
