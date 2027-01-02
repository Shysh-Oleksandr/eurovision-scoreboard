import isDeepEqual from 'fast-deep-equal';
import { StateCreator } from 'zustand';

import { EventStage, VotingCountry } from '../../models';
import { useCountriesStore } from '../countriesStore';
import { useGeneralStore } from '../generalStore';

import { deriveCombined, hasHalves, stageCombineBy } from './combinedBallot';
import { resolveDiaspora } from './diaspora';
import { DRAW_TRIES, rankingPoints, settlesQualifiers } from './pickedDraw';
import {
  ResolvedPointsSystem,
  resolveStageOdds,
  resolveStagePickQualifiers,
  resolveStagePointsSystem,
} from './stageOverrides';
import { TypedTelevoteByStage, withTypedTelevote } from './typedTelevote';
import {
  CountryPoints,
  ManualShareTotalsRow,
  ScoreboardState,
  StageVotes,
  Vote,
} from './types';
import { getEffectiveVoterChannels } from './voterChannels';
import { createRestDrawer, predefineStageVotes } from './votesPredefinition';

/** Each entry's jury, televote and combined points in a stage's votes. */
export const tallyCountryPoints = (
  stage: EventStage,
  votes: Partial<StageVotes>,
): Record<string, CountryPoints> => {
  const countryPoints: Record<string, CountryPoints> = {};

  stage.countries.forEach((country) => {
    countryPoints[country.code] = {
      juryPoints: 0,
      televotePoints: 0,
      combinedPoints: 0,
    };
  });

  const add = (
    ballots: Record<string, Vote[]> | undefined,
    field: keyof CountryPoints,
  ) =>
    Object.values(ballots ?? {}).forEach((ballot) =>
      ballot.forEach((vote) => {
        const entry = countryPoints[vote.countryCode];

        if (entry) entry[field] += vote.points;
      }),
    );

  add(votes.jury, 'juryPoints');
  add(votes.televote, 'televotePoints');
  add(votes.combined, 'combinedPoints');

  return countryPoints;
};

/**
 * Draws a stage's votes with the vote engine: the stage's odds and points
 * (its own overrides, else Settings'), the diaspora setting, and its voters
 * (every channel: the engine sorts them itself).
 */
export const drawStageVotes = (
  stage: EventStage,
  votingCountries: VotingCountry[] = stage.votingCountries ?? [],
): Partial<StageVotes> => {
  const { countryOdds: globalCountryOdds } = useCountriesStore.getState();
  const generalState = useGeneralStore.getState();
  const { diaspora } = generalState.settings;

  const { countryOdds, randomnessLevel, pointsSpread } = resolveStageOdds(
    stage,
    {
      countryOdds: globalCountryOdds,
      randomnessLevel: generalState.settings.randomnessLevel,
      pointsSpread: generalState.settings.pointsSpread,
    },
  );

  const own = resolveStagePointsSystem(stage, generalState);
  const draw = (
    points: Pick<
      ResolvedPointsSystem,
      'pointsSystem' | 'televotePointsSystem' | 'allowMultiplePointsToSameEntry'
    >,
  ) =>
    predefineStageVotes(
      stage.countries,
      votingCountries,
      stage.votingMode,
      countryOdds,
      randomnessLevel,
      pointsSpread,
      points.pointsSystem,
      points.televotePointsSystem,
      points.allowMultiplePointsToSameEntry,
      resolveDiaspora(diaspora),
      getEffectiveVoterChannels(stage),
      stageCombineBy(stage),
    );

  if (!resolveStagePickQualifiers(stage, generalState.settings)) {
    return draw(own);
  }

  // A picked stage's votes have to rank every place it sends on
  // (`pickedDraw.ts`): its own points, else a ranking of all its entries.
  const ranking = {
    pointsSystem: rankingPoints(stage),
    televotePointsSystem: rankingPoints(stage),
    allowMultiplePointsToSameEntry: false,
  };

  for (const points of [own, ranking]) {
    for (let i = 0; i < DRAW_TRIES; i += 1) {
      const votes = draw(points);

      if (settlesQualifiers(stage, votes, tallyCountryPoints(stage, votes))) {
        return votes;
      }
    }
  }

  return draw(ranking);
};

/**
 * A combined stage's votes worked out again from its halves with the stage's
 * method (after "How votes combine" changed). Votes made directly, and
 * stages without halves, come back as they are (docs/combined-voting.md).
 */
export const rederiveCombinedVotes = (
  stage: EventStage,
  votes: Partial<StageVotes>,
): Partial<StageVotes> => {
  if (!hasHalves(votes, stage.votingMode)) return votes;

  const { countryOdds: globalCountryOdds } = useCountriesStore.getState();
  const generalState = useGeneralStore.getState();
  const { countryOdds, randomnessLevel, pointsSpread } = resolveStageOdds(
    stage,
    {
      countryOdds: globalCountryOdds,
      randomnessLevel: generalState.settings.randomnessLevel,
      pointsSpread: generalState.settings.pointsSpread,
    },
  );
  const { pointsSystem } = resolveStagePointsSystem(stage, generalState);

  return deriveCombined({
    votes,
    stageCodes: stage.countries.map((country) => country.code),
    votingCountries: stage.votingCountries ?? [],
    voterChannels: getEffectiveVoterChannels(stage),
    combineBy: stageCombineBy(stage),
    pointsSystem,
    halfPointsSystem: () => pointsSystem,
    drawRest: createRestDrawer({
      stageCountries: stage.countries,
      countryOdds,
      randomnessLevel,
      pointsSpread,
      diaspora: resolveDiaspora(generalState.settings.diaspora),
    }),
  });
};

type SetState = (
  fn: (state: ScoreboardState) => Partial<ScoreboardState>,
) => void;

const storeCountryPoints = (
  stage: EventStage,
  votes: Partial<StageVotes>,
  set: SetState,
) =>
  set((state) => ({
    countryPoints: {
      ...state.countryPoints,
      [stage.id]: withTypedTelevote(
        tallyCountryPoints(stage, votes),
        state.typedTelevote[stage.id],
      ),
    },
  }));

const withoutStage = (typed: TypedTelevoteByStage, stageId: string) => {
  if (!typed[stageId]) return typed;
  const rest = { ...typed };

  delete rest[stageId];

  return rest;
};

export type PredefinitionActions = {
  predefineVotesForStage: (
    stage: EventStage,
    resetOtherStages?: boolean,
  ) => void;
  setPredefinedVotesForStage: (
    stage: EventStage,
    votes: any,
    resetOtherStages?: boolean,
  ) => void;
  setManualShareTotalsForStage: (
    stageId: string,
    partial: Record<string, Partial<ManualShareTotalsRow>>,
  ) => void;
};

export const createPredefinitionActions: StateCreator<
  ScoreboardState,
  [['zustand/devtools', never]],
  [],
  PredefinitionActions
> = (set) => ({
  predefineVotesForStage: (stage: EventStage, resetOtherStages = false) => {
    // The voters as the board holds them (every channel).
    const votingCountries = useCountriesStore
      .getState()
      .getStageVotingCountries(stage.id, { channel: 'all' });
    const predefinedVotes = drawStageVotes(stage, votingCountries);

    set((state) => ({
      predefinedVotes: resetOtherStages
        ? {
            [stage.id]: predefinedVotes,
          }
        : {
            ...state.predefinedVotes,
            [stage.id]: predefinedVotes,
          },
      typedTelevote: resetOtherStages
        ? {}
        : withoutStage(state.typedTelevote, stage.id),
    }));

    storeCountryPoints(stage, predefinedVotes, set);
  },

  setPredefinedVotesForStage: (
    stage: EventStage,
    votes: any,
    resetOtherStages = false,
  ) => {
    set((state) => ({
      predefinedVotes: resetOtherStages
        ? {
            [stage.id]: votes,
          }
        : {
            ...state.predefinedVotes,
            [stage.id]: votes,
          },
      // Saved as they came, the votes of a contest watched again keep its
      // typed televote; changed, they decide the stage.
      typedTelevote: isDeepEqual(votes, state.predefinedVotes[stage.id])
        ? state.typedTelevote
        : withoutStage(state.typedTelevote, stage.id),
    }));

    storeCountryPoints(stage, votes, set);
  },

  setManualShareTotalsForStage: (
    stageId: string,
    partial: Record<string, Partial<ManualShareTotalsRow>>,
  ) => {
    set((state) => {
      const existing = state.manualShareTotals[stageId] || {};
      const merged: Record<string, ManualShareTotalsRow> = {
        ...existing,
      };

      for (const [countryCode, row] of Object.entries(partial)) {
        merged[countryCode] = {
          ...(merged[countryCode] || {}),
          ...row,
        };
      }

      return {
        manualShareTotals: {
          ...state.manualShareTotals,
          [stageId]: merged,
        },
      };
    });
  },
});
