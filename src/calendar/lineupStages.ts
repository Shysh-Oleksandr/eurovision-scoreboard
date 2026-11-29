import { getFlagPath } from '@/helpers/getFlagPath';
import type { ContestSnapshot } from '@/types/contestSnapshot';

export interface LineupEntry {
  code: string;
  name: string;
  flag: string;
}

export interface LineupStage {
  id: string;
  name: string;
  /** The stage's own entries, in running order. */
  entries: LineupEntry[];
  /** How many qualify into it from earlier stages. */
  qualifiers: number;
}

/**
 * Every stage of the contest with its own entries in running order and the
 * qualifiers it takes from earlier stages, with the names and flags the
 * contest gave them. `total` counts each entry once.
 */
export const lineupStages = (
  snapshot: ContestSnapshot,
  countryName: (code: string) => string | undefined,
): { stages: LineupStage[]; total: number } => {
  const stages = [...(snapshot.setup.stages ?? [])].sort(
    (a, b) => a.order - b.order,
  );
  const custom = new Map(
    (snapshot.customEntriesUsed ?? []).map((e) => [e.code, e]),
  );
  const overrides = snapshot.setup.entryOverrides ?? {};
  const incoming = new Map<string, number>();

  for (const stage of stages) {
    for (const rule of stage.qualifiesTo ?? []) {
      incoming.set(
        rule.targetStageId,
        (incoming.get(rule.targetStageId) ?? 0) + rule.amount,
      );
    }
  }

  return {
    stages: stages
      .map((stage) => ({
        id: stage.id,
        name: stage.name,
        qualifiers: incoming.get(stage.id) ?? 0,
        entries: stage.participants.map((code) => {
          const own = custom.get(code);
          const override = overrides[code];

          return {
            code,
            name: own?.name ?? override?.name ?? countryName(code) ?? code,
            flag: own?.flag ?? override?.flag ?? getFlagPath(code),
          };
        }),
      }))
      .filter((stage) => stage.entries.length > 0 || stage.qualifiers > 0),
    total: new Set(stages.flatMap((stage) => stage.participants)).size,
  };
};
