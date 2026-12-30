import {
  BaseCountry,
  CountryAssignmentGroup,
  EventStage,
  PointsItem,
  RealSetup,
  RealSetupStage,
  StageId,
  StageVotingMode,
  VoterChannels,
} from '@/models';

/*
 * An edition's stages as the setup starts them: the app's defaults, with
 * the real show's setup on top where the lineup file has one
 * (docs/first-visit.md §1).
 */

const pointsItems = (
  points: readonly number[],
  animateTop = false,
): PointsItem[] => {
  const special = animateTop ? Math.max(...points) : 12;

  // Stored best first; the app lists the lowest first.
  return [...points].reverse().map((value, id) => ({
    value,
    showDouzePoints: value === special,
    id,
  }));
};

/** A televote read out country by country: every voter on the televote. */
export const allTelevote = (codes: readonly string[]): VoterChannels =>
  Object.fromEntries(codes.map((code) => [code, 'televote' as const]));

/** Who gave which vote in the real show, where it isn't the app's default. */
export const realChannels = (
  real: RealSetupStage | undefined,
  codes: readonly string[] = real?.voters ?? [],
): VoterChannels | undefined =>
  real?.televoteByBallot || real?.voterChannels
    ? {
        ...(real.televoteByBallot ? allTelevote(codes) : {}),
        ...real.voterChannels,
      }
    : undefined;

/** What the real show sets on a stage; the points as the stage's own. */
export const realStageFields = (
  real: RealSetupStage | undefined,
): Partial<EventStage> => {
  if (!real) return {};

  const system = real.points ? pointsItems(real.points, real.animateTop) : null;
  const voterChannels = real.voters ? realChannels(real) : undefined;

  return {
    ...(real.votingMode ? { votingMode: real.votingMode } : {}),
    ...(real.combineBy ? { combineBy: real.combineBy } : {}),
    ...(real.runningOrder ? { runningOrder: real.runningOrder } : {}),
    ...(voterChannels ? { voterChannels } : {}),
    ...(system
      ? {
          overrides: {
            pointsSystem: {
              pointsSystem: system,
              televotePointsSystem: system,
              splitPointsSystem: false,
              allowMultiplePointsToSameEntry: !!real.severalToOne,
            },
          },
        }
      : {}),
  };
};

const hasGroup = (countries: readonly BaseCountry[], id: string) =>
  countries.some((c) => c.semiFinalGroup?.toLowerCase() === id.toLowerCase());

export interface EditionStagesInput {
  countries: readonly BaseCountry[];
  semiFinalVotingMode: StageVotingMode;
  isGfOnly: boolean;
  /** Left out: the app's own defaults. */
  real?: RealSetup | null;
}

/** The stages an edition opens with. */
export const buildEditionStages = ({
  countries,
  semiFinalVotingMode,
  isGfOnly,
  real,
}: EditionStagesInput): EventStage[] => {
  // Before the allocation draw the semi-finalists wait in "To be drawn",
  // so both semi-finals exist for the draw to fill.
  const toDraw = hasGroup(countries, CountryAssignmentGroup.TO_BE_DRAWN);
  const hasSf1 = toDraw || hasGroup(countries, StageId.SF1);
  const hasSf2 = toDraw || hasGroup(countries, StageId.SF2);
  const stages: EventStage[] = [];
  const add = (id: StageId, name: string, votingMode: StageVotingMode) =>
    stages.push({
      id,
      name,
      order: stages.length,
      votingMode,
      ...(id === StageId.GF
        ? {}
        : { qualifiesTo: [{ targetStageId: StageId.GF, amount: 10 }] }),
      countries: [],
      isOver: false,
      isJuryVoting: false,
      ...realStageFields(real?.stages.find((stage) => stage.id === id)),
    });

  if (hasSf1 && !isGfOnly) {
    add(StageId.SF1, `Semi-Final${hasSf2 ? ' 1' : ''}`, semiFinalVotingMode);
  }
  if (hasSf2 && !isGfOnly) {
    add(StageId.SF2, 'Semi-Final 2', semiFinalVotingMode);
  }
  add(StageId.GF, 'Grand Final', StageVotingMode.JURY_AND_TELEVOTE);

  return stages;
};

/** Where an edition puts each of its countries, given its stages. */
export const editionGroupOf = (
  country: BaseCountry | undefined,
  stages: readonly EventStage[],
  isGfOnly: boolean,
): string => {
  if (country?.semiFinalGroup && !isGfOnly) {
    const id = country.semiFinalGroup.toUpperCase();

    return id === CountryAssignmentGroup.TO_BE_DRAWN ||
      stages.some((stage) => stage.id.toUpperCase() === id)
      ? id
      : CountryAssignmentGroup.NOT_PARTICIPATING;
  }
  if (country?.isQualified || country?.isAutoQualified) {
    const last = stages.reduce<EventStage | undefined>(
      (found, stage) => (!found || stage.order > found.order ? stage : found),
      undefined,
    );

    return last?.id ?? CountryAssignmentGroup.NOT_PARTICIPATING;
  }

  return isGfOnly && country
    ? CountryAssignmentGroup.NOT_QUALIFIED
    : CountryAssignmentGroup.NOT_PARTICIPATING;
};
