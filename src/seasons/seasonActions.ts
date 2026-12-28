import { contestBody, seasonApi, toContestSummary } from './seasonApi';
import { planSeasonCopy, wonByAFinal } from './seasonCopy';
import {
  reconcileCountries,
  snapshotLineupCodes,
  summaryFromSnapshot,
  withCountry,
} from './seasonCountries';
import { idbSeasonDevice } from './seasonDevice';
import { useSeasonStore } from './seasonStore';
import { createSeasonSync, type SyncConflict } from './seasonSync';
import { mainContestSongs, seasonEntryFor } from './songResolver';
import {
  isLocalId,
  LOCAL_ID_PREFIX,
  type ContestSeason,
  type DeviceContest,
  type EntrySource,
  type SeasonContestMeta,
  type SeasonCountries,
  type SeasonEntry,
  type SeasonRole,
  type SeasonSelection,
} from './types';

import { api } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import { queryKeys } from '@/api/queryKeys';
import {
  getContestThemePayload,
  parseContestYear,
} from '@/components/setup/widgets-section/contests/saveContest';
import { attachLogo } from '@/contestLogo/saveLogo';
import { CONTEST_TYPE_NAMES } from '@/data/contestTypes';
import { ContestSongs, EntrySongs } from '@/data/countries/entrySongs';
import { markContestSetupClean } from '@/helpers/contestFingerprint';
import {
  applyContestSnapshotToStores,
  buildContestSnapshotFromStores,
  SimulationLoadOptions,
} from '@/helpers/contestSnapshot';
import { CountryAssignmentGroup } from '@/models';
import { isOffline } from '@/state/connectivityStore';
import { makeUpNextYearSongs } from '@/state/contestSongs';
import { useCountriesStore } from '@/state/countriesStore';
import { currentLineupSongs } from '@/state/editionSongs';
import { useGeneralStore } from '@/state/generalStore';
import { useOfficialEntriesStore } from '@/state/officialEntriesStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { useAuthStore } from '@/state/useAuthStore';
import type { Contest } from '@/types/contest';
import type { ContestSnapshot } from '@/types/contestSnapshot';

/*
 * What a season does (spec §3–§4). A season contest is saved on the device
 * first and synced after (`seasonSync.ts`); switching contests saves the
 * open one and resumes the other exactly where it was left (the resume
 * load). Nothing here shows a toast: callers say what happened.
 */

const signedIn = () => !!useAuthStore.getState().user;

export const seasonSync = createSeasonSync({
  device: idbSeasonDevice,
  api: seasonApi,
  signedIn,
});

const set = useSeasonStore.setState;
const get = useSeasonStore.getState;

let loadDepth = 0;

/**
 * True while the season itself changes the stores (a contest loading, the
 * season being made): autosave and the "another contest opened" watcher
 * ignore what that writes.
 */
export const isSeasonLoadInProgress = () => loadDepth > 0;

const whileLoading = async <T>(work: () => Promise<T>): Promise<T> => {
  loadDepth += 1;
  try {
    return await work();
  } finally {
    loadDepth -= 1;
  }
};

const localId = () =>
  `${LOCAL_ID_PREFIX}${
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  }`;

/* ------------------------------------------------------------------ */
/* The open contest                                                   */
/* ------------------------------------------------------------------ */

/** The open contest's details as a save stores them. */
export const currentContestMeta = (): SeasonContestMeta => {
  const { settings, year, activeContest } = useGeneralStore.getState();

  return {
    name: settings.contestName,
    description: settings.contestDescription || undefined,
    year: parseContestYear(settings.contestYear) ?? Number(year),
    hostingCountryCode: settings.hostingCountryCode,
    ...getContestThemePayload(),
    ...(activeContest?.logoUrl
      ? {
          logoUrl: activeContest.logoUrl,
          logoDisplay: activeContest.logoDisplay,
        }
      : {}),
    ...(activeContest?.kind ? { kind: activeContest.kind } : {}),
  };
};

/** The open contest's lineup, the countries waiting for the draw included. */
export const currentLineupCodes = (snapshot?: ContestSnapshot): string[] => {
  const codes = snapshotLineupCodes(
    snapshot ?? (buildContestSnapshotFromStores() as ContestSnapshot),
  );
  const { eventAssignments } = useCountriesStore.getState();

  Object.entries(eventAssignments ?? {}).forEach(([code, group]) => {
    if (group === CountryAssignmentGroup.TO_BE_DRAWN && !codes.includes(code))
      codes.push(code);
  });

  return codes;
};

/** The edition's songs (with official entries) when the contest is its year. */
const editionSongsFor = (year: number): EntrySongs => {
  const lineup = currentLineupSongs();

  return lineup.year === String(year) ? lineup.songs : {};
};

/**
 * The songs the season last wrote into the open main contest. Saving the
 * main contest reads its songs back as the fan's own (typed in its Artists
 * and songs editor); one the season put there itself never is.
 */
let seasonWrittenSongs: ContestSongs = {};

/** The main contest, open now, shows the season's entries as its own songs. */
const applySeasonSongsToOpenMain = (
  countries: SeasonCountries,
  year: number,
) => {
  const edition = editionSongsFor(year);
  const seasonSongs = mainContestSongs(countries, edition);
  const next: ContestSongs = { ...useCountriesStore.getState().contestSongs };

  for (const [code, country] of Object.entries(countries)) {
    if (country.selection === 'withdrawn' || !country.entry) continue;
    if (seasonSongs[code]) next[code] = seasonSongs[code];
    else delete next[code];
  }
  seasonWrittenSongs = next;
  useCountriesStore.getState().setContestSongs(next);
};

/**
 * Songs typed in the main contest's own editor become the season's choice;
 * a country new to the lineup gets its song resolved.
 */
const absorbMainContestSongs = (
  countries: SeasonCountries,
  year: number,
): SeasonCountries => {
  const { contestSongs } = useCountriesStore.getState();
  let next = countries;

  for (const [code, song] of Object.entries(contestSongs)) {
    const country = next[code];

    if (!country || country.selection === 'withdrawn' || !song) continue;
    const sameAs = (other?: { artist?: string; song?: string } | null) =>
      (other?.artist ?? '') === (song.artist ?? '') &&
      (other?.song ?? '') === (song.song ?? '');

    // Only what the fan typed: not the season's own stand-in written there.
    if (!sameAs(country.entry) && !sameAs(seasonWrittenSongs[code])) {
      next = withCountry(next, code, {
        entry: { ...song },
        entrySource: 'season',
      });
    }
  }
  const edition = editionSongsFor(year);

  for (const [code, country] of Object.entries(next)) {
    if (country.entry || country.selection === 'withdrawn') continue;
    const { entry, source } = seasonEntryFor({
      official: officialSongsFor(year)[code],
      edition: edition[code],
    });

    if (entry) next = withCountry(next, code, { entry, entrySource: source });
  }

  return next;
};

const officialSongsFor = (year: number): EntrySongs => {
  const official = useOfficialEntriesStore.getState();

  return official.year === String(year) ? official.songs : {};
};

/** Every country of the lineup with its song: official, the edition's, made up. */
export const initialSeasonCountries = async (
  codes: readonly string[],
  year: number,
): Promise<SeasonCountries> => {
  const { contestSongs, lineupSongs } = useCountriesStore.getState();
  const edition = lineupSongs.year === String(year) ? lineupSongs.songs : {};
  const official = officialSongsFor(year);
  const needsMadeUp = codes.filter(
    (code) => !contestSongs[code] && !official[code] && !edition[code],
  );
  const madeUp =
    needsMadeUp.length > 0
      ? await makeUpNextYearSongs(needsMadeUp, `season:${year}:${Date.now()}`)
      : {};
  const countries: SeasonCountries = {};

  for (const code of codes) {
    const own = contestSongs[code];
    const { entry, source } = seasonEntryFor({
      stored: own
        ? { selection: 'internal', entry: own, entrySource: 'season' }
        : undefined,
      official: official[code],
      edition: edition[code],
      madeUp: madeUp[code] ?? undefined,
    });

    countries[code] = {
      selection: 'internal',
      ...(entry ? { entry } : {}),
      entrySource: source,
    };
  }

  return countries;
};

/* ------------------------------------------------------------------ */
/* Saving and syncing                                                 */
/* ------------------------------------------------------------------ */

let flushTimer: ReturnType<typeof setTimeout> | null = null;

/** Sends what's pending soon; the status line follows. */
export const scheduleSeasonFlush = (delayMs = 1200) => {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushSeasonNow();
  }, delayMs);
};

export const flushSeasonNow = async () => {
  if (!signedIn()) {
    if (get().season) set({ status: 'device' });

    return;
  }
  if (get().status === 'conflict') return;
  set({ status: 'saving' });
  try {
    const result = await seasonSync.flush();

    if (result.conflict) set({ status: 'conflict', conflict: result.conflict });
    else if (result.offline) set({ status: 'offline' });
    else set({ status: 'saved' });
  } catch {
    set({ status: 'offline' });
  }
};

/** The season record changed: device first, then the account. */
export const saveSeasonRecord = async (season: ContestSeason) => {
  set({ season });
  if (isLocalId(season._id) || !signedIn()) {
    await seasonSync.saveSeason(season);
    set({ status: signedIn() ? get().status : 'device' });

    return;
  }
  await seasonSync.saveSeason(season);
  scheduleSeasonFlush(300);
};

const roleOf = (season: ContestSeason, contestId: string): SeasonRole =>
  contestId === season.mainContestId ? 'main' : 'national-final';

/**
 * Saves the open contest of the season (spec §3: before every switch,
 * when a stage ends, when a winner is decided, a few seconds after a setup
 * edit; never on each vote). The device copy is written before this resolves.
 */
export const saveOpenSeasonContest = async ({
  winnerDecided = false,
}: { winnerDecided?: boolean } = {}): Promise<boolean> => {
  const { season, openContestId } = get();

  if (!season || !openContestId) return false;

  const role = roleOf(season, openContestId);
  const snapshot = buildContestSnapshotFromStores() as ContestSnapshot;
  const meta = currentContestMeta();

  try {
    await seasonSync.saveContest({
      id: openContestId,
      seasonId: season._id,
      role,
      meta,
      snapshot,
    });
  } catch {
    set({ status: 'failed' });

    return false;
  }

  const base = season.contests.find((c) => c._id === openContestId);
  let next: ContestSeason = {
    ...season,
    contests: [
      ...season.contests.filter((c) => c._id !== openContestId),
      summaryFromSnapshot(openContestId, role, meta, snapshot, base),
    ],
  };

  if (role === 'main') {
    const lineup = reconcileCountries(
      season.countries,
      currentLineupCodes(snapshot),
    );
    // A finished main contest keeps the songs it ran with; the season's
    // newer entries wait for Run it again (spec §4).
    const countries = contestHasResult(season, openContestId)
      ? lineup
      : absorbMainContestSongs(lineup, meta.year ?? season.year);

    if (countries !== season.countries) {
      next = { ...next, countries };
      await seasonSync.saveSeason(next);
    }
  }

  set({
    season: next,
    lastSavedAt: new Date().toISOString(),
    status: signedIn() && !isLocalId(season._id) ? 'saving' : 'device',
  });
  markContestSetupClean();
  if (signedIn() && !isLocalId(season._id)) scheduleSeasonFlush();

  // A national final's winner becomes its country's entry (a new winner
  // after Start over replaces the old one).
  if (role === 'national-final' && winnerDecided) {
    await applyFinalWinner(next, openContestId, snapshot);
  }

  return true;
};

/** The artist and song of a contest's entry: a national final's entries are its own. */
export const entryOf = (
  snapshot: ContestSnapshot,
  code: string,
): SeasonEntry | undefined => {
  const own = snapshot.customEntriesUsed?.find((e) => e.code === code);
  const songs = snapshot.setup.entrySongs?.[code];
  const country = useCountriesStore
    .getState()
    .getAllCountries()
    .find((c) => c.code === code);
  const artist = songs?.artist ?? own?.name ?? country?.name;
  const song = songs?.song;

  return artist || song
    ? {
        ...(artist ? { artist } : {}),
        ...(song ? { song } : {}),
        sourceEntryCode: code,
      }
    : undefined;
};

const applyFinalWinner = async (
  season: ContestSeason,
  contestId: string,
  snapshot: ContestSnapshot,
) => {
  const winner = snapshot.simulation?.results.winnerCountryCode;
  const code = Object.entries(season.countries).find(
    ([, c]) => c.contestId === contestId,
  )?.[0];

  if (!winner || !code) return;
  const entry = entryOf(snapshot, winner);

  if (entry) await setCountryEntry(code, entry, 'season');
};

/* ------------------------------------------------------------------ */
/* Loading a season contest                                           */
/* ------------------------------------------------------------------ */

/** A Contest the rest of the app can hold as `activeContest`. */
const asContest = (
  id: string,
  copy: DeviceContest,
  season: ContestSeason,
): Contest => {
  const summary = season.contests.find((c) => c._id === id);

  return {
    _id: id,
    userId: useAuthStore.getState().user?._id ?? '',
    name: copy.meta.name,
    description: copy.meta.description,
    year: copy.meta.year,
    hostingCountryCode: copy.meta.hostingCountryCode,
    standardThemeId: copy.meta.standardThemeId,
    themeId: copy.meta.themeId,
    logoUrl: copy.meta.logoUrl,
    logoDisplay: copy.meta.logoDisplay,
    kind: copy.meta.kind,
    isPublic: false,
    likes: 0,
    saves: 0,
    snapshotId: '',
    createdAt: copy.savedAt,
    updatedAt: copy.serverUpdatedAt ?? copy.savedAt,
    stageNames: summary?.stageNames ?? [],
    totalParticipants: 0,
    grandFinalParticipants: 0,
    customEntriesCount: 0,
    isSimulationStarted: !!copy.snapshot.simulation,
    winner: summary?.winner,
    seasonId: season._id,
    seasonRole: copy.role,
  } as Contest;
};

/**
 * The contest's newest copy: the device's when it's at least as new as the
 * account's (or the only one), else the account's (kept on the device).
 */
const loadSeasonContest = async (
  season: ContestSeason,
  id: string,
): Promise<{ copy: DeviceContest; contest: Contest | null }> => {
  const copy = await idbSeasonDevice.getContest(id);

  if (isLocalId(id)) {
    if (!copy) throw new Error('missing_device_contest');

    return { copy, contest: null };
  }

  const summary = season.contests.find((c) => c._id === id);
  const accountIsNewer =
    !copy ||
    (!copy.pending &&
      !!summary?.updatedAt &&
      (!copy.serverUpdatedAt || summary.updatedAt > copy.serverUpdatedAt));

  if (accountIsNewer && signedIn() && !isOffline()) {
    try {
      const { contest, snapshot } = await seasonApi.getContest(id);
      const fresh: DeviceContest = {
        id,
        seasonId: season._id,
        role: roleOf(season, id),
        meta: {
          name: contest.name,
          description: contest.description,
          year: contest.year,
          hostingCountryCode: contest.hostingCountryCode,
          standardThemeId: contest.standardThemeId,
          themeId: contest.themeId,
          logoUrl: contest.logoUrl,
          logoDisplay: contest.logoDisplay,
          kind: contest.kind,
        },
        snapshot,
        serverUpdatedAt: contest.updatedAt,
        pending: false,
        savedAt: new Date().toISOString(),
      };

      await idbSeasonDevice.putContest(fresh).catch(() => undefined);

      return { copy: fresh, contest };
    } catch (error) {
      if (!copy) throw error;
    }
  }
  if (!copy) throw new Error('missing_device_contest');

  return { copy, contest: asContest(id, copy, season) };
};

const applyContestTheme = async (meta: SeasonContestMeta) => {
  const general = useGeneralStore.getState();

  try {
    if (meta.themeId) {
      const { data } = await api.get(`/themes/${meta.themeId}`);

      general.applyCustomTheme(data);
    } else if (meta.standardThemeId) {
      general.setTheme(meta.standardThemeId);
    }
  } catch {
    // The contest opens in the theme on screen.
  }
};

/** Puts a season contest on the board where it was left (resume load). */
const applySeasonContest = (
  season: ContestSeason,
  copy: DeviceContest,
  contest: Contest | null,
) => whileLoading(() => applySeasonContestNow(season, copy, contest));

const applySeasonContestNow = async (
  season: ContestSeason,
  copy: DeviceContest,
  contest: Contest | null,
) => {
  await applyContestTheme(copy.meta);
  await applyContestSnapshotToStores(
    copy.snapshot,
    contest ?? asContest(copy.id, copy, season),
    false,
    {
      generalInfo: true,
      theme: true,
      setup: true,
      simulation: !!copy.snapshot.simulation,
      simulationLoadOption: SimulationLoadOptions.RESUME,
    },
  );
  if (copy.role === 'main' && !contestHasResult(season, copy.id)) {
    applySeasonSongsToOpenMain(season.countries, copy.meta.year ?? season.year);
  }
  useGeneralStore.getState().setActiveContest(contest);
  markContestSetupClean();
  if (copy.role === 'main')
    set({ mainSongs: copy.snapshot.setup.entrySongs ?? {} });
};

const contestHasResult = (season: ContestSeason, id: string) =>
  !!season.contests.find((c) => c._id === id)?.winner;

/**
 * Opens another contest of the season: saves the open one first (always),
 * then resumes the other exactly where it was left, in its own theme.
 */
export const switchToSeasonContest = async (id: string) => {
  const { season, openContestId, switchingTo } = get();

  if (!season || id === openContestId || switchingTo) return;
  set({ switchingTo: id });
  try {
    if (openContestId && !(await saveOpenSeasonContest())) {
      throw new Error('save_failed');
    }
    const latest = get().season ?? season;
    const { copy, contest } = await loadSeasonContest(latest, id);

    await applySeasonContest(latest, copy, contest);
    const next = { ...latest, openContestId: id };

    set({ openContestId: id, season: next });
    // Where Open on the season's card goes next time.
    await seasonSync.saveSeason(next).catch(() => undefined);
    if (!isLocalId(next._id)) scheduleSeasonFlush();
  } finally {
    set({ switchingTo: null });
  }
};

/* ------------------------------------------------------------------ */
/* Getting in, coming back, leaving                                   */
/* ------------------------------------------------------------------ */

/**
 * Make it a season (spec §4): the open contest becomes the main contest. A
 * saved contest of the fan's turns into it in place (same card, results,
 * links); an unsaved one is saved as the main contest, on the device when
 * signed out or offline.
 */
export const makeItASeason = (name: string): Promise<ContestSeason> =>
  whileLoading(() => makeItASeasonNow(name));

const makeItASeasonNow = async (name: string): Promise<ContestSeason> => {
  // Not uploaded yet: opening the season's own record drops it below.
  const { activeContest, draftLogo } = useGeneralStore.getState();
  const { user } = useAuthStore.getState();
  const snapshot = buildContestSnapshotFromStores() as ContestSnapshot;
  const meta = currentContestMeta();
  const year = meta.year ?? new Date().getFullYear();
  const countries = await initialSeasonCountries(
    currentLineupCodes(snapshot),
    year,
  );
  const owned = !!user && !!activeContest && activeContest.userId === user._id;
  const now = new Date().toISOString();
  let season: ContestSeason;
  let mainCopy: DeviceContest;

  if (user && !isOffline()) {
    season = await seasonApi.create({
      name,
      year,
      ...(meta.kind ? { kind: meta.kind } : {}),
      countries,
      ...(owned
        ? { mainContestId: activeContest._id }
        : { mainContest: contestBody(meta, snapshot) }),
    });
    const main = season.contests.find((c) => c._id === season.mainContestId);
    // In place when it's owned: the same contest, now with its season. A
    // setup changed since its last save is saved with the season's songs
    // below.
    const record = owned
      ? ({
          ...activeContest,
          updatedAt: main?.updatedAt ?? activeContest.updatedAt,
          seasonId: season._id,
          seasonRole: 'main',
        } as Contest)
      : await seasonApi.getContestRecord(season.mainContestId);
    const { contest, draft } = await attachLogo(record, draftLogo);

    mainCopy = {
      id: season.mainContestId,
      seasonId: season._id,
      role: 'main',
      meta: {
        ...meta,
        ...(contest.logoUrl
          ? { logoUrl: contest.logoUrl, logoDisplay: contest.logoDisplay }
          : {}),
      },
      snapshot,
      serverUpdatedAt:
        owned && !draftLogo ? main?.updatedAt : contest.updatedAt,
      pending: false,
      savedAt: now,
    };
    useGeneralStore.getState().setActiveContest(contest);
    // Its upload failed: Edit details still has it.
    useGeneralStore.getState().setDraftLogo(draft);
    queryClient.invalidateQueries({ queryKey: queryKeys.user.contests() });
  } else {
    const id = localId();
    const mainId = localId();

    mainCopy = {
      id: mainId,
      seasonId: id,
      role: 'main',
      meta,
      snapshot,
      pending: true,
      savedAt: now,
    };
    season = {
      _id: id,
      name,
      year,
      isPublic: false,
      ...(meta.kind ? { kind: meta.kind } : {}),
      mainContestId: mainId,
      openContestId: mainId,
      countries,
      createdAt: now,
      updatedAt: now,
      contests: [summaryFromSnapshot(mainId, 'main', meta, snapshot)],
    };
    useGeneralStore.getState().setActiveContest(null);
  }

  await idbSeasonDevice.putContest(mainCopy);
  await idbSeasonDevice.putSeason({
    id: season._id,
    season,
    serverUpdatedAt: isLocalId(season._id) ? undefined : season.updatedAt,
    pending: isLocalId(season._id),
    savedAt: now,
  });
  set({
    season,
    seasonId: season._id,
    openContestId: season.mainContestId,
    lastSavedAt: now,
    status: isLocalId(season._id) ? 'device' : 'saved',
    conflict: null,
  });

  // Every country already has a song: the main contest shows them now,
  // unless it already has a result (its results stay the same).
  if (!useScoreboardStore.getState().winnerCountry) {
    applySeasonSongsToOpenMain(countries, year);
  }
  await saveOpenSeasonContest();

  return season;
};

/** Opens a season at a contest (its card, the quick select). */
export const openSeasonById = async (seasonId: string, contestId?: string) => {
  const current = get();

  if (current.season?._id === seasonId) {
    if (contestId) await switchToSeasonContest(contestId);

    return;
  }
  if (current.season) await leaveSeason();

  let season = (await idbSeasonDevice.getSeason(seasonId))?.season;

  if (!isLocalId(seasonId) && signedIn() && !isOffline()) {
    try {
      const fresh = await seasonApi.get(seasonId);
      const device = await idbSeasonDevice.getSeason(seasonId);

      if (!device?.pending) {
        season = fresh;
        await idbSeasonDevice.putSeason({
          id: seasonId,
          season: fresh,
          serverUpdatedAt: fresh.updatedAt,
          pending: false,
          savedAt: new Date().toISOString(),
        });
      } else if (season) {
        // Keep this device's unsynced record, with the account's tiles.
        season = { ...season, contests: fresh.contests };
      }
    } catch (error) {
      if (!season) throw error;
    }
  }
  if (!season) throw new Error('missing_season');

  const target = contestId ?? season.openContestId ?? season.mainContestId;
  const { copy, contest } = await loadSeasonContest(season, target);

  await applySeasonContest(season, copy, contest);
  set({
    season,
    seasonId: season._id,
    openContestId: target,
    status: isLocalId(season._id) || !signedIn() ? 'device' : 'saved',
    lastSavedAt: copy.savedAt,
    conflict: null,
  });
};

/**
 * Leaves the season saved and hides its row (spec §4: picking another
 * edition or loading another contest). Call before the stores change.
 */
export const leaveSeason = async (options: { save?: boolean } = {}) => {
  if (!get().season) return;
  if (options.save !== false) await saveOpenSeasonContest();
  set({
    season: null,
    seasonId: null,
    openContestId: null,
    switchingTo: null,
    mainSongs: null,
  });
  if (signedIn()) void seasonSync.flush().catch(() => undefined);
};

/** After a reload: the open season comes back from the device copy. */
export const restoreOpenSeason = async () => {
  const { seasonId, season } = get();

  if (!seasonId || season) return;
  const copy = await idbSeasonDevice.getSeason(seasonId);

  if (!copy) {
    set({ seasonId: null, openContestId: null });

    return;
  }
  const main = await idbSeasonDevice.getContest(copy.season.mainContestId);

  set({
    season: copy.season,
    status: isLocalId(seasonId) || !signedIn() ? 'device' : 'saved',
    mainSongs: main?.snapshot.setup.entrySongs ?? {},
  });
};

/* ------------------------------------------------------------------ */
/* Countries and entries                                              */
/* ------------------------------------------------------------------ */

/**
 * A country's entry changed (the season's choice, a national final's
 * winner, a real entry used). The main contest shows it at once when open;
 * a finished main contest keeps its result until it runs again (spec §4).
 */
export const setCountryEntry = async (
  code: string,
  entry: SeasonEntry | undefined,
  source: EntrySource,
) => {
  const { season, openContestId } = get();

  if (!season) return;
  const countries = withCountry(season.countries, code, {
    entry,
    entrySource: source,
  });

  await saveSeasonRecord({ ...season, countries });
  await syncMainContestSongs({ ...season, countries }, openContestId);
};

/** Several countries' entries at once (For every country), one save. */
export const setCountryEntries = async (
  // A missing entry puts back a country that had none (a bulk change's Undo).
  entries: Record<string, { entry?: SeasonEntry; source: EntrySource }>,
) => {
  const { season, openContestId } = get();

  if (!season) return;
  let { countries } = season;

  for (const [code, { entry, source }] of Object.entries(entries)) {
    countries = withCountry(countries, code, { entry, entrySource: source });
  }
  await saveSeasonRecord({ ...season, countries });
  await syncMainContestSongs({ ...season, countries }, openContestId);
};

/** A season contest's snapshot: the device's copy, else the account's. */
export const seasonContestSnapshot = async (
  id: string,
): Promise<ContestSnapshot | null> => {
  const copy = await idbSeasonDevice.getContest(id);

  if (copy) return copy.snapshot;
  if (isLocalId(id) || !signedIn()) return null;
  try {
    return (await seasonApi.getContest(id)).snapshot;
  } catch {
    return null;
  }
};

export const setCountrySelection = async (
  code: string,
  selection: 'internal' | 'national-final',
) => {
  const { season } = get();

  if (!season) return;
  await saveSeasonRecord({
    ...season,
    countries: withCountry(season.countries, code, { selection }),
  });
};

/** The main contest's songs follow the season's entries, unless it already has a result. */
const syncMainContestSongs = async (
  season: ContestSeason,
  openContestId: string | null,
) => {
  if (contestHasResult(season, season.mainContestId)) return;
  if (openContestId === season.mainContestId) {
    applySeasonSongsToOpenMain(season.countries, season.year);
    await saveOpenSeasonContest();

    return;
  }
  const main = await idbSeasonDevice.getContest(season.mainContestId);

  if (!main) return;
  const edition = editionSongsFor(main.meta.year ?? season.year);
  const songs = {
    ...(main.snapshot.setup.entrySongs ?? {}),
    ...mainContestSongs(season.countries, edition),
  };
  const snapshot = {
    ...main.snapshot,
    setup: { ...main.snapshot.setup, entrySongs: songs },
  } as ContestSnapshot;

  await seasonSync.saveContest({ ...main, snapshot });
  set({ mainSongs: songs });
  if (!isLocalId(season._id)) scheduleSeasonFlush();
};

/**
 * Withdraws a country (or brings it back): edits the main contest's
 * lineup. Its national final stays in the season.
 */
export const setCountryWithdrawn = async (code: string, withdrawn: boolean) => {
  const { season, openContestId } = get();

  if (!season) return;
  const previous = season.countries[code];

  await saveSeasonRecord({
    ...season,
    countries: withCountry(season.countries, code, {
      selection: withdrawn
        ? 'withdrawn'
        : previous?.contestId
        ? 'national-final'
        : 'internal',
    }),
  });

  if (openContestId === season.mainContestId) {
    const { eventAssignments, setEventAssignments } =
      useCountriesStore.getState();

    setEventAssignments({
      ...eventAssignments,
      [code]: withdrawn
        ? CountryAssignmentGroup.NOT_PARTICIPATING
        : withdrawnFrom.get(code) ?? CountryAssignmentGroup.TO_BE_DRAWN,
    });
    if (withdrawn && eventAssignments[code])
      withdrawnFrom.set(code, eventAssignments[code]);
    await saveOpenSeasonContest();

    return;
  }

  const main = await idbSeasonDevice.getContest(season.mainContestId);

  if (!main) return;
  const waiting = main.snapshot.setup.toBeDrawn ?? [];

  if (withdrawn && waiting.includes(code)) {
    withdrawnFrom.set(code, CountryAssignmentGroup.TO_BE_DRAWN);
  }
  const toBeDrawn = withdrawn
    ? waiting.filter((c) => c !== code)
    : withdrawnFrom.get(code) === CountryAssignmentGroup.TO_BE_DRAWN &&
      !waiting.includes(code)
    ? [...waiting, code]
    : waiting;
  const stages = main.snapshot.setup.stages.map((stage) => {
    if (withdrawn) {
      if (stage.participants.includes(code)) withdrawnFrom.set(code, stage.id);

      return {
        ...stage,
        participants: stage.participants.filter((c) => c !== code),
      };
    }

    return withdrawnFrom.get(code) === stage.id &&
      !stage.participants.includes(code)
      ? { ...stage, participants: [...stage.participants, code] }
      : stage;
  });

  await seasonSync.saveContest({
    ...main,
    snapshot: {
      ...main.snapshot,
      setup: {
        ...main.snapshot.setup,
        stages,
        ...(toBeDrawn.length > 0 ? { toBeDrawn } : { toBeDrawn: undefined }),
      },
    } as ContestSnapshot,
  });
  if (!isLocalId(season._id)) scheduleSeasonFlush();
};

/** Where a withdrawn country stood, for Undo in this session. */
const withdrawnFrom = new Map<string, string>();

/* ------------------------------------------------------------------ */
/* National finals                                                    */
/* ------------------------------------------------------------------ */

export interface NewNationalFinal {
  countryCode: string;
  meta: SeasonContestMeta;
  snapshot: ContestSnapshot;
}

/**
 * The season once the account has added or removed national finals: its new
 * version, with this device's countries (entries chosen or made up here may
 * not have reached the account yet). Changes this device hadn't sent
 * (`pending`) are still to send, now on top of the account's newer copy.
 */
const keepAccountSeason = async (
  updated: ContestSeason,
  local: Pick<ContestSeason, 'countries' | 'openContestId'>,
  pending: boolean,
) => {
  const merged: ContestSeason = {
    ...updated,
    countries: { ...updated.countries, ...local.countries },
    openContestId: local.openContestId,
  };

  await idbSeasonDevice.putSeason({
    id: merged._id,
    season: merged,
    serverUpdatedAt: updated.updatedAt,
    pending: false,
    savedAt: new Date().toISOString(),
  });
  if (pending) {
    await seasonSync.saveSeason(merged);
    scheduleSeasonFlush(300);
  }
  // A season the fan has left meanwhile isn't opened again.
  if (get().season?._id === merged._id) set({ season: merged });
};

/**
 * Adds national finals, each a new contest in the season (on the device for
 * a device season, else the account's), all of them in one save. Doesn't
 * open any. Resolves to their ids, in the order given.
 */
export const addNationalFinals = async (
  finals: NewNationalFinal[],
): Promise<string[]> => {
  const { season } = get();

  if (!season) throw new Error('no_season');
  const now = new Date().toISOString();
  // The hub stays usable meanwhile: what a save changed since wins.
  const stillOpen = () => get().season?._id === season._id;
  const latest = () => (stillOpen() ? get().season! : season);
  const withFinals = (countries: SeasonCountries, ids: string[]) =>
    finals.reduce(
      (map, { countryCode }, i) =>
        withCountry(map, countryCode, {
          selection: 'national-final',
          contestId: ids[i],
        }),
      countries,
    );

  if (!isLocalId(season._id) && signedIn()) {
    const base = await idbSeasonDevice.getSeason(season._id);
    const updated = await seasonApi.addNationalFinals(season._id, {
      finals: finals.map(({ countryCode, meta, snapshot }) => ({
        countryCode,
        contest: contestBody(meta, snapshot),
      })),
      ...(base?.serverUpdatedAt ? { baseUpdatedAt: base.serverUpdatedAt } : {}),
    });
    const ids = finals.map((f) => updated.countries[f.countryCode].contestId!);

    await Promise.all(
      finals.map(({ meta, snapshot }, i) =>
        idbSeasonDevice.putContest({
          id: ids[i],
          seasonId: season._id,
          role: 'national-final',
          meta,
          snapshot,
          serverUpdatedAt: updated.contests.find((c) => c._id === ids[i])
            ?.updatedAt,
          pending: false,
          savedAt: now,
        }),
      ),
    );
    const { countries, openContestId } = latest();

    await keepAccountSeason(
      updated,
      { countries: withFinals(countries, ids), openContestId },
      !!base?.pending,
    );

    return ids;
  }

  const ids = finals.map(() => localId());

  await Promise.all(
    finals.map(({ meta, snapshot }, i) =>
      idbSeasonDevice.putContest({
        id: ids[i],
        seasonId: season._id,
        role: 'national-final',
        meta,
        snapshot,
        pending: true,
        savedAt: now,
      }),
    ),
  );
  const current = latest();
  const record: ContestSeason = {
    ...current,
    countries: withFinals(current.countries, ids),
    contests: [
      ...current.contests,
      ...finals.map(({ meta, snapshot }, i) =>
        summaryFromSnapshot(ids[i], 'national-final', meta, snapshot),
      ),
    ],
  };

  if (stillOpen()) await saveSeasonRecord(record);
  else await seasonSync.saveSeason(record);

  return ids;
};

/** One national final for a country (`addNationalFinals`); its id. */
export const addNationalFinal = async (
  countryCode: string,
  meta: SeasonContestMeta,
  snapshot: ContestSnapshot,
): Promise<string> =>
  (await addNationalFinals([{ countryCode, meta, snapshot }]))[0];

/**
 * The national final on screen (opened from the library) into a season:
 * an existing one of that year (`seasonId`), else a new season over a
 * fresh Eurovision of that year, made the way Make it a season makes one.
 * The contest goes in as it is now, edits included, and opens there.
 * Resolves to the new national final's id.
 */
export const addOpenContestToSeason = async ({
  countryCode,
  year,
  seasonId,
  newSeasonName,
}: {
  countryCode: string;
  year: number;
  seasonId?: string;
  newSeasonName: (contest: string) => string;
}): Promise<string> => {
  const meta = currentContestMeta();
  const snapshot = buildContestSnapshotFromStores() as ContestSnapshot;

  if (seasonId) {
    await openSeasonById(seasonId);
  } else {
    // Like picking that edition in the picker, then Make it a season. The
    // name goes back to Eurovision too: the national final on screen set
    // its own ("Vidbir"), which setYear keeps.
    const general = useGeneralStore.getState();

    general.setSettings({
      contestName: CONTEST_TYPE_NAMES.esc,
      contestType: 'esc',
    });
    await general.setYear(
      String(year) as Parameters<typeof general.setYear>[0],
    );
    const { applyThemeForContestYear } = await import(
      '@/theme/syncThemeToContest'
    );

    applyThemeForContestYear();
    useScoreboardStore.getState().setEventStages([]);
    const { settings } = useGeneralStore.getState();

    await makeItASeason(
      newSeasonName(`${settings.contestName} ${settings.contestYear}`.trim()),
    );
  }
  const id = await addNationalFinal(countryCode, meta, snapshot);

  await switchToSeasonContest(id);

  return id;
};

/**
 * Takes national finals out of the season (Undo after "Use the library's
 * national finals"), all in one save: their contests are deleted and each
 * country keeps its selection, "Not set up", or goes back to the one given.
 * Never the open contest.
 */
export const removeNationalFinals = async (
  finals: Array<{ id: string; selection?: SeasonSelection }>,
) => {
  const { season, openContestId } = get();

  if (!season) return;
  const wanted = new Map(
    finals.filter((f) => f.id !== openContestId).map((f) => [f.id, f]),
  );
  const ids = Object.values(season.countries).flatMap(({ contestId }) =>
    contestId && wanted.has(contestId) ? [contestId] : [],
  );

  if (ids.length === 0) return;
  const without = (countries: SeasonCountries): SeasonCountries =>
    Object.fromEntries(
      Object.entries(countries).map(([code, country]) => {
        const { contestId, ...rest } = country;
        const final = contestId ? wanted.get(contestId) : undefined;

        return [
          code,
          final
            ? { ...rest, selection: final.selection ?? rest.selection }
            : country,
        ];
      }),
    );
  const deleteCopies = () =>
    Promise.all(
      ids.map((id) => idbSeasonDevice.deleteContest(id).catch(() => undefined)),
    );
  const latest = () =>
    get().season?._id === season._id ? get().season! : season;

  if (!isLocalId(season._id) && signedIn()) {
    const base = await idbSeasonDevice.getSeason(season._id);
    const updated = await seasonApi.removeNationalFinals(season._id, ids);

    await deleteCopies();
    const { countries, openContestId: open } = latest();

    // The account keeps their selection: one put back here is still to send.
    await keepAccountSeason(
      updated,
      { countries: without(countries), openContestId: open },
      !!base?.pending || ids.some((id) => !!wanted.get(id)?.selection),
    );

    return;
  }

  await deleteCopies();
  const current = latest();

  await saveSeasonRecord({
    ...current,
    countries: without(current.countries),
    contests: current.contests.filter((c) => !ids.includes(c._id)),
  });
};

/**
 * Run it again (spec §4, "Entries changed since this result"): the open
 * main contest starts over with the season's entries as they are now. Its
 * old result goes; nothing is rewritten before the fan asks.
 */
export const runMainContestAgain = async () => {
  const { season, openContestId } = get();

  if (!season || openContestId !== season.mainContestId) return;
  useScoreboardStore.setState({
    eventStages: [],
    currentStageId: null,
    votingCountryIndex: 0,
    votingPointsIndex: 0,
    televotingProgress: 0,
    predefinedVotes: {},
    countryPoints: {},
    winnerCountry: null,
    showQualificationResults: false,
    isReplayingSavedVotes: false,
    realShow: null,
  });
  useScoreboardStore.temporal.getState().clear();
  await saveOpenSeasonContest();
  const next = get().season ?? season;

  applySeasonSongsToOpenMain(next.countries, next.year);
  await saveOpenSeasonContest();
  set({ mainSongs: useCountriesStore.getState().contestSongs });
  useCountriesStore.getState().setEventSetupModalOpen(true);
};

/** A season contest's device copy, for the board (stats, Send another entry). */
export const seasonContestCopy = (id: string) => idbSeasonDevice.getContest(id);

/* ------------------------------------------------------------------ */
/* Details, deletion, conflicts, sign-in                              */
/* ------------------------------------------------------------------ */

export const updateSeasonDetails = async (details: {
  name: string;
  year: number;
  description?: string;
}) => {
  const { season } = get();

  if (!season) return;
  await saveSeasonRecord({ ...season, ...details });
};

/**
 * The season's Public / Private (spec §12): the season and all its contests,
 * straight to the account (it needs one and a connection: a device season
 * can't be public). The device copy takes the account's answer.
 */
export const setSeasonVisibility = async (isPublic: boolean) => {
  const { season } = get();

  if (!season || season.isPublic === isPublic) return;
  if (isLocalId(season._id) || !signedIn()) throw new Error('needs_account');
  const device = await idbSeasonDevice.getSeason(season._id);
  const updated = await seasonApi.update(season._id, {
    isPublic,
    ...(device?.serverUpdatedAt
      ? { baseUpdatedAt: device.serverUpdatedAt }
      : {}),
  });
  // This device's own unsynced choices stay; the account has the rest.
  const current = get().season ?? season;
  const next = { ...current, isPublic, updatedAt: updated.updatedAt };

  await idbSeasonDevice.putSeason({
    id: next._id,
    season: next,
    serverUpdatedAt: updated.updatedAt,
    pending: !!device?.pending,
    savedAt: new Date().toISOString(),
  });
  set({ season: next });
  const { activeContest, setActiveContest } = useGeneralStore.getState();

  if (activeContest?.seasonId === season._id) {
    setActiveContest({ ...activeContest, isPublic });
  }
  queryClient.invalidateQueries({ queryKey: queryKeys.user.contests() });
  queryClient.invalidateQueries({ queryKey: queryKeys.user.seasons() });
  queryClient.invalidateQueries({ queryKey: ['public', 'seasons'] });
  queryClient.invalidateQueries({ queryKey: ['public', 'contests'] });
};

/** The songs standing in for national final winners in a fresh copy. */
const standInEntries = async (codes: string[], year: number) => {
  const official = officialSongsFor(year);
  const edition = editionSongsFor(year);
  const missing = codes.filter((code) => !official[code] && !edition[code]);
  const madeUp =
    missing.length > 0
      ? await makeUpNextYearSongs(missing, `copy:${year}:${Date.now()}`)
      : {};

  return Object.fromEntries(
    codes.map((code) => {
      const { entry, source } = seasonEntryFor({
        official: official[code],
        edition: edition[code],
        madeUp: madeUp[code] ?? undefined,
      });

      return [code, { ...(entry ? { entry } : {}), source }];
    }),
  );
};

/**
 * Your own copy of someone's public season (spec §4 Phase 4, §12): their
 * contests are read, copied as a device season of yours (`planSeasonCopy`)
 * and uploaded at once when signed in; then it opens. Resolves to the new
 * season's id and, when the account was full, its limit (the copy stays on
 * the device).
 */
export const copyPublicSeason = async (
  sourceId: string,
  keepResults: boolean,
): Promise<{ seasonId: string; keptOnDevice: boolean; limit?: number }> => {
  const source = await seasonApi.get(sourceId);
  const contests = await Promise.all(
    source.contests.map(async (summary) => {
      const { contest, snapshot } = await seasonApi.getContest(summary._id);

      return {
        id: summary._id,
        role: (summary._id === source.mainContestId
          ? 'main'
          : 'national-final') as SeasonRole,
        meta: {
          name: contest.name,
          description: contest.description,
          year: contest.year,
          hostingCountryCode: contest.hostingCountryCode,
          standardThemeId: contest.standardThemeId,
          themeId: contest.themeId,
          ...(contest.kind ? { kind: contest.kind } : {}),
        },
        snapshot,
      };
    }),
  );
  const resetCodes = Object.entries(source.countries)
    .filter(([, c]) => wonByAFinal(c))
    .map(([code]) => code);
  const plan = planSeasonCopy(
    { season: source, contests },
    {
      keepResults,
      standIns: keepResults
        ? {}
        : await standInEntries(resetCodes, source.year),
      newId: localId,
      now: new Date().toISOString(),
    },
  );

  for (const contest of plan.contests)
    await idbSeasonDevice.putContest(contest);
  await idbSeasonDevice.putSeason({
    id: plan.season._id,
    season: plan.season,
    pending: true,
    savedAt: plan.season.createdAt ?? new Date().toISOString(),
  });

  let seasonId = plan.season._id;
  let limit: number | undefined;
  const upload = signedIn() && !isOffline();

  if (upload) {
    const result = await uploadDeviceSeasons();

    seasonId = result.idMap[seasonId] ?? seasonId;
    if (isLocalId(seasonId)) ({ limit } = result);
  }
  queryClient.invalidateQueries({ queryKey: ['device', 'seasons'] });
  await openSeasonById(seasonId);

  // Signed in, a copy still on the device couldn't reach the account (the
  // season limit, today's contests, a network error): it uploads later.
  return {
    seasonId,
    keptOnDevice: upload && isLocalId(seasonId),
    ...(limit ? { limit } : {}),
  };
};

/**
 * Deletes the season and all its contests; with `keepMain` the main
 * contest stays as a regular contest (open, if it was).
 */
export const deleteSeason = (seasonId: string, keepMain: boolean) =>
  whileLoading(() => deleteSeasonNow(seasonId, keepMain));

const deleteSeasonNow = async (seasonId: string, keepMain: boolean) => {
  const openBefore = get().season?._id === seasonId ? get() : null;

  // A device season's main contest lives only in its device copy: kept, it
  // has to be the contest on screen before the copies go.
  if (
    keepMain &&
    isLocalId(seasonId) &&
    openBefore?.season &&
    openBefore.openContestId !== openBefore.season.mainContestId
  ) {
    await switchToSeasonContest(openBefore.season.mainContestId);
  }
  const open = get().season?._id === seasonId ? get() : null;
  const deviceContests = await idbSeasonDevice.listContests(seasonId);

  if (!isLocalId(seasonId)) {
    await seasonApi.remove(seasonId, keepMain);
    queryClient.invalidateQueries({ queryKey: queryKeys.user.contests() });
    queryClient.invalidateQueries({
      queryKey: queryKeys.user.profileSummary(),
    });
  }
  for (const contest of deviceContests) {
    await idbSeasonDevice.deleteContest(contest.id).catch(() => undefined);
  }
  await idbSeasonDevice.deleteSeason(seasonId).catch(() => undefined);

  if (open) {
    const mainOpen = open.openContestId === open.season?.mainContestId;

    set({ season: null, seasonId: null, openContestId: null, mainSongs: null });
    const { activeContest } = useGeneralStore.getState();

    if (!keepMain || !mainOpen) {
      // Its contests are gone: the setup keeps what's on screen, unsaved.
      useGeneralStore.getState().setActiveContest(null);
    } else if (activeContest) {
      useGeneralStore.getState().setActiveContest({
        ...activeContest,
        seasonId: undefined,
        seasonRole: undefined,
      } as Contest);
    }
  }
  queryClient.invalidateQueries({ queryKey: queryKeys.user.seasons() });
};

/** The fan's answer to "This season changed on another device". */
export const resolveSeasonConflict = async (choice: 'newer' | 'mine') => {
  const { conflict } = get();

  if (!conflict) return;
  if (choice === 'mine') {
    await seasonSync.keepMine(conflict);
  } else {
    const newer = await seasonSync.takeTheirs(conflict);

    await applyNewer(conflict, newer);
  }
  // Another contest may be waiting for the same answer.
  const next = seasonSync.pendingConflicts()[0] ?? null;

  set({ conflict: next, status: next ? 'conflict' : 'saved' });
  if (!next) void flushSeasonNow();
};

const applyNewer = async (
  conflict: SyncConflict,
  newer: Awaited<ReturnType<typeof seasonSync.takeTheirs>>,
) => {
  const { season, openContestId } = get();

  if (!season || !newer) return;
  if (conflict.kind === 'season' && 'season' in newer) {
    set({ season: { ...newer.season, openContestId: season.openContestId } });

    return;
  }
  if (conflict.kind === 'contest' && 'snapshot' in newer) {
    const next = {
      ...season,
      contests: season.contests.map((c) =>
        c._id === newer.id
          ? summaryFromSnapshot(
              newer.id,
              newer.role,
              newer.meta,
              newer.snapshot,
              {
                ...c,
                updatedAt: newer.serverUpdatedAt,
              },
            )
          : c,
      ),
    };

    set({ season: next });
    if (openContestId === newer.id) {
      await applySeasonContest(next, newer, null);
      if (signedIn() && !isLocalId(newer.id)) {
        useGeneralStore
          .getState()
          .setActiveContest(await seasonApi.getContestRecord(newer.id));
      }
    }
  }
};

/**
 * After sign-in: device seasons upload on their own. The open one switches
 * to its account ids.
 */
export const uploadDeviceSeasons = () =>
  whileLoading(() => uploadDeviceSeasonsNow());

const uploadDeviceSeasonsNow = async () => {
  const result = await seasonSync.uploadDeviceSeasons();
  const { season, openContestId } = get();

  if (season && result.idMap[season._id]) {
    const copy = await idbSeasonDevice.getSeason(result.idMap[season._id]);
    const contestId = openContestId ? result.idMap[openContestId] : null;

    if (copy) {
      set({
        season: copy.season,
        seasonId: copy.id,
        openContestId: contestId ?? copy.season.mainContestId,
        status: 'saved',
      });
      if (contestId) {
        try {
          useGeneralStore
            .getState()
            .setActiveContest(await seasonApi.getContestRecord(contestId));
          markContestSetupClean();
        } catch {
          // Its card shows "Saved" from the device until the next load.
        }
      }
    }
  }
  if (result.uploaded > 0) {
    queryClient.invalidateQueries({ queryKey: queryKeys.user.contests() });
    queryClient.invalidateQueries({ queryKey: queryKeys.user.seasons() });
  }

  return result;
};

/** A summary for a contest the API returned (used by the board after Quick result). */
export { toContestSummary };
