import { create } from 'zustand';

import { persist } from 'zustand/middleware';

import type { SyncConflict } from './seasonSync';
import type { ContestSeason, SeasonContestSummary } from './types';

import type { ContestSongs } from '@/data/countries/entrySongs';
import { safeLocalStorage } from '@/state/safeLocalStorage';

/*
 * The open season (spec §3–§4): its record, the contest open in it, and how
 * its saving goes. Only the two ids persist (a reload reopens the season
 * from the device copy, `restoreOpenSeason`); the record lives in IndexedDB.
 * Actions are in `seasonActions.ts`.
 */

export type SeasonSaveStatus =
  /** On the device and in the account. */
  | 'saved'
  /** On the device, sending. */
  | 'saving'
  /** On the device only: signed out. */
  | 'device'
  /** On the device, waiting for a connection. */
  | 'offline'
  /** Another device saved a newer version: the fan picks one. */
  | 'conflict'
  /** The device couldn't keep it (no IndexedDB, storage full). */
  | 'failed';

type SeasonStoreState = {
  season: ContestSeason | null;
  /** The open season's id, kept across reloads (`restoreOpenSeason`). */
  seasonId: string | null;
  openContestId: string | null;
  /** When the open contest last landed on the device (ISO). */
  lastSavedAt: string | null;
  status: SeasonSaveStatus;
  conflict: SyncConflict | null;
  /** The contest being switched to, while it loads. */
  switchingTo: string | null;
  /** How many of the library's national finals are being added right now. */
  addingFinals: number | null;
  /**
   * The main contest's own songs as last saved: what a finished main
   * contest ran with, for "Entries changed since this result".
   */
  mainSongs: ContestSongs | null;
};

export const useSeasonStore = create<SeasonStoreState>()(
  persist(
    () => ({
      season: null as ContestSeason | null,
      seasonId: null as string | null,
      openContestId: null as string | null,
      lastSavedAt: null as string | null,
      status: 'saved' as SeasonSaveStatus,
      conflict: null as SyncConflict | null,
      switchingTo: null as string | null,
      addingFinals: null as number | null,
      mainSongs: null as ContestSongs | null,
    }),
    {
      name: 'season-storage',
      storage: safeLocalStorage(),
      partialize: (state) => ({
        seasonId: state.seasonId,
        openContestId: state.openContestId,
        lastSavedAt: state.lastSavedAt,
      }),
    },
  ),
);

/** Logout: an open season of the account's closes (a device season stays open). */
export const closeAccountSeason = () => {
  const { season } = useSeasonStore.getState();

  if (season && !season._id.startsWith('local-')) {
    useSeasonStore.setState({
      season: null,
      seasonId: null,
      openContestId: null,
      mainSongs: null,
      status: 'saved',
      conflict: null,
    });
  }
};

/** The season open now, outside React. */
export const openSeason = () => useSeasonStore.getState().season;

export const isSeasonOpen = () => !!useSeasonStore.getState().season;

/** Whether a contest id is one of the open season's contests. */
export const isOpenSeasonContest = (contestId: string | null | undefined) => {
  const { season } = useSeasonStore.getState();

  return (
    !!season &&
    !!contestId &&
    (season.mainContestId === contestId ||
      season.contests.some((c) => c._id === contestId))
  );
};

/** The open contest's summary in the season, if it's one of its contests. */
export const openSeasonContest = (): SeasonContestSummary | undefined => {
  const { season, openContestId } = useSeasonStore.getState();

  return season?.contests.find((c) => c._id === openContestId);
};

/**
 * The country of the open national final, or null when the open contest
 * isn't one (no season, or its main contest).
 */
export const useOpenNationalFinalCountry = (): string | null =>
  useSeasonStore((state) => {
    const { season, openContestId } = state;

    if (!season || !openContestId || openContestId === season.mainContestId)
      return null;

    return (
      Object.entries(season.countries).find(
        ([, country]) => country.contestId === openContestId,
      )?.[0] ?? null
    );
  });
