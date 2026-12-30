import { RestOfWorld } from '@/data/countries';
import { EventStage, StageId, VotingCountry } from '@/models';
import { getRealStage } from '@/realSetup/current';
import { editionGroupOf } from '@/realSetup/stages';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { jurorAsVoter } from '@/state/jurors';
import { applyWithdrawalsToVoters } from '@/state/scoreboard/withdrawal';
import { isCustomEntryCode } from '@/theme/hosting';

/** Most of the edition's entries are still in the contest. */
const keepsMostEntries = (participants: readonly { code: string }[]) => {
  const { allCountriesForYear } = useCountriesStore.getState();
  const taking = new Set(participants.map((c) => c.code));

  return (
    allCountriesForYear.filter((c) => taking.has(c.code)).length * 2 >
    allCountriesForYear.length
  );
};

/**
 * The countries that voted in the edition without an entry (the lineup
 * file's `voters`), while the contest is still that edition: its year, with
 * most of its entries. Next year's contest, a national final or a contest
 * of the user's own picks doesn't get them.
 */
const editionVoters = (participants: readonly { code: string }[]) => {
  const { lineupVoters } = useCountriesStore.getState();
  const { contestYear } = useGeneralStore.getState().settings;

  if (
    lineupVoters.voters.length === 0 ||
    contestYear?.trim() !== lineupVoters.year
  ) {
    return [];
  }

  const taking = new Set(participants.map((c) => c.code));

  return keepsMostEntries(participants)
    ? lineupVoters.voters.filter((c) => !taking.has(c.code))
    : [];
};

/**
 * The stage's default voters as the real show had them (docs/first-visit.md
 * §1), while the contest is still that edition: in the real calling order,
 * with the Rest of the World, the contest's jurors that voted (Junior's
 * Kids Jury) and anyone else who voted from where the edition puts them. Countries the fan added vote too, after them; the ones
 * taken out or moved to another stage don't.
 */
const inRealVoterOrder = (
  stageId: string,
  voters: VotingCountry[],
  participants: readonly { code: string }[],
): VotingCountry[] => {
  const {
    allCountriesForYear,
    configuredEventStages,
    eventAssignments,
    getAllCountries,
    jurors,
  } = useCountriesStore.getState();
  const real = getRealStage(stageId)?.voters;

  if (!real || !keepsMostEntries(participants)) return voters;

  const { isGfOnly } = useGeneralStore.getState();
  const byCode = new Map(voters.map((voter) => [voter.code, voter]));
  const ordered = real.flatMap((code) => {
    const voter = byCode.get(code);

    if (voter) return [voter];

    const juror = jurors.find((j) => j.code === code);

    if (juror) return [jurorAsVoter(juror)];
    if (code === RestOfWorld?.code) {
      const rest: VotingCountry =
        getAllCountries().find((c) => c.code === code) ?? RestOfWorld;

      return [
        { code, name: rest.name, ...(rest.flag ? { flag: rest.flag } : {}) },
      ];
    }

    // It voted here without singing here or being sent here by the lineup
    // (Australia in 2015's second semi-final): while it's where it was.
    const country = getAllCountries().find((c) => c.code === code);
    const edition = allCountriesForYear.find((c) => c.code === code);

    return country &&
      edition &&
      eventAssignments[code] ===
        editionGroupOf(edition, configuredEventStages, isGfOnly)
      ? [
          {
            code,
            name: country.name,
            ...(country.flag ? { flag: country.flag } : {}),
          },
        ]
      : [];
  });
  const placed = new Set(ordered.map((voter) => voter.code));
  // A country's second song in 1956 didn't vote: its country did.
  const secondSongs = new Set(
    allCountriesForYear
      .map((country) => country.code)
      .filter((code) => isCustomEntryCode(code)),
  );

  return [
    ...ordered,
    ...voters.filter(
      (voter) => !placed.has(voter.code) && !secondSongs.has(voter.code),
    ),
  ];
};

/**
 * The voters a stage starts with when it has none of its own yet: every
 * participant for the Grand Final; for other stages, the stage's entries plus
 * the pre-qualified countries the year data sends to vote in it
 * (`aqSemiFinalGroup`), as long as they take part somewhere else. A country
 * that really voted that year without an entry votes too (`editionVoters`).
 * The stage setup opens with them, and Quick result runs a stage with them.
 * An entry withdrawn from the stage still votes in it unless the user said
 * otherwise (docs/withdrawals.md).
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

  const participants = getContestParticipants();
  const extraVoters = editionVoters(participants);

  if (stage.id?.toUpperCase() === StageId.GF.toUpperCase()) {
    if (extraVoters.length === 0) {
      return withWithdrawals(
        inRealVoterOrder(stage.id, participants.map(toVoter), participants),
      );
    }

    // In their place among the participants, not after them.
    const codes = new Set([...participants, ...extraVoters].map((c) => c.code));

    return withWithdrawals(
      inRealVoterOrder(
        stage.id,
        getAllCountries()
          .filter((c) => codes.has(c.code))
          .map(toVoter),
        participants,
      ),
    );
  }

  const stageKey = stage.id.toUpperCase();
  const inStage = new Set((stage.countries || []).map((c) => c.code));
  const aqVoters = participants.filter((c) => {
    if (inStage.has(c.code)) return false;

    const group = eventAssignments[c.code];
    const yearData = allCountriesForYear.find((y) => y.code === c.code);

    return (
      !!group &&
      group !== stage.id &&
      yearData?.aqSemiFinalGroup?.toUpperCase() === stageKey
    );
  });

  const extraHere = getAllCountries().filter((c) =>
    extraVoters.some(
      (voter) =>
        voter.code === c.code &&
        voter.aqSemiFinalGroup?.toUpperCase() === stageKey,
    ),
  );

  return withWithdrawals(
    inRealVoterOrder(
      stage.id,
      [...(stage.countries || []), ...aqVoters, ...extraHere].map(toVoter),
      participants,
    ),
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
