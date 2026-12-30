import { enterDrawMode } from '@/components/setup/allocation-draw/drawMode';
import { useDrawUiStore } from '@/components/setup/allocation-draw/drawUiStore';
import { forgetDefaultVoters } from '@/components/setup/post-setup/defaultStageVoters';
import type { DraftLogo } from '@/contestLogo/model';
import { historicalNamesFor } from '@/data/countries/entryOverrides';
import type { ContestSongs } from '@/data/countries/entrySongs';
import { leaveRealSetup } from '@/realSetup/leaveRealSetup';
import { useAllocationDrawStore } from '@/state/allocationDrawStore';
import { CountryOdds, useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import type { NextYearPlan } from '@/state/nextYear/planNextYear';
import { useScoreboardStore } from '@/state/scoreboardStore';

interface ApplyNextYearArgs {
  plan: NextYearPlan;
  year: string;
  hostingCountryCode: string;
  /** Open the allocation draw window over the setup. */
  openDraw: boolean;
  /** "New songs": the participants' new odds (`drawNewSongOdds`). */
  odds?: CountryOdds;
  /**
   * The participants' artists and songs next year: made up with New songs,
   * this year's otherwise (`state/contestSongs.ts`).
   */
  songs: ContestSongs;
  /** "Use last year's logo"; next year starts without one otherwise. */
  logo?: DraftLogo | null;
}

/**
 * Turns the finished contest into next year's: the planned line-up, draw
 * mode with the semi-finalists waiting, the new year and host, and an open
 * contest that isn't saved yet (Save must create next year's contest, not
 * overwrite this one). Leaving the show opens the setup.
 */
export const applyNextYear = ({
  plan,
  year,
  hostingCountryCode,
  openDraw,
  odds,
  songs,
  logo = null,
}: ApplyNextYearArgs): void => {
  const draw = useAllocationDrawStore.getState();
  const { eventAssignments: before, setEventAssignments } =
    useCountriesStore.getState();

  // Voters the stage setups kept that were only this show's defaults (its
  // entries, its participants) follow next year's line-up instead. Read
  // before the assignments change: the defaults are this year's.
  {
    const { configuredEventStages, setConfiguredEventStages } =
      useCountriesStore.getState();
    const forgotten = forgetDefaultVoters(
      configuredEventStages,
      useScoreboardStore.getState().eventStages,
    );

    if (forgotten.some((stage, i) => stage !== configuredEventStages[i])) {
      setConfiguredEventStages(forgotten);
    }
  }
  leaveRealSetup();

  // "Votes in" pins belong to pre-qualified countries: the old host isn't
  // one any more and the new ones start on Drawn.
  Object.keys(plan.assignments).forEach((code) => {
    if (plan.assignments[code] !== before[code]) draw.setVotesIn(code, null);
  });
  setEventAssignments(plan.assignments);

  if (odds) {
    const {
      setBulkCountryOdds,
      configuredEventStages,
      setConfiguredEventStages,
    } = useCountriesStore.getState();

    setBulkCountryOdds(odds);
    // A stage's own odds belonged to this year's songs too.
    if (configuredEventStages.some((stage) => stage.overrides?.odds)) {
      setConfiguredEventStages(
        configuredEventStages.map((stage) =>
          stage.overrides?.odds
            ? { ...stage, overrides: { ...stage.overrides, odds: undefined } }
            : stage,
        ),
      );
    }
  }

  // Before the year moves on: the songs are the contest's own from now.
  useCountriesStore.getState().setContestSongs(songs);

  if (plan.usesDraw && plan.waitingCount > 0) {
    draw.clearWaitingFrom();
    draw.rememberWaitingFrom(plan.waitingFrom);
    enterDrawMode(false);
  }

  // The same contest a year on: historical names follow the year (North
  // Macedonia from 2019); the user's own names stay.
  const { contestYear: fromYear, useHistoricalNames } =
    useGeneralStore.getState().settings;

  if (useHistoricalNames) {
    useCountriesStore
      .getState()
      .swapHistoricalNames(
        historicalNamesFor(Number(fromYear)),
        historicalNamesFor(Number(year)),
      );
  }

  useGeneralStore.setState((state) => ({
    settings: {
      ...state.settings,
      contestYear: year,
      hostingCountryCode,
      contestDescription: '',
    },
    activeContest: null,
    loadedContestFingerprint: null,
    draftLogo: logo,
  }));

  useScoreboardStore.getState().leaveEvent();

  if (openDraw && plan.usesDraw && plan.waitingCount > 0) {
    useDrawUiStore.getState().setWindowOpen(true);
  }
};
