import { EventStage, StageId, VotingCountry } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';

/**
 * The voters a stage starts with when it has none of its own yet: every
 * participant for the Grand Final; for other stages, the stage's entries plus
 * the pre-qualified countries the year data sends to vote in it
 * (`aqSemiFinalGroup`), as long as they take part somewhere else. The stage
 * setup opens with them, and Quick result runs a stage with them.
 */
export const getDefaultStageVoters = (stage: EventStage): VotingCountry[] => {
  if (stage.votingCountries && stage.votingCountries.length > 0) {
    return stage.votingCountries;
  }

  const { allCountriesForYear, eventAssignments, getContestParticipants } =
    useCountriesStore.getState();
  const toVoter = (c: { code: string; name: string; flag?: string }) => ({
    code: c.code,
    name: c.name,
    ...(c.flag ? { flag: c.flag } : {}),
  });

  if (stage.id?.toUpperCase() === StageId.GF.toUpperCase()) {
    return getContestParticipants().map(toVoter);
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

  return [...(stage.countries || []), ...aqVoters].map(toVoter);
};
