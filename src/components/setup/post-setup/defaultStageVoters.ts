import { EventStage, StageId, VotingCountry } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { applyWithdrawalsToVoters } from '@/state/scoreboard/withdrawal';

/**
 * The voters a stage starts with when it has none of its own yet: every
 * participant for the Grand Final; for other stages, the stage's entries plus
 * the pre-qualified countries the year data sends to vote in it
 * (`aqSemiFinalGroup`), as long as they take part somewhere else. The stage
 * setup opens with them, and Quick result runs a stage with them. An entry
 * withdrawn from the stage still votes in it unless the user said otherwise
 * (docs/withdrawals.md).
 */
/** What working out a stage's voters reads of it. */
type VoterStage = Pick<
  EventStage,
  'id' | 'countries' | 'votingCountries' | 'runningOrder' | 'withdrawals'
>;

export const getDefaultStageVoters = (stage: VoterStage): VotingCountry[] => {
  if (stage.votingCountries && stage.votingCountries.length > 0) {
    return stage.votingCountries;
  }

  const {
    allCountriesForYear,
    eventAssignments,
    getContestParticipants,
    getAllCountries,
  } = useCountriesStore.getState();
  const toVoter = (c: { code: string; name: string; flag?: string }) => ({
    code: c.code,
    name: c.name,
    ...(c.flag ? { flag: c.flag } : {}),
  });
  const withWithdrawals = (voters: VotingCountry[]) =>
    applyWithdrawalsToVoters(voters, stage.withdrawals, (code) => {
      const country = getAllCountries().find((c) => c.code === code);

      return country ? toVoter(country) : undefined;
    });

  if (stage.id?.toUpperCase() === StageId.GF.toUpperCase()) {
    return withWithdrawals(getContestParticipants().map(toVoter));
  }

  const stageKey = stage.id.toUpperCase();
  const inStage = new Set((stage.countries || []).map((c) => c.code));
  const aqVoters = getContestParticipants().filter((c) => {
    if (inStage.has(c.code)) return false;

    const group = eventAssignments[c.code];
    const yearData = allCountriesForYear.find((y) => y.code === c.code);

    return (
      !!group &&
      group !== stage.id &&
      yearData?.aqSemiFinalGroup?.toUpperCase() === stageKey
    );
  });

  return withWithdrawals(
    [...(stage.countries || []), ...aqVoters].map(toVoter),
  );
};

const sameCodes = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((code, i) => code === b[i]);

/**
 * The stage with its entries in its running order, as the show will have
 * them (`buildEventStagesFromAssignments`); entries the order leaves out
 * stay after, as they were.
 */
const inRunningOrder = <T extends VoterStage>(stage: T): T => {
  const order = stage.runningOrder;

  if (!order?.length) return stage;

  const at = new Map(order.map((code, i) => [code, i]));
  const rank = (code: string) => at.get(code) ?? order.length;

  return {
    ...stage,
    countries: [...(stage.countries || [])].sort(
      (a, b) => rank(a.code) - rank(b.code),
    ),
  };
};

/**
 * A setup stage's voters: its own list, or, when the setup keeps none
 * (`votersToKeepInSetup`), the defaults its stage setup committed. Read
 * this, never `votingCountries` alone, wherever the setup's stage is the
 * source (the start, the votes matrix).
 */
export const getSetupStageVoters = (stage: VoterStage): VotingCountry[] =>
  getDefaultStageVoters(inRunningOrder(stage));

/**
 * The voters the stage setup keeps in the setup for next time: none while
 * they're the defaults, in their order. Defaults follow the stage's entries,
 * so a stage filled by qualifiers (a second stage, the final) gets this
 * show's qualifiers as voters at the next Restart or Next year instead of
 * the last show's. A list the user changed stays as they made it. `stage`
 * carries the running order being saved, so "the defaults" are the very
 * list `getSetupStageVoters` gives back at the start.
 */
export const votersToKeepInSetup = (
  stage: EventStage,
  voters: VotingCountry[],
): VotingCountry[] | undefined =>
  sameCodes(
    voters.map((v) => v.code),
    getSetupStageVoters({ ...stage, votingCountries: undefined }).map(
      (v) => v.code,
    ),
  )
    ? undefined
    : voters;

/**
 * Next year: forgets the voters a stage setup kept that were just this
 * show's defaults (the same countries as its entries' defaults, in any
 * order), so next year's stages vote with next year's entries. Setups saved
 * before `votersToKeepInSetup` kept every stage's voters. `finished` are
 * the show's stages as they ended.
 */
export const forgetDefaultVoters = (
  configured: EventStage[],
  finished: EventStage[],
): EventStage[] =>
  configured.map((stage) => {
    const show = finished.find((s) => s.id === stage.id);

    if (!show || !stage.votingCountries?.length) return stage;

    const kept = stage.votingCountries.map((v) => v.code).sort();
    const defaults = getDefaultStageVoters({
      ...show,
      votingCountries: undefined,
    })
      .map((v) => v.code)
      .sort();

    return sameCodes(kept, defaults)
      ? { ...stage, votingCountries: undefined }
      : stage;
  });
