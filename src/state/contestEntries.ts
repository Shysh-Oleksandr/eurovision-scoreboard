import { useCountriesStore } from './countriesStore';
import { useGeneralStore } from './generalStore';
import { useScoreboardStore } from './scoreboardStore';

import { api } from '@/api/client';
import type { CreateCustomEntryInput } from '@/api/customEntries';
import { queryClient } from '@/api/queryClient';
import { queryKeys } from '@/api/queryKeys';
import type { BaseCountry } from '@/models';
import type { CustomEntry } from '@/types/customEntry';

/*
 * Contest entries (ADR 0002): entries that live in the open contest only,
 * like a national final's ~30 entries. They're the contest's imported
 * entries (`isImported`, `generalStore.importedCustomEntries`), saved in its
 * snapshot's `customEntriesUsed`; nothing here writes the account's custom
 * entries or uploads anything. The artist is the entry's name, the song its
 * contest song (`contestSongs`).
 */

export const CONTEST_ENTRY_PREFIX = 'custom-ce-';

export interface ContestEntryFields {
  /** The artist: the board row's name. */
  name: string;
  /** A country's flag, a preset or an image link (no uploads). */
  flag: string;
  shortCode?: string;
  song?: string;
}

const newCode = () =>
  `${CONTEST_ENTRY_PREFIX}${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 7)}`;

const asCountry = (code: string, fields: ContestEntryFields): BaseCountry => ({
  code,
  name: fields.name.trim(),
  category: 'Custom',
  flag: fields.flag,
  ...(fields.shortCode ? { shortCode: fields.shortCode } : {}),
  isImported: true,
});

/** Writes the contest's own entries to both stores that list them. */
const setContestEntries = (
  change: (entries: BaseCountry[]) => BaseCountry[],
) => {
  const { importedCustomEntries } = useGeneralStore.getState();
  const next = change(importedCustomEntries);
  const nextCodes = new Set(next.map((c) => c.code));
  const previousCodes = new Set(importedCustomEntries.map((c) => c.code));
  const { customCountries } = useCountriesStore.getState();

  useGeneralStore.setState({ importedCustomEntries: next });
  useCountriesStore.setState({
    customCountries: [
      ...customCountries.filter(
        (c) => !previousCodes.has(c.code) && !nextCodes.has(c.code),
      ),
      ...next,
    ],
  });
};

const setSong = (code: string, song: string | undefined) => {
  const { contestSongs, setContestSongs } = useCountriesStore.getState();
  const next = { ...contestSongs };
  const own = { ...next[code] };

  if (song?.trim()) own.song = song.trim();
  else delete own.song;
  if (own.artist || own.song) next[code] = own;
  else delete next[code];
  setContestSongs(next);
};

/** A new entry of the open contest, in the pool until it's moved. Returns its code. */
export const addContestEntry = (fields: ContestEntryFields): string => {
  const code = newCode();

  setContestEntries((entries) => [...entries, asCountry(code, fields)]);
  setSong(code, fields.song);

  return code;
};

type Look = Pick<BaseCountry, 'name' | 'flag' | 'shortCode'>;
type ShowCopies = Pick<
  ReturnType<typeof useScoreboardStore.getState>,
  'eventStages' | 'winnerCountry'
>;

/**
 * The running show's copies of an entry (its stages, the winner and every
 * undo / redo step) take its new name and flag, so Undo never brings the old
 * ones back. Recording is paused: an edit isn't a step of its own.
 */
const redrawShow = (code: string, look: Look) => {
  const dress = <T extends { code: string }>(item: T): T =>
    item.code === code ? { ...item, ...look } : item;
  const redraw = <S extends ShowCopies>(state: S): S => {
    const touches =
      state.winnerCountry?.code === code ||
      state.eventStages.some(
        (stage) =>
          stage.countries.some((c) => c.code === code) ||
          stage.votingCountries?.some((c) => c.code === code),
      );

    if (!touches) return state;

    return {
      ...state,
      eventStages: state.eventStages.map((stage) => ({
        ...stage,
        countries: stage.countries.map(dress),
        ...(stage.votingCountries
          ? { votingCountries: stage.votingCountries.map(dress) }
          : {}),
      })),
      winnerCountry: state.winnerCountry && dress(state.winnerCountry),
    };
  };
  const history = useScoreboardStore.temporal.getState();
  const current = useScoreboardStore.getState();
  const redrawn = redraw(current);

  if (redrawn !== current) {
    const wasTracking = history.isTracking;

    if (wasTracking) history.pause();
    useScoreboardStore.setState({
      eventStages: redrawn.eventStages,
      winnerCountry: redrawn.winnerCountry,
    });
    if (wasTracking) history.resume();
  }
  if (history.pastStates.length > 0 || history.futureStates.length > 0) {
    useScoreboardStore.temporal.setState({
      pastStates: history.pastStates.map((s) => redraw(s as ShowCopies)),
      futureStates: history.futureStates.map((s) => redraw(s as ShowCopies)),
    });
  }
};

/** A contest entry's new name, flag, short code and song, wherever it shows. */
export const updateContestEntry = (
  code: string,
  fields: ContestEntryFields,
) => {
  const country = asCountry(code, fields);

  setContestEntries((entries) =>
    entries.map((entry) =>
      // Colours picked for its old flag don't follow a new one.
      entry.code === code
        ? entry.colors && entry.flag === country.flag
          ? { ...country, colors: entry.colors }
          : country
        : entry,
    ),
  );
  setSong(code, fields.song);
  redrawShow(code, {
    name: country.name,
    flag: country.flag,
    shortCode: country.shortCode,
  });
};

/** Takes an entry out of the open contest: its lineup, its songs, its entries. */
export const removeContestEntry = (code: string) => {
  const { eventAssignments, setEventAssignments } =
    useCountriesStore.getState();

  if (code in eventAssignments) {
    setEventAssignments(
      Object.fromEntries(
        Object.entries(eventAssignments).filter(([c]) => c !== code),
      ),
    );
  }
  const { contestSongs, setContestSongs } = useCountriesStore.getState();

  if (contestSongs[code]) {
    setContestSongs(
      Object.fromEntries(
        Object.entries(contestSongs).filter(([c]) => c !== code),
      ),
    );
  }
  setContestEntries((entries) => entries.filter((e) => e.code !== code));
};

/**
 * Save to my entries: a copy in the account's custom entries (its name,
 * flag, short code and colours). The contest keeps its own entry.
 */
export const saveContestEntryToAccount = async (
  code: string,
): Promise<CustomEntry> => {
  const entry = useGeneralStore
    .getState()
    .importedCustomEntries.find((e) => e.code === code);

  if (!entry) throw new Error('not_a_contest_entry');
  const { data } = await api.post('/custom-entries', {
    name: entry.name,
    flagUrl: entry.flag,
    ...(entry.shortCode ? { shortCode: entry.shortCode } : {}),
    ...(entry.colors?.length ? { colors: entry.colors } : {}),
  } satisfies CreateCustomEntryInput);

  void queryClient.invalidateQueries({
    queryKey: queryKeys.user.customEntries(),
  });

  return data as CustomEntry;
};
