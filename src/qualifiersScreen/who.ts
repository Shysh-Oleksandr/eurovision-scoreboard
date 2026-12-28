import {
  getQualifierSections,
  groupQualifiersBySection,
  namedFinalTarget,
  qualifiesOnlyToGrandFinal,
  QualifierSection,
} from '@/helpers/qualifierTargetResolution';
import type { EventStage } from '@/models';
import { createStageComparator } from '@/state/scoreboard/helpers';
import type { StageVotes } from '@/state/scoreboard/types';

/*
 * Who is on the qualifiers screen (docs/qualifiers-screen.md §2): a finished
 * stage's qualifiers in its running order, by where they go.
 */

/** What the title names. */
export type QualifiersTitle =
  /** Everyone goes to Eurovision's Grand Final. */
  | { kind: 'grandFinal' }
  /** Everyone goes to this one stage. */
  | { kind: 'target'; stageName: string }
  /** Several destinations, or one that isn't named: the stage itself. */
  | { kind: 'stage'; stageName: string };

export interface QualifiersGroup {
  /** The heading over its rows; null when the title says it all. */
  stageName: string | null;
  codes: string[];
}

export interface Qualifiers {
  title: QualifiersTitle;
  groups: QualifiersGroup[];
}

/**
 * A stage's entries split by the target stage they go to, by the board's
 * ranking as the stage hands them out. `byPickOrder`: Pick qualifiers while
 * places are being picked, which fills the target stages one after another.
 */
export const splitBySection = <T extends { code: string }>(
  stage: EventStage | undefined,
  eventStages: EventStage[],
  stageVotes: Partial<StageVotes> | undefined,
  qualifiers: T[],
  byPickOrder = false,
): (QualifierSection & { qualifiers: T[] })[] => {
  const sections = getQualifierSections(stage?.qualifiesTo, eventStages);

  if (!stage || sections.length === 0) return [];

  let placeOf = (_qualifier: T, index: number) => index;

  if (!byPickOrder) {
    const ranked = [...stage.countries]
      .sort(createStageComparator(stage, stageVotes))
      .map((country) => country.code);

    placeOf = (qualifier, index) => {
      const rank = ranked.indexOf(qualifier.code);

      return rank === -1 ? index : rank;
    };
  }

  const groups = groupQualifiersBySection(sections, qualifiers, placeOf);

  return sections.map((section, index) => ({
    ...section,
    qualifiers: groups[index],
  }));
};

/** It's over and someone goes on from it. */
export const hasQualifiers = (stage: EventStage | undefined): boolean =>
  !!stage?.isOver &&
  stage.countries.some((country) =>
    country.qualifiedFromStageIds?.includes(stage.id),
  );

/** `showTargets`: the setting "Show qualifier target stages". */
export const getQualifiers = (
  stage: EventStage | undefined,
  eventStages: EventStage[],
  stageVotes: Partial<StageVotes> | undefined,
  showTargets: boolean,
): Qualifiers | null => {
  if (!stage || !hasQualifiers(stage)) return null;

  const order = new Map(stage.runningOrder?.map((code, i) => [code, i]));
  // An entry the running order doesn't know goes last, as it stands.
  const place = (code: string) => order.get(code) ?? order.size;
  const inOrder = stage.countries
    .filter((country) => country.qualifiedFromStageIds?.includes(stage.id))
    .sort((a, b) => place(a.code) - place(b.code));
  const everyone = [
    { stageName: null, codes: inOrder.map((country) => country.code) },
  ];
  const { qualifiesTo } = stage;

  if (qualifiesOnlyToGrandFinal(qualifiesTo, eventStages)) {
    const named = namedFinalTarget(qualifiesTo, eventStages);

    return {
      title: named
        ? { kind: 'target', stageName: named }
        : { kind: 'grandFinal' },
      groups: everyone,
    };
  }

  const title: QualifiersTitle = { kind: 'stage', stageName: stage.name };

  if (!showTargets) return { title, groups: everyone };

  // Two ranges of places can go to the same stage: one heading for both.
  const byTarget = new Map<string, QualifiersGroup>();

  splitBySection(stage, eventStages, stageVotes, inOrder).forEach((section) => {
    if (section.qualifiers.length === 0) return;

    const codes = section.qualifiers.map((country) => country.code);
    const group = byTarget.get(section.targetStageId);

    if (group) {
      group.codes = [...group.codes, ...codes].sort(
        (a, b) => place(a) - place(b),
      );
    } else {
      byTarget.set(section.targetStageId, {
        stageName: section.stageName || null,
        codes,
      });
    }
  });

  const groups = [...byTarget.values()];

  if (groups.length === 0) return { title, groups: everyone };
  if (groups.length === 1 && groups[0].stageName) {
    return {
      title: { kind: 'target', stageName: groups[0].stageName },
      groups: [{ stageName: null, codes: groups[0].codes }],
    };
  }

  return { title, groups };
};
