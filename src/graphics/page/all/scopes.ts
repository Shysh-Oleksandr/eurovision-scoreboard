import type { FillEntry } from '../../templates/countryParts';
import { buildFillGroups, FillSources } from '../fillEntries';

import type { BaseCountry, EventStage } from '@/models';
import { getNextStages } from '@/state/scoreboard/nextStageLabels';
import { isFinalStage } from '@/state/scoreboard/qualifiersAmount';
import type { StageVotesLike } from '@/state/scoreboard/tiebreak';

/**
 * Who the pictures are made for (docs/graphics-studio.md §16): the whole
 * contest, a stage, or those who went on from one that's over. Numbers and
 * points are the chosen stage's, not the ones of the stage on the board.
 */
export interface Scope {
  /** "contest", "stage:<id>" or "from:<id>": kept on the device. */
  id: string;
  kind: 'contest' | 'stage' | 'qualified';
  /** The stage's own name; empty for the whole contest. */
  name: string;
  /** In running order, else A–Z. */
  entries: FillEntry[];
  hasOrder: boolean;
}

export interface ScopeSources
  extends Pick<FillSources, 'participants' | 'songOf' | 'final'> {
  /** The running show's stages, else the setup's with their entries. */
  stages: readonly EventStage[];
  /** Votes set beforehand, by stage: they break ties. */
  votes?: Readonly<Record<string, StageVotesLike>>;
}

const contestId = 'contest';
const stageId = (id: string) => `stage:${id}`;

/** By number, the ones without one last; else A–Z (as they come). */
const inOrder = (entries: FillEntry[]) =>
  [...entries].sort(
    (a, b) => (a.number ?? Infinity) - (b.number ?? Infinity) || 0,
  );

/** Who went on from a stage that's over; nobody else. */
const wentOn = (
  stages: readonly EventStage[],
  stage: EventStage,
  votes: ScopeSources['votes'],
): Set<string> => {
  const next = getNextStages([...stages], stage.id, votes?.[stage.id]);

  return new Set(
    Object.entries(next ?? {})
      .filter(([, to]) => to.stageName)
      .map(([code]) => code),
  );
};

export function buildScopes({
  participants,
  songOf,
  final,
  stages,
  votes,
}: ScopeSources): Scope[] {
  const known = new Map(participants.map((c) => [c.code, c]));
  const entriesOf = (
    countries: readonly BaseCountry[],
    stage?: FillSources['stage'],
  ) =>
    inOrder(
      buildFillGroups({
        participants: countries.map((c) => known.get(c.code) ?? c),
        countries: [],
        songOf,
        stage,
        final,
      })[0]?.entries ?? [],
    );
  const byStage = [...stages]
    .sort((a, b) => a.order - b.order)
    .filter((stage) => stage.countries.length > 0)
    .flatMap((stage): Scope[] => {
      const entries = entriesOf(stage.countries, stage);
      const hasOrder = entries.some((e) => e.number !== undefined);
      const scope: Scope = {
        id: stageId(stage.id),
        kind: 'stage',
        name: stage.name,
        entries,
        hasOrder,
      };
      const gone = wentOn(stages, stage, votes);

      return gone.size > 0
        ? [
            scope,
            {
              id: `from:${stage.id}`,
              kind: 'qualified',
              name: stage.name,
              entries: scope.entries.filter((e) => gone.has(e.code)),
              hasOrder,
            },
          ]
        : [scope];
    });
  const everyone = entriesOf(participants);

  // One stage with everyone in it is the contest, and knows their places.
  return byStage.length === 1 && byStage[0].entries.length >= everyone.length
    ? byStage
    : [
        {
          id: contestId,
          kind: 'contest',
          name: '',
          entries: everyone,
          hasOrder: false,
        },
        ...byStage,
      ];
}

/** Everyone who can be in the final is: no stage before it is still open. */
const isComplete = (
  stages: readonly EventStage[],
  final: EventStage,
  votes: ScopeSources['votes'],
) => {
  const isIn = new Set([
    ...final.countries.map((c) => c.code),
    ...(final.withdrawals ?? []).map((w) => w.code),
  ]);

  return stages.every(
    (stage) =>
      !stage.qualifiesTo?.some((to) => to.targetStageId === final.id) ||
      (stage.isOver &&
        [...wentOn(stages, stage, votes)].some((code) => isIn.has(code))),
  );
};

/**
 * The one it opens with: the stage on the board, else the whole contest. A
 * winner's picture starts with the final, once it has all its entries: until
 * then anyone in the contest can still win.
 */
export function openingScope(
  scopes: readonly Scope[],
  {
    stages,
    inView,
    votes,
    isWinner,
  }: Pick<ScopeSources, 'stages' | 'votes'> & {
    /** The stage on the board; none before a show. */
    inView?: string;
    isWinner: boolean;
  },
): Scope | undefined {
  const find = (id: string) => scopes.find((s) => s.id === id);

  if (isWinner) {
    const final = [...stages].reverse().find((s) => isFinalStage(s));

    return (
      (final && isComplete(stages, final, votes)
        ? find(stageId(final.id))
        : undefined) ??
      find(contestId) ??
      scopes[0]
    );
  }

  return (inView ? find(stageId(inView)) : undefined) ?? scopes[0];
}
