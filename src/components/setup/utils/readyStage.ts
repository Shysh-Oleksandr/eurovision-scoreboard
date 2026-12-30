import { getDefaultStageVoters } from '../post-setup/defaultStageVoters';

import { EventStage, StageVotingMode } from '@/models';
import { getRealStage } from '@/realSetup/current';
import { isInRealOrder, placeInRealOrder } from '@/realSetup/order';
import { allTelevote } from '@/realSetup/stages';
import { useGeneralStore } from '@/state/generalStore';
import { createCountriesComparator } from '@/state/scoreboard/helpers';
import {
  filterVotersByChannel,
  normalizeVoterChannels,
} from '@/state/scoreboard/voterChannels';
import { applyWithdrawalsToOrder } from '@/state/scoreboard/withdrawal';
import { useScoreboardStore } from '@/state/scoreboardStore';

/*
 * A stage as it starts when nobody opens its stage setup
 * (docs/first-visit.md §3): the running order, the voters and the channels
 * the stage setup would have opened with, and committed untouched.
 */

/** The entries of the stages before it, in the order they sang. */
export const arrivalsBefore = (stageId: string): string[] => {
  const { eventStages } = useScoreboardStore.getState();
  const index = eventStages.findIndex((stage) => stage.id === stageId);

  return eventStages
    .slice(0, Math.max(index, 0))
    .flatMap(
      (stage) => stage.runningOrder ?? stage.countries.map((c) => c.code),
    );
};

/**
 * The stage's running order: the real show's, with everyone in it given a
 * place, while the contest follows it and the fan hasn't reordered; else
 * the order the setup keeps (`order`), with new entries last, A–Z.
 */
export const resolveStageOrder = (
  stage: Pick<EventStage, 'id' | 'countries' | 'withdrawals'>,
  order: string[] | undefined,
): string[] => {
  const codes = stage.countries.map((c) => c.code);
  const real = getRealStage(stage.id)?.runningOrder;

  if (real && isInRealOrder(order, real)) {
    return placeInRealOrder(
      applyWithdrawalsToOrder(real, stage.withdrawals) ?? real,
      codes,
      arrivalsBefore(stage.id),
    );
  }

  const here = new Set(codes);
  const kept = (applyWithdrawalsToOrder(order, stage.withdrawals) ?? []).filter(
    (code) => here.has(code),
  );
  const placed = new Set(kept);

  return [
    ...kept,
    ...stage.countries
      .filter((c) => !placed.has(c.code))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => c.code),
  ];
};

/** The stage's channels; everyone's on the televote where the real show was. */
export const resolveStageChannels = (
  stage: Pick<EventStage, 'id' | 'votingMode' | 'voterChannels'>,
  voters: { code: string }[],
) => {
  const readOutTelevote =
    stage.votingMode === StageVotingMode.COMBINED &&
    getRealStage(stage.id)?.televoteByBallot;

  return normalizeVoterChannels(
    voters as Parameters<typeof normalizeVoterChannels>[0],
    readOutTelevote
      ? { ...allTelevote(voters.map((v) => v.code)), ...stage.voterChannels }
      : stage.voterChannels,
  );
};

/** The stage with everything it needs to start. */
export const readyStage = (stage: EventStage): EventStage => {
  const runningOrder = resolveStageOrder(stage, stage.runningOrder);
  const ordered = {
    ...stage,
    runningOrder,
    countries: [...stage.countries].sort(
      createCountriesComparator(runningOrder),
    ),
  };
  const votingCountries = getDefaultStageVoters(ordered);

  return {
    ...ordered,
    votingCountries,
    voterChannels: resolveStageChannels(stage, votingCountries),
    isJuryVoting: stage.votingMode !== StageVotingMode.TELEVOTE_ONLY,
  };
};

/**
 * Whether the stage setup has to open before the stage: the fan asked for
 * it every time, sets this stage's votes by hand, or nobody would vote in
 * one of its channels.
 */
export const needsStageSetup = (stage: EventStage): boolean => {
  const { settings } = useGeneralStore.getState();

  if (settings.showStageSetup) return true;
  if (
    stage.overrides?.enablePredefinedVotes ??
    settings.enablePredefinedVotes
  ) {
    return true;
  }

  const { votingCountries = [], voterChannels, votingMode } = readyStage(stage);

  if (votingCountries.length === 0) return true;

  return (
    votingMode === StageVotingMode.JURY_AND_TELEVOTE &&
    (['jury', 'televote'] as const).some(
      (channel) =>
        filterVotersByChannel(votingCountries, channel, voterChannels)
          .length === 0,
    )
  );
};
