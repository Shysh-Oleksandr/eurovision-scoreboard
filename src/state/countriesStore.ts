import { create } from 'zustand';

import { devtools, persist } from 'zustand/middleware';

import { Year } from '../config';
import { ALL_COUNTRIES } from '../data/countries/common-countries';
import {
  BaseCountry,
  CountriesPreset,
  CountryAssignmentGroup,
  EventStage,
  Juror,
  LineupVoter,
  RealSetup,
  StageId,
  StageVotingMode,
  VotingCountry,
} from '../models';

import { useAllocationDrawStore } from './allocationDrawStore';
import deepMerge from './deepMerge';
import { useGeneralStore } from './generalStore';
import { redrawShowCopies, type ShowCopies } from './redrawShowCopies';
import { useScoreboardStore } from './scoreboardStore';

import type { ContestType } from '@/data/contestTypes';
import { RestOfWorld } from '@/data/countries';
import { buildCountriesUrl } from '@/data/countries/countriesDataUrl';
import {
  applyEntryOverride,
  changedEntryOverrideCodes,
  EntryOverrides,
  freshEntryOverrides,
  normalizeEntryOverride,
  reapplyEntryOverridesToStages,
  rebaseHistoricalNames,
  sanitizeEntryOverrides,
  withEntryOverrides,
} from '@/data/countries/entryOverrides';
import {
  ContestSongs,
  EntrySongs,
  LineupSongs,
  NO_LINEUP_SONGS,
  sanitizeContestSongs,
  splitLineupSongs,
} from '@/data/countries/entrySongs';
import { cleanJurors } from '@/state/jurors';
import { safeLocalStorage } from '@/state/safeLocalStorage';
import {
  getVoterIndex,
  readBallotChannel,
} from '@/state/scoreboard/ballotRound';
import { clampJurySize } from '@/state/scoreboard/jurySize';
import {
  filterVotersByChannel,
  getEffectiveVoterChannels,
  getStagePhaseChannel,
  VoteChannel,
} from '@/state/scoreboard/voterChannels';
import { isCustomEntryCode } from '@/theme/hosting';

export type CountryOdds = Record<
  string,
  { juryOdds?: number; televoteOdds?: number }
>;

/**
 * Builds an odds map for `countries` from the selected year's JSON defaults
 * (falling back to 50/50 when a country isn't in the year list). Shared by the
 * store's `loadYearOdds` and the per-stage odds-override draft's "Load year data".
 */
export const resolveYearOddsFor = (
  countries: BaseCountry[],
  allCountriesForYear: BaseCountry[],
): CountryOdds => {
  const yearOdds: CountryOdds = {};

  countries.forEach((country) => {
    const yearCountryData = allCountriesForYear.find(
      (c) => c.code === country.code,
    );

    yearOdds[country.code] = {
      juryOdds: yearCountryData?.juryOdds ?? 50,
      televoteOdds: yearCountryData?.televoteOdds ?? 50,
    };
  });

  return yearOdds;
};

export interface StageVotingCountriesOptions {
  fromScoreboard?: boolean;
  channel?: VoteChannel | 'all';
}

interface CountriesState {
  // State
  allCountriesForYear: BaseCountry[]; // All countries from the selected year, both qualified and not qualified
  eventSetupModalOpen: boolean;
  predefModalOpen: boolean;
  currentSetupStageType: 'initial' | 'next';
  postSetupModalOpen: boolean;
  customCountries: BaseCountry[];
  eventAssignments: Record<string, string>; // countryCode -> stageId | NOT_PARTICIPATING
  configuredEventStages: EventStage[];
  countryOdds: CountryOdds;
  semiFinalVotingMode: StageVotingMode;
  /**
   * This contest's own names and flags for standard countries
   * (`data/countries/entryOverrides.ts`). `getAllCountries` and the voter
   * lists apply them; saved with the contest.
   */
  entryOverrides: EntryOverrides;
  /**
   * The artists and songs in the lineup file `allCountriesForYear` came
   * from, and its year (`data/countries/entrySongs.ts`: shown only while
   * the contest is that year's). Not persisted: refetched with the lineup.
   */
  lineupSongs: LineupSongs;
  /**
   * The countries that voted in the lineup file's edition without an entry,
   * and its year: they vote by default only while the contest is that
   * year's (`getDefaultStageVoters`). Not persisted, like `lineupSongs`.
   */
  lineupVoters: { year: string; voters: LineupVoter[] };
  /**
   * How the lineup file's edition was really set up, and its year
   * (docs/first-visit.md §1). Not persisted, like `lineupSongs`.
   */
  lineupReal: { year: string; setup: RealSetup | null };
  /**
   * The contest starts from the edition's real setup: what the fan hasn't
   * set (voters, the final's running order) follows it. Saved with the
   * contest as `setup.realSetup`; Next year drops it.
   */
  usesRealSetup: boolean;
  /**
   * Started empty, from no edition (`firstVisit/startFromScratch.ts`): it
   * is saved without a base year, so it counts for none.
   */
  isFromScratch: boolean;
  /**
   * The contest's own artists and songs (`ContestSongs`: only what differs
   * from the lineup's). Saved with the contest, reset by a new edition.
   */
  contestSongs: ContestSongs;
  /**
   * How many jurors each jury has in the stats' Voting data
   * (`docs/voting-data.md`); undefined is the default for the contest's
   * year. Saved with the contest, reset by a new edition.
   */
  jurySize?: number;
  /**
   * The contest's jurors (`docs/jurors.md`): voters that aren't countries,
   * picked by code in the stages' voter lists. Saved with the contest as
   * `setup.jurors`, reset by a new edition.
   */
  jurors: Juror[];

  // Actions
  setEventSetupModalOpen: (open: boolean) => void;
  setPredefModalOpen: (open: boolean) => void;
  setCurrentSetupStageType: (type: 'initial' | 'next') => void;
  setPostSetupModalOpen: (open: boolean) => void;
  getInitialVotingCountries: (stageId?: string) => VotingCountry[];
  /**
   * Voters of a stage filtered to a vote channel. `channel` defaults to the
   * stage's current phase (jury / televote / combined); pass `'all'` for the
   * raw list. `fromScoreboard: false` reads the configured (setup) stage.
   */
  getStageVotingCountries: (
    stageId?: string,
    options?: StageVotingCountriesOptions,
  ) => VotingCountry[];
  getContestParticipants: () => BaseCountry[];
  getVotingCountry: () => VotingCountry | undefined;
  getVotingCountriesLength: () => number;
  updateCountriesForYear: (year: Year) => Promise<void>;
  setInitialCountriesForYear: (
    year: Year,
    options?: { force?: boolean; contestType?: ContestType },
  ) => Promise<void>;
  /**
   * Every country as this contest shows it: the standard ones with the
   * contest's entry overrides applied, then the custom entries.
   */
  getAllCountries: (includeCustomCountries?: boolean) => BaseCountry[];
  /**
   * The same list with the built-in names and flags, for surfaces that span
   * contests (stats, leaderboards, the profile, relations, flag pickers).
   */
  getCanonicalCountries: (includeCustomCountries?: boolean) => BaseCountry[];
  /**
   * Gives a standard country its own name and/or flag in this contest, or
   * (null, or nothing that differs) shows it as it ships again. Every copy
   * already made (setup voters, the running show, its undo history) is
   * redrawn.
   */
  setEntryOverride: (
    code: string,
    override: { name?: string; flag?: string } | null,
  ) => void;
  /** Replaces the contest's songs (the songs editor, a loaded contest, Next year). */
  setContestSongs: (songs: ContestSongs) => void;
  /** undefined (or an invalid size) means the default. */
  setJurySize: (size: number | undefined) => void;
  /** Replaces the contest's jurors (a loaded contest; edits go through `contestJurors.ts`). */
  setJurors: (jurors: Juror[]) => void;
  /** Swaps the whole map (a loaded contest, a new edition) and redraws the copies. */
  replaceEntryOverrides: (overrides: EntryOverrides) => void;
  /**
   * Moves the contest from one set of historical names to another
   * (`rebaseHistoricalNames`): the setting switched, Next year crossing a
   * rename. The user's own names and every flag stay.
   */
  swapHistoricalNames: (from: EntryOverrides, to: EntryOverrides) => void;
  setEventAssignments: (assignments: Record<string, string>) => void;
  setConfiguredEventStages: (stages: EventStage[]) => void;
  updateCountryOdds: (
    countryCode: string,
    odds: { juryOdds?: number; televoteOdds?: number },
  ) => void;
  setBulkCountryOdds: (
    odds: Record<string, { juryOdds?: number; televoteOdds?: number }>,
    replace?: boolean,
  ) => void;
  loadYearOdds: (countries: BaseCountry[]) => void;
}

/** The standard countries with one overrides map applied, kept while the map is. */
let overriddenStandard: {
  overrides: EntryOverrides;
  countries: BaseCountry[];
} | null = null;

const standardCountriesFor = (overrides: EntryOverrides): BaseCountry[] => {
  if (overriddenStandard?.overrides !== overrides) {
    overriddenStandard = {
      overrides,
      countries: withEntryOverrides(ALL_COUNTRIES, overrides),
    };
  }

  return overriddenStandard.countries;
};

/** Redraws the running show's copies of the countries whose override changed. */
const redrawSimulationCopies = (
  previous: EntryOverrides,
  next: EntryOverrides,
) =>
  redrawShowCopies(<S extends ShowCopies>(state: S): S => {
    const eventStages = state.eventStages
      ? reapplyEntryOverridesToStages(state.eventStages, previous, next)
      : state.eventStages;
    const winnerCountry = state.winnerCountry
      ? applyEntryOverride(
          state.winnerCountry,
          next[state.winnerCountry.code],
          previous[state.winnerCountry.code],
        )
      : state.winnerCountry;

    return eventStages === state.eventStages &&
      winnerCountry === state.winnerCountry
      ? state
      : { ...state, eventStages, winnerCountry };
  });

export const useCountriesStore = create<CountriesState>()(
  devtools(
    persist(
      (set, get) => {
        const redrawEntryCopies = (
          previous: EntryOverrides,
          next: EntryOverrides,
        ) => {
          if (changedEntryOverrideCodes(previous, next).length === 0) return;

          set((state) => ({
            configuredEventStages: reapplyEntryOverridesToStages(
              state.configuredEventStages,
              previous,
              next,
            ),
          }));
          redrawSimulationCopies(previous, next);
        };

        // Helpers (internal to store factory)
        // The songs come out of the countries (`splitLineupSongs`).
        const parseCountriesJson = (
          json: unknown,
        ): CountriesPreset & { songs: EntrySongs } => {
          const preset = (
            Array.isArray(json) ? { countries: json } : json
          ) as CountriesPreset;
          const { countries, songs } = splitLineupSongs(preset.countries);

          return {
            semiFinalVotingMode: preset.semiFinalVotingMode,
            realSetup: preset.realSetup,
            voters: preset.voters,
            // A country's second song (1956) is an entry of the contest's own.
            countries: countries.map((country) =>
              isCustomEntryCode(country.code)
                ? { ...country, isImported: true }
                : country,
            ),
            songs,
          };
        };

        const loadCountriesByPreset = async (
          year: Year,
          contestType: ContestType,
        ): Promise<CountriesPreset & { songs: EntrySongs }> => {
          const url = buildCountriesUrl(year, contestType);

          const toAbsolute = (path: string) => {
            if (typeof window !== 'undefined') return path;
            const baseEnv =
              process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

            try {
              return new URL(path, baseEnv).toString();
            } catch {
              return `${baseEnv}${path}`;
            }
          };

          const res = await fetch(toAbsolute(url), { cache: 'force-cache' });

          if (res.ok) return parseCountriesJson(await res.json());

          if (contestType === 'jesc' && res.status === 404) {
            const escRes = await fetch(
              toAbsolute(buildCountriesUrl(year, 'esc')),
              {
                cache: 'force-cache',
              },
            );

            // Eurovision's lineup stands in; its songs and voters don't.
            if (escRes.ok) {
              return {
                ...parseCountriesJson(await escRes.json()),
                songs: {},
                voters: [],
                realSetup: undefined,
              };
            }
          }

          throw new Error(
            `Failed to load countries JSON for ${year} (${contestType.toUpperCase()})`,
          );
        };

        return {
          // Initial state
          allCountriesForYear: [],
          eventSetupModalOpen: true,
          predefModalOpen: false,
          postSetupModalOpen: false,
          customCountries: [],
          eventAssignments: {},
          configuredEventStages: [],
          countryOdds: {},
          semiFinalVotingMode: StageVotingMode.TELEVOTE_ONLY,
          currentSetupStageType: 'initial',
          entryOverrides: {},
          lineupSongs: NO_LINEUP_SONGS,
          lineupVoters: { year: '', voters: [] },
          lineupReal: { year: '', setup: null },
          usesRealSetup: false,
          isFromScratch: false,
          contestSongs: {},
          jurySize: undefined,
          jurors: [],
          // Actions
          setEventSetupModalOpen: (open: boolean) => {
            set({
              eventSetupModalOpen: open,
            });
          },
          setPredefModalOpen: (open: boolean) => {
            set({
              predefModalOpen: open,
            });
          },
          setCurrentSetupStageType: (type: 'initial' | 'next') => {
            set({
              currentSetupStageType: type,
            });
          },
          setPostSetupModalOpen: (open: boolean) => {
            set({
              postSetupModalOpen: open,
            });
          },

          getInitialVotingCountries: (stageId?: string | StageId) => {
            const { allCountriesForYear, lineupVoters } = get();
            const {
              year,
              settings: { contestType },
            } = useGeneralStore.getState();

            // A country with two songs votes once.
            const allCountriesForYearCopy: BaseCountry[] = [
              ...allCountriesForYear.filter((c) => !isCustomEntryCode(c.code)),
              ...lineupVoters.voters,
            ];

            let initialVotingCountries: VotingCountry[] = [];

            const stageKey = stageId ?? StageId.GF.toUpperCase();

            if (stageKey.toUpperCase() !== StageId.GF.toUpperCase()) {
              // In a semi-final, only participating countries and a few AQs are voting.
              allCountriesForYearCopy.forEach((c) => {
                const isSemiFinalGroup =
                  c.semiFinalGroup?.toLowerCase() ===
                  String(stageKey).toLowerCase();

                const isAQSemiFinalGroup =
                  c.aqSemiFinalGroup?.toLowerCase() ===
                  String(stageKey).toLowerCase();

                if (isSemiFinalGroup || isAQSemiFinalGroup) {
                  initialVotingCountries.push(c);
                }
              });
            } else {
              // In the Grand Final, all selected countries for the event can vote.
              initialVotingCountries = allCountriesForYearCopy.sort(
                (a, b) =>
                  (a.spokespersonOrder ?? 0) - (b.spokespersonOrder ?? 0),
              );
            }

            // Junior Eurovision has no Rest of the World vote
            const shouldAddRestOfWorld =
              contestType !== 'jesc' && Number(year) >= 2023;

            if (
              RestOfWorld &&
              shouldAddRestOfWorld &&
              !initialVotingCountries.some((c) => c.code === 'WW')
            ) {
              initialVotingCountries.push({
                code: RestOfWorld.code,
                name: RestOfWorld.name,
              });
            }

            const { entryOverrides } = get();

            return initialVotingCountries.map((c) =>
              applyEntryOverride(
                {
                  code: c.code,
                  name: c.name,
                  ...(c.flag ? { flag: c.flag } : {}),
                } as VotingCountry,
                entryOverrides[c.code],
              ),
            );
          },

          getStageVotingCountries: (
            stageId?: string,
            {
              fromScoreboard = true,
              channel,
            }: StageVotingCountriesOptions = {},
          ) => {
            const { configuredEventStages } = get();
            const { eventStages, currentStageId, predefinedVotes } =
              useScoreboardStore.getState();

            const relevantStageId = stageId ?? currentStageId;

            const configuredEventStage = configuredEventStages.find(
              (stage) => stage.id === relevantStageId,
            );
            const relevantStage = fromScoreboard
              ? eventStages.find((stage) => stage.id === relevantStageId) ||
                configuredEventStage
              : configuredEventStage;

            if (!relevantStage) {
              return [];
            }

            const resolvedChannel =
              channel ?? getStagePhaseChannel(relevantStage);
            // The round on the board: whose turn it is goes by these.
            const isTelevoteRound =
              !channel &&
              relevantStageId === currentStageId &&
              readBallotChannel() === 'televote';
            const voters = filterVotersByChannel(
              relevantStage.votingCountries || [],
              resolvedChannel,
              getEffectiveVoterChannels(relevantStage),
            );

            // A combined stage calls only voters with a ballot: a contest
            // saved before every voter gave one (the Rest of the World)
            // would otherwise stall on them (docs/combined-voting.md).
            // The televote country by country does the same.
            const votes = predefinedVotes?.[relevantStage.id];
            const ballots =
              resolvedChannel === 'combined'
                ? votes?.combined
                : isTelevoteRound
                ? votes?.televote
                : undefined;

            if (!ballots || Object.keys(ballots).length === 0) return voters;

            return voters.filter(
              (voter) => (ballots[voter.code]?.length ?? 0) > 0,
            );
          },

          getVotingCountry: () => {
            const { getStageVotingCountries } = get();

            const state = useScoreboardStore.getState();
            const currentStage = state.getCurrentStage();

            // Nobody's turn once the stage is over. The index can still point
            // at an entry: a stage without a televote ends on its number of
            // voters, and Eurovision 1956 has 7 voters for 14 entries.
            if (currentStage?.isOver) return undefined;

            const channel = readBallotChannel(state);

            return channel
              ? getStageVotingCountries()[getVoterIndex(state, channel)]
              : currentStage?.countries[state.votingCountryIndex];
          },

          getVotingCountriesLength: () => {
            return get().getStageVotingCountries().length;
          },

          getContestParticipants: () => {
            const { getAllCountries, eventAssignments } = get();
            const participants: BaseCountry[] = [];

            getAllCountries().forEach((country) => {
              const assignedGroup = eventAssignments[country.code];

              const participatesSomewhere =
                assignedGroup &&
                assignedGroup !== CountryAssignmentGroup.NOT_PARTICIPATING;

              if (participatesSomewhere) {
                participants.push(country);
              }
            });

            return participants;
          },

          updateCountriesForYear: async (year: Year) => {
            const { settings } = useGeneralStore.getState();
            const preset = await loadCountriesByPreset(
              year,
              settings.contestType,
            );

            const initialOdds: Record<
              string,
              { juryOdds?: number; televoteOdds?: number }
            > = {};

            preset.countries.forEach((country) => {
              initialOdds[country.code] = {
                juryOdds: country.juryOdds ?? 50,
                televoteOdds: country.televoteOdds ?? 50,
              };
            });

            // The last contest's own entries go, this edition's come
            // (docs/adding-contest-editions.md, "Older editions").
            const ownEntries = preset.countries.filter((c) =>
              isCustomEntryCode(c.code),
            );

            useGeneralStore.getState().setImportedCustomEntries(ownEntries);

            set({
              allCountriesForYear: preset.countries,
              customCountries: [
                ...get().customCountries.filter((c) => !c.isImported),
                ...ownEntries,
              ],
              lineupSongs: { year, songs: preset.songs },
              lineupVoters: { year, voters: preset.voters ?? [] },
              lineupReal: { year, setup: preset.realSetup ?? null },
              usesRealSetup: !!preset.realSetup,
              isFromScratch: false,
              // A new edition sings its own songs.
              contestSongs: {},
              // ...and starts on the default jury size, with no jurors but
              // the real show's (Junior's Kids Jury).
              jurySize: undefined,
              jurors: preset.realSetup?.jurors ?? [],
              semiFinalVotingMode:
                preset.semiFinalVotingMode ?? StageVotingMode.TELEVOTE_ONLY,
              configuredEventStages: [],
              eventAssignments: {},
              countryOdds: initialOdds,
            });
            // Names and flags belong to the line-up: a new edition starts
            // from its own (historical names, then the account's defaults).
            const { useHistoricalNames, defaultEntryOverrides } =
              useGeneralStore.getState().settings;

            get().replaceEntryOverrides(
              freshEntryOverrides({
                year: Number(year),
                historicalNames: useHistoricalNames,
                defaults: defaultEntryOverrides,
              }),
            );
            // A new line-up has no draw state (waiting countries, pins, chips).
            useAllocationDrawStore.getState().reset();
          },

          loadYearOdds: (countries: BaseCountry[]) => {
            const yearOdds = resolveYearOddsFor(
              countries,
              get().allCountriesForYear,
            );

            set((state) => ({
              countryOdds: {
                ...state.countryOdds,
                ...yearOdds,
              },
            }));
          },

          setInitialCountriesForYear: async (
            year: Year,
            options?: { force?: boolean; contestType?: ContestType },
          ) => {
            const { force = false, contestType = 'esc' } = options || {};

            if (!force && get().allCountriesForYear.length > 0) return;

            const preset = await loadCountriesByPreset(year, contestType);

            let initialOdds: Record<
              string,
              { juryOdds?: number; televoteOdds?: number }
            > = get().countryOdds;
            const shouldLoadOdds = Object.keys(initialOdds).length === 0;

            if (shouldLoadOdds) {
              initialOdds = {};

              preset.countries.forEach((country) => {
                initialOdds[country.code] = {
                  juryOdds: country.juryOdds ?? 50,
                  televoteOdds: country.televoteOdds ?? 50,
                };
              });
            }

            set({
              allCountriesForYear: preset.countries,
              lineupSongs: { year, songs: preset.songs },
              lineupVoters: { year, voters: preset.voters ?? [] },
              lineupReal: { year, setup: preset.realSetup ?? null },
              // A setup that has no stages yet is a new edition's; one that
              // was there before keeps what it started from.
              usesRealSetup:
                get().configuredEventStages.length === 0
                  ? !!preset.realSetup
                  : get().usesRealSetup,
              semiFinalVotingMode:
                preset.semiFinalVotingMode ?? StageVotingMode.TELEVOTE_ONLY,
              countryOdds: initialOdds,
            });
          },

          getAllCountries: (includeCustomCountries = true) => {
            const { customCountries, entryOverrides } = get();
            const standard = standardCountriesFor(entryOverrides);

            return includeCustomCountries
              ? [...standard, ...customCountries]
              : standard;
          },

          getCanonicalCountries: (includeCustomCountries = true) => {
            const { customCountries } = get();

            return includeCustomCountries
              ? [...ALL_COUNTRIES, ...customCountries]
              : ALL_COUNTRIES;
          },

          setContestSongs: (songs) => {
            set({ contestSongs: songs });
          },

          setJurySize: (size) => {
            set({ jurySize: clampJurySize(size) });
          },

          setJurors: (jurors) => {
            set({ jurors });
          },

          setEntryOverride: (code, override) => {
            const previous = get().entryOverrides;
            const normalized = normalizeEntryOverride(code, override);
            const next = { ...previous };

            if (normalized) next[code] = normalized;
            else delete next[code];

            if (changedEntryOverrideCodes(previous, next).length === 0) return;

            set({ entryOverrides: next });
            redrawEntryCopies(previous, next);
          },

          swapHistoricalNames: (from, to) => {
            get().replaceEntryOverrides(
              rebaseHistoricalNames(get().entryOverrides, from, to),
            );
          },

          replaceEntryOverrides: (overrides) => {
            const previous = get().entryOverrides;

            if (changedEntryOverrideCodes(previous, overrides).length === 0) {
              return;
            }

            set({ entryOverrides: overrides });
            redrawEntryCopies(previous, overrides);
          },

          setEventAssignments: (assignments) => {
            set({ eventAssignments: assignments });
          },

          setConfiguredEventStages: (stages) => {
            set({ configuredEventStages: stages });
          },

          updateCountryOdds: (countryCode, odds) => {
            set((state) => ({
              countryOdds: {
                ...state.countryOdds,
                [countryCode]: {
                  ...state.countryOdds[countryCode],
                  ...odds,
                },
              },
            }));
          },

          setBulkCountryOdds: (odds, replace = false) => {
            set((state) => ({
              // `replace` fully swaps the odds map (used on contest load so stale
              // odds — e.g. custom entries from a previously loaded contest — are
              // cleared). Default merges, as the settings panel expects.
              countryOdds: replace
                ? { ...odds }
                : { ...state.countryOdds, ...odds },
            }));
          },
        };
      },
      {
        name: 'countries-storage',
        storage: safeLocalStorage(),
        partialize: (state) => ({
          eventSetupModalOpen: state.eventSetupModalOpen,
          eventAssignments: state.eventAssignments,
          configuredEventStages: state.configuredEventStages,
          countryOdds: state.countryOdds,
          // Line-ups store codes; an offline launch can't fetch the user's
          // custom entries, so keep their names and flags here
          // (SyncCustomEntries replaces them once the account's list loads).
          customCountries: state.customCountries,
          entryOverrides: state.entryOverrides,
          contestSongs: state.contestSongs,
          jurySize: state.jurySize,
          jurors: state.jurors,
          usesRealSetup: state.usesRealSetup,
          isFromScratch: state.isFromScratch,
        }),
        merge: (persistedState, currentState) => {
          const m = deepMerge(currentState, persistedState);

          return {
            ...m,
            entryOverrides: sanitizeEntryOverrides(
              (persistedState as Partial<CountriesState> | undefined)
                ?.entryOverrides,
            ),
            contestSongs: sanitizeContestSongs(
              (persistedState as Partial<CountriesState> | undefined)
                ?.contestSongs,
            ),
            jurySize: clampJurySize(
              (persistedState as Partial<CountriesState> | undefined)?.jurySize,
            ),
            jurors: cleanJurors(
              (persistedState as Partial<CountriesState> | undefined)?.jurors,
            ),
          };
        },
      },
    ),
    {
      name: 'countries-store',
      enabled: process.env.NODE_ENV === 'development',
    },
  ),
);
