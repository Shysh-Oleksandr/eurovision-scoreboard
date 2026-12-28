import { useMemo } from 'react';

import { useShallow } from 'zustand/shallow';

import { Country, EventStage, StageVotingMode, VotingCountry } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { VoterKind, voterKindOf } from '@/state/jurors';
import { createStageComparator } from '@/state/scoreboard/helpers';
import {
  getAlreadyGivenCodes,
  getDouzeAwards,
  getDouzePointsIds,
  getJuryMatrix,
  getRevealGiver,
  getScaleSteps,
  getStepAwards,
  hasScaleStepsLeft,
  resolveJuryScaleRevealCursor,
  splitDouzeIds,
} from '@/state/scoreboard/juryScaleReveal';
import { resolveStagePointsSystem } from '@/state/scoreboard/stageOverrides';
import { useScoreboardStore } from '@/state/scoreboardStore';

/**
 * Set only once a qualifying stage has been decided, so the board can double as
 * the qualifier readout for jury-only / combined semi-finals.
 */
export type RevealQualification = 'qualified' | 'eliminated' | null;

export type RevealColumn = {
  country: Country;
  /** 0–100; bar fill relative to the current highest scorer. */
  barPercent: number;
  /** 0–100; bar fill on the stage's steady scale (`getScaleTop`). */
  scalePercent: number;
  /** 0–100; the same without the points just given (`isLatest`). */
  restPercent: number;
  /** It got some of the points given last. */
  isLatest: boolean;
  /** Points received in the step just revealed (douze phase: accumulated). */
  awardedPoints: number | null;
  /** Juries to show above the bar. Empty in the douze phase except for the latest. */
  voters: VotingCountry[];
  isLeader: boolean;
  qualification: RevealQualification;
};

/** Whose points a tap on a country gives right now. */
export type RevealGiverModel = {
  voter: VotingCountry;
  /** Its place among the voters, from 1. */
  position: number;
  votersCount: number;
  points: number;
  /** Countries it can't give these to: it gave them points already. */
  alreadyGivenCodes: ReadonlySet<string>;
};

/** What put the latest points on the board: a whole value, or a jury. */
export type RevealSource =
  | { kind: 'value'; points: number }
  | { kind: 'voter'; voter: VotingCountry; position: number };

export type RevealModel = {
  columns: RevealColumn[];
  /** Codes from first place down, as the board would rank them. */
  ranking: string[];
  /** The points on show now; null before the first ones (or once they clear). */
  latest: RevealSource | null;
  /** What gives next; null once every jury has. */
  next: RevealSource | null;
  /** The next points' place in the stage's points system (the strip). */
  nextPointsIndex: number;
  /** Share of the reveal done, 0–1: each value and each spokesperson counts. */
  progress: number;
  /** Highest total the bars' scale reaches (`getScaleTop`). */
  scaleTop: number;
  votersCount: number;
  voterKind: VoterKind;
  /** True while the countdown still has a value to reveal. */
  isScalePhase: boolean;
  /** True on the beat after the last award, before the stage is committed. */
  isAwaitingFinish: boolean;
  /** The value the next advance will reveal, or null once the 12s are up. */
  nextStepPoints: number | null;
  /** Null when there's nothing to give by hand. */
  giver: RevealGiverModel | null;
  /** The last points were given by hand. */
  isByHand: boolean;
  /** Country code of the column to keep in view after the latest advance. */
  focusCountryCode: string | null;
};

const EMPTY_MODEL: RevealModel = {
  columns: [],
  ranking: [],
  latest: null,
  next: null,
  nextPointsIndex: -1,
  progress: 0,
  scaleTop: 0,
  votersCount: 0,
  voterKind: 'countries',
  isScalePhase: true,
  isAwaitingFinish: false,
  nextStepPoints: null,
  giver: null,
  isByHand: false,
  focusCountryCode: null,
};

/** Where the bars' scale ends, as a share of the most a jury vote can give. */
const SCALE_SHARE = 0.7;

/**
 * The total a full bar stands for. Fixed for the stage, so points only ever
 * make a bar climb, and never worked out from the ballots, which would give
 * the result away. A winner usually ends around 60–80% of the most it could
 * get; one that passes the top takes the scale up with it.
 */
export const getScaleTop = (
  highestPoints: number,
  votersCount: number,
  leaderPoints: number,
): number => Math.max(highestPoints * votersCount * SCALE_SHARE, leaderPoints);

/** Fixed presentation order — running order when set, otherwise stage order. */
const orderCountries = (stage: EventStage): Country[] => {
  const { runningOrder } = stage;

  if (!runningOrder?.length) return stage.countries;

  const indexByCode = new Map(runningOrder.map((code, index) => [code, index]));

  return [...stage.countries].sort(
    (a, b) =>
      (indexByCode.get(a.code) ?? Number.MAX_SAFE_INTEGER) -
      (indexByCode.get(b.code) ?? Number.MAX_SAFE_INTEGER),
  );
};

/**
 * The entire bar board, derived from the reveal cursor and the predefined vote
 * matrix. Nothing here is stored, so the overlay can never disagree with the
 * points on the board.
 */
export const useRevealColumns = (enabled = true): RevealModel => {
  const { eventStages, currentStageId, juryScaleReveal, votingCountryIndex } =
    useScoreboardStore(
      useShallow((state) => ({
        eventStages: state.eventStages,
        currentStageId: state.currentStageId,
        juryScaleReveal: state.juryScaleReveal,
        votingCountryIndex: state.votingCountryIndex,
      })),
    );
  const awardsHidden = useScoreboardStore(
    (state) => state.juryScaleRevealAwardsHidden,
  );
  const predefinedVotes = useScoreboardStore((state) => state.predefinedVotes);
  const getStageVotingCountries = useCountriesStore(
    (state) => state.getStageVotingCountries,
  );
  const pointsSystemSource = useGeneralStore(
    useShallow((state) => ({
      pointsSystem: state.pointsSystem,
      televotePointsSystem: state.televotePointsSystem,
      settings: state.settings,
    })),
  );

  const stage = eventStages.find((s) => s.id === currentStageId);

  return useMemo(() => {
    if (!enabled || !stage) return EMPTY_MODEL;

    const { pointsSystem, allowMultiplePointsToSameEntry } =
      resolveStagePointsSystem(stage, pointsSystemSource);
    const matrix = getJuryMatrix(stage, predefinedVotes);
    // The jury's voters, or a combined stage's (every voter with a ballot).
    const voters = getStageVotingCountries(stage.id, {
      channel:
        stage.votingMode === StageVotingMode.COMBINED ? 'combined' : 'jury',
    });
    const voterByCode = new Map(voters.map((voter) => [voter.code, voter]));
    const scaleSteps = getScaleSteps(pointsSystem);
    const douzePointsIds = getDouzePointsIds(pointsSystem);
    const cursor = resolveJuryScaleRevealCursor(juryScaleReveal, stage);
    const isScalePhase = hasScaleStepsLeft(cursor, scaleSteps.length);

    const awardedPointsByCode: Record<string, number> = {};
    const votersByCode: Record<string, VotingCountry[]> = {};
    // The points given last, by recipient: the part of a bar still coloured.
    let latestPointsByCode: Record<string, number> = {};
    let latestSource: RevealSource | null = null;
    let focusCountryCode: string | null = null;

    const toVoters = (codes: string[]): VotingCountry[] =>
      codes
        .map((code) => voterByCode.get(code))
        .filter((voter): voter is VotingCountry => !!voter);

    // Without a spokesperson phase the last value stays up on the finish beat.
    if (cursor.phase === 'scale' || douzePointsIds.size === 0) {
      // The cursor points at the NEXT step, so the overlay shows the previous
      // one, or the juries that have given theirs in a step given by hand.
      const { given } = cursor;
      const shownStep =
        scaleSteps[given ? cursor.stepIndex : cursor.stepIndex - 1];

      if (shownStep && (given || !awardsHidden)) {
        const awards = getStepAwards(
          matrix,
          shownStep.id,
          given ? voters.slice(0, given) : voters,
        );
        let bestPoints = -1;

        latestPointsByCode = awardedPointsByCode;
        latestSource = { kind: 'value', points: shownStep.value };

        Object.entries(awards).forEach(([countryCode, award]) => {
          awardedPointsByCode[countryCode] = award.points;
          votersByCode[countryCode] = toVoters(award.voterCodes);

          if (award.points > bestPoints) {
            bestPoints = award.points;
            focusCountryCode = countryCode;
          }
        });
      }
    } else {
      // Douze phase: totals accumulate and stay up, but only the country the
      // latest spokesperson picked shows a flag.
      const { totals, lastVoterCode, lastRecipientCodes } = getDouzeAwards(
        matrix,
        douzePointsIds,
        voters,
        0,
        votingCountryIndex,
      );

      // A spokesperson part way through theirs (several douze-tier values,
      // given by hand).
      const partial = getDouzeAwards(
        matrix,
        splitDouzeIds(pointsSystem, cursor.given).givenIds,
        voters,
        votingCountryIndex,
        votingCountryIndex + 1,
      );
      const latest = partial.lastVoterCode
        ? partial
        : { lastVoterCode, lastRecipientCodes };

      [totals, partial.totals].forEach((points) =>
        Object.entries(points).forEach(([countryCode, value]) => {
          awardedPointsByCode[countryCode] =
            (awardedPointsByCode[countryCode] ?? 0) + value;
        }),
      );

      const lastVoter = latest.lastVoterCode
        ? voterByCode.get(latest.lastVoterCode)
        : undefined;

      if (lastVoter) {
        const position = voters.indexOf(lastVoter);

        latestPointsByCode = partial.lastVoterCode
          ? partial.totals
          : getDouzeAwards(
              matrix,
              douzePointsIds,
              voters,
              position,
              position + 1,
            ).totals;
        latestSource = {
          kind: 'voter',
          voter: lastVoter,
          position: position + 1,
        };
        latest.lastRecipientCodes.forEach((countryCode) => {
          votersByCode[countryCode] = [lastVoter];
        });
      }

      focusCountryCode = latest.lastRecipientCodes[0] ?? null;
    }

    const orderedCountries = orderCountries(stage);
    const maxPoints = orderedCountries.reduce(
      (max, country) => Math.max(max, country.points),
      0,
    );
    const ranking = [...stage.countries]
      .sort(createStageComparator(stage, predefinedVotes[stage.id]))
      .map((country) => country.code);
    const leaderCode = maxPoints > 0 ? ranking[0] : null;
    const scaleTop = getScaleTop(
      Math.max(0, ...pointsSystem.map((item) => item.value)),
      voters.length,
      maxPoints,
    );
    const toScale = (points: number) =>
      scaleTop > 0 ? (points / scaleTop) * 100 : 0;

    /*
     * On a jury-only / combined semi-final the bars stay up after the stage is
     * decided, and without this the board gives no clue who went through —
     * there is no sorted scoreboard to read the cut-off from.
     */
    const showsQualification =
      stage.isOver && !stage.isLastStage && !!stage.qualifiesTo?.length;

    const columns: RevealColumn[] = orderedCountries.map((country) => ({
      country,
      barPercent: maxPoints > 0 ? (country.points / maxPoints) * 100 : 0,
      scalePercent: toScale(country.points),
      restPercent: toScale(
        country.points - (latestPointsByCode[country.code] ?? 0),
      ),
      isLatest: !!latestPointsByCode[country.code],
      awardedPoints: awardedPointsByCode[country.code] ?? null,
      voters: votersByCode[country.code] ?? [],
      isLeader: country.code === leaderCode,
      qualification: showsQualification
        ? country.qualifiedFromStageIds?.includes(stage.id)
          ? 'qualified'
          : 'eliminated'
        : null,
    }));

    const nextStep = isScalePhase ? scaleSteps[cursor.stepIndex] : undefined;
    const giver = stage.isJuryVoting
      ? getRevealGiver({
          cursor,
          matrix,
          voters,
          pointsSystem,
          votingCountryIndex,
        })
      : null;

    let next: RevealSource | null = null;

    if (nextStep) {
      next = { kind: 'value', points: nextStep.value };
    } else if (giver) {
      next = {
        kind: 'voter',
        voter: giver.voter,
        position: giver.voterIndex + 1,
      };
    }

    const nextPointsId = nextStep?.id ?? giver?.pointsItem.id;
    const stepsDone =
      cursor.phase === 'scale'
        ? cursor.stepIndex + (cursor.given ?? 0) / Math.max(voters.length, 1)
        : scaleSteps.length + Math.min(votingCountryIndex, voters.length);
    const stepsTotal =
      scaleSteps.length + (douzePointsIds.size > 0 ? voters.length : 0);

    return {
      columns,
      ranking,
      latest: latestSource,
      next,
      nextPointsIndex: pointsSystem.findIndex(
        (item) => item.id === nextPointsId,
      ),
      progress: stepsTotal > 0 ? Math.min(stepsDone / stepsTotal, 1) : 0,
      scaleTop,
      votersCount: voters.length,
      voterKind: voterKindOf(voters),
      isScalePhase,
      isAwaitingFinish: cursor.phase === 'awaitingFinish',
      nextStepPoints: nextStep?.value ?? null,
      giver: giver && {
        voter: giver.voter,
        position: giver.voterIndex + 1,
        votersCount: voters.length,
        points: giver.pointsItem.value,
        alreadyGivenCodes: getAlreadyGivenCodes(
          matrix,
          giver,
          allowMultiplePointsToSameEntry &&
            stage.votingMode !== StageVotingMode.COMBINED,
        ),
      },
      isByHand: !!cursor.byHand,
      // The user is looking where they tapped.
      focusCountryCode: cursor.byHand ? null : focusCountryCode,
    };
  }, [
    enabled,
    stage,
    predefinedVotes,
    juryScaleReveal,
    votingCountryIndex,
    awardsHidden,
    getStageVotingCountries,
    pointsSystemSource,
  ]);
};
