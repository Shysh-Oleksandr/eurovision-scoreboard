'use client';
import { useMemo } from 'react';

import { buildDetail, YoursDetail } from '../contestDetail';

import { useContestSnapshotQuery } from '@/api/contests';
import { useEditionSongsQuery } from '@/graphics/data/editionSongs';
import { useIsOffline } from '@/state/connectivityStore';
import {
  useOfficialEntriesStore,
  withOfficialSongs,
} from '@/state/officialEntriesStore';
import type { MyContestResult } from '@/types/myResults';

export type ContestDetailState = {
  status: 'loading' | 'ready' | 'offline' | 'failed';
  detail: YoursDetail | null;
  retry: () => void;
};

const NO_SONGS = {};

/** The contest's snapshot, read for its page; not kept offline. */
export const useContestDetail = (
  contest: MyContestResult,
): ContestDetailState => {
  const offline = useIsOffline();
  const snapshot = useContestSnapshotQuery(contest.id);
  const year =
    contest.baseYear === undefined ? undefined : String(contest.baseYear);
  // The edition's songs show only while the contest is its year
  // (docs/entry-songs.md): no need to load them otherwise.
  const needsSongs = year !== undefined && contest.year === contest.baseYear;
  const songs = useEditionSongsQuery(
    year,
    contest.contestType ?? 'esc',
    needsSongs,
  );
  const official = useOfficialEntriesStore();
  const songsReady = !needsSongs || songs.isFetched || songs.isPaused;
  const { data, isError, refetch } = snapshot;
  const editionSongs = useMemo(
    () =>
      year && (contest.contestType ?? 'esc') === 'esc'
        ? withOfficialSongs({ year, songs: songs.data ?? NO_SONGS }, official)
            .songs
        : songs.data ?? NO_SONGS,
    [year, contest.contestType, songs.data, official],
  );
  const detail = useMemo(
    () =>
      data && songsReady ? buildDetail(contest, data, editionSongs) : null,
    [data, songsReady, contest, editionSongs],
  );

  return {
    status: detail
      ? 'ready'
      : offline
      ? 'offline'
      : isError
      ? 'failed'
      : 'loading',
    detail,
    retry: () => void refetch(),
  };
};
