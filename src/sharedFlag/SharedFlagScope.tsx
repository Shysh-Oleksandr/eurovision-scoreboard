'use client';
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { sharesOneFlag } from './sharesOneFlag';

import type { EntrySong } from '@/data/countries/entrySongs';
import { loadFlagImageColors } from '@/douze/flagPalette';
import { getFlagPathForImageGeneration } from '@/helpers/getFlagPath';
import { useEntrySongs } from '@/hooks/useEntrySongs';
import type { BaseCountry } from '@/models';
import { useScoreboardStore } from '@/state/scoreboardStore';

/** What rows show in place of a flag every entry of their list shares. */
export interface SharedFlag {
  songOf: (code: string) => EntrySong | undefined;
  /**
   * The flag's colours, for the 12 points animations that take the row's
   * flag colours: it isn't on the row to be read. Null until loaded.
   */
  colors: string[] | null;
}

/** Null: rows keep their flags. The default, so only wrapped lists change. */
const SharedFlagContext = createContext<SharedFlag | null>(null);

/** Set when the list this row is in leaves its flags out. */
export const useSharedFlag = () => useContext(SharedFlagContext);

const useFlagColors = (src: string | null) => {
  const [read, setRead] = useState<{
    src: string;
    colors: string[] | null;
  } | null>(null);

  useEffect(() => {
    if (!src) return undefined;

    let live = true;

    void loadFlagImageColors(src, { crossOrigin: /^https?:/.test(src) }).then(
      (colors) => {
        if (live) setRead({ src, colors });
      },
    );

    return () => {
      live = false;
    };
  }, [src]);

  return read && read.src === src ? read.colors : null;
};

/**
 * For a list of entries: if they all share one flag, the rows inside leave it
 * out and show their songs (docs/shared-flag.md). `null` gives the flags back
 * inside a wider scope (the winner alone).
 */
export const SharedFlagScope = ({
  entries,
  songOf: ownSongOf,
  children,
}: {
  entries: readonly BaseCountry[] | null;
  /** Another contest's songs; the open contest's by default. */
  songOf?: SharedFlag['songOf'];
  children: React.ReactNode;
}) => {
  const openSongOf = useEntrySongs();
  const songOf = ownSongOf ?? openSongOf;
  const isShared = useMemo(() => sharesOneFlag(entries), [entries]);
  const colors = useFlagColors(
    isShared && entries ? getFlagPathForImageGeneration(entries[0]) : null,
  );
  const value = useMemo<SharedFlag | null>(
    () => (isShared ? { songOf, colors } : null),
    [isShared, songOf, colors],
  );

  return (
    <SharedFlagContext.Provider value={value}>
      {children}
    </SharedFlagContext.Provider>
  );
};

/** The stage on the board, or everyone once all participants show. */
const boardEntries = (
  state: ReturnType<typeof useScoreboardStore.getState>,
): BaseCountry[] =>
  state.showAllParticipants && state.winnerCountry
    ? state.eventStages.flatMap((stage) => stage.countries)
    : (
        state.eventStages.find((stage) => stage.id === state.viewedStageId) ??
        state.getCurrentStage()
      )?.countries ?? [];

/**
 * The scope of the running show: the board, its column, sheet and screens.
 * Subscribes to the answer, not to the entries, which are new on every award.
 */
export const BoardSharedFlagScope = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const songOf = useEntrySongs();
  const src = useScoreboardStore((state) => {
    const entries = boardEntries(state);

    return sharesOneFlag(entries)
      ? getFlagPathForImageGeneration(entries[0])
      : null;
  });
  const colors = useFlagColors(src);
  const isShared = src !== null;
  const value = useMemo<SharedFlag | null>(
    () => (isShared ? { songOf, colors } : null),
    [isShared, songOf, colors],
  );

  return (
    <SharedFlagContext.Provider value={value}>
      {children}
    </SharedFlagContext.Provider>
  );
};
