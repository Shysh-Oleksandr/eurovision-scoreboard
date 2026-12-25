import {
  Country,
  EventStage,
  StageWithdrawal,
  VotingCountry,
  WithdrawalLabel,
} from '../../models';

import { createStageComparator } from './helpers';
import { asNewEntry, distributeQualifiers } from './qualification';
import type { QualificationOrder, StageVotes } from './types';

/*
 * Withdraw or disqualify (docs/withdrawals.md): an entry taken out of a stage
 * that hasn't started. If it qualified from an earlier stage, the next in
 * line there can take its place (the default); otherwise the place stays
 * empty. Its results so far stay. Pure: `state/withdrawEntryOnBoard.ts`
 * writes the result to the store as one undo step.
 */

/** A stage keeps at least this many entries when one leaves without a replacement. */
export const MIN_STAGE_ENTRIES = 2;

type Votes = Record<string, Partial<StageVotes>>;

/** The parts of the board state these rules read. */
export interface WithdrawalBoard {
  eventStages: EventStage[];
  currentStageId: string | null;
  predefinedVotes: Votes;
}

/**
 * The stages as they are once the finished stage on the board has sent its
 * qualifiers on (what `prepareForNextStage` does on Continue), so its
 * qualifiers can be withdrawn before Continue.
 */
export const needsQualifiersSent = ({
  eventStages,
  currentStageId,
}: Pick<WithdrawalBoard, 'eventStages' | 'currentStageId'>): boolean => {
  const index = eventStages.findIndex((s) => s.id === currentStageId);
  const current = eventStages[index];
  const next = eventStages[index + 1];

  return !!current?.isOver && !!next && !next.isPreparedForNextStage;
};

export const stagesWithQualifiersSent = (
  board: WithdrawalBoard,
): EventStage[] =>
  needsQualifiersSent(board) && board.currentStageId
    ? distributeQualifiers(
        board.eventStages,
        board.currentStageId,
        board.predefinedVotes[board.currentStageId],
      )
    : board.eventStages;

/** The stages whose entries can still change: every one after the stage on the board. */
export const getWithdrawableStages = (
  stages: EventStage[],
  currentStageId: string | null,
): EventStage[] => {
  const index = stages.findIndex((s) => s.id === currentStageId);

  if (index === -1) return [];

  return stages.slice(index + 1).filter((s) => !s.isOver);
};

/** The withdrawal of `code`, wherever it happened. */
export const findWithdrawal = (
  stages: EventStage[],
  code: string,
): { stage: EventStage; withdrawal: StageWithdrawal } | null => {
  for (const stage of stages) {
    const withdrawal = stage.withdrawals?.find((w) => w.code === code);

    if (withdrawal) return { stage, withdrawal };
  }

  return null;
};

/**
 * The finished stage `code` qualified from into `targetStageId`, if it did
 * (a pre-qualified entry came from none).
 */
export const findQualifiedFrom = (
  stages: EventStage[],
  targetStageId: string,
  code: string,
): EventStage | null =>
  stages.find(
    (stage) =>
      stage.isOver &&
      stage.qualifiesTo?.some((t) => t.targetStageId === targetStageId) &&
      stage.countries.some(
        (c) => c.code === code && c.qualifiedFromStageIds?.includes(stage.id),
      ),
  ) ?? null;

export interface NextInLine {
  country: Country;
  /** Its place in `from`, from 1. */
  place: number;
  from: EventStage;
}

/**
 * Who takes the place of `code` in `targetStageId`: the best-placed entry of
 * the stage it qualified from that went on nowhere, isn't in the stage
 * already and wasn't withdrawn itself. Null for an entry that didn't qualify
 * from a stage, or when no one is left.
 */
export const findNextInLine = (
  stages: EventStage[],
  targetStageId: string,
  code: string,
  predefinedVotes: Votes,
): NextInLine | null => {
  const target = stages.find((s) => s.id === targetStageId);
  const from = findQualifiedFrom(stages, targetStageId, code);

  if (!target || !from) return null;

  const inTarget = new Set(target.countries.map((c) => c.code));
  const ranked = [...from.countries].sort(
    createStageComparator(from, predefinedVotes[from.id]),
  );
  const index = ranked.findIndex(
    (c) =>
      c.code !== code &&
      !c.qualifiedFromStageIds?.includes(from.id) &&
      !inTarget.has(c.code) &&
      !findWithdrawal(stages, c.code),
  );

  return index === -1
    ? null
    : { country: ranked[index], place: index + 1, from };
};

export interface WithdrawInput {
  stages: EventStage[];
  stageId: string;
  code: string;
  label: WithdrawalLabel;
  /** The next in line takes its place, when there is one. */
  replace: boolean;
  /** It still gives points in the stage. */
  votes: boolean;
  predefinedVotes: Votes;
  qualificationOrder: QualificationOrder;
}

export interface WithdrawResult {
  stages: EventStage[];
  qualificationOrder: QualificationOrder;
  withdrawal: StageWithdrawal;
  replacement: Country | null;
}

const toVoter = (country: Country): VotingCountry => ({
  code: country.code,
  name: country.name,
  ...(country.flag ? { flag: country.flag } : {}),
});

/**
 * Takes `code` out of `stageId`. Null when it isn't there, the stage has
 * started, or leaving the place empty would leave fewer than
 * MIN_STAGE_ENTRIES entries.
 */
export const withdrawEntry = ({
  stages,
  stageId,
  code,
  label,
  replace,
  votes,
  predefinedVotes,
  qualificationOrder,
}: WithdrawInput): WithdrawResult | null => {
  const target = stages.find((s) => s.id === stageId);
  const index = target?.countries.findIndex((c) => c.code === code) ?? -1;

  if (!target || index === -1 || target.isOver) return null;

  const from = findQualifiedFrom(stages, stageId, code);
  const next = replace
    ? findNextInLine(stages, stageId, code, predefinedVotes)
    : null;

  if (!next && target.countries.length - 1 < MIN_STAGE_ENTRIES) return null;

  const withdrawal: StageWithdrawal = {
    code,
    label,
    ...(from ? { fromStageId: from.id } : {}),
    ...(next ? { replacedBy: next.country.code } : {}),
    votes,
  };

  // In the stage it came from, the next in line goes on in its place.
  const sentOn = next
    ? {
        ...next.country,
        qualifiedFromStageIds: [
          ...(next.country.qualifiedFromStageIds ?? []),
          next.from.id,
        ],
      }
    : null;

  const updateFrom = (stage: EventStage): EventStage => ({
    ...stage,
    countries: stage.countries.map((c) => {
      if (c.code === code) {
        return {
          ...c,
          qualifiedFromStageIds: c.qualifiedFromStageIds?.filter(
            (id) => id !== stage.id,
          ),
        };
      }

      return sentOn && c.code === sentOn.code ? sentOn : c;
    }),
  });

  const updateTarget = (stage: EventStage): EventStage => {
    const countries = [...stage.countries];

    if (sentOn) countries.splice(index, 1, asNewEntry(sentOn));
    else countries.splice(index, 1);

    const order = stage.runningOrder;
    const orderIndex = order?.indexOf(code) ?? -1;
    let runningOrder = order;

    if (order && sentOn) {
      runningOrder =
        orderIndex === -1
          ? [...order, sentOn.code]
          : order.map((c) => (c === code ? sentOn.code : c));
    } else if (order) {
      runningOrder = order.filter((c) => c !== code);
    }

    const firstHalfSize =
      !sentOn &&
      stage.firstHalfSize !== undefined &&
      orderIndex !== -1 &&
      orderIndex < stage.firstHalfSize
        ? stage.firstHalfSize - 1
        : stage.firstHalfSize;

    // Voters the stage holds already (none yet: `getDefaultStageVoters`
    // applies the withdrawal when it settles them).
    let { votingCountries } = stage;

    if (votingCountries && votingCountries.length > 0) {
      const wasVoter = votingCountries.some((v) => v.code === code);

      if (!votes)
        votingCountries = votingCountries.filter((v) => v.code !== code);
      if (
        sentOn &&
        wasVoter &&
        !votingCountries.some((v) => v.code === sentOn.code)
      ) {
        votingCountries = [...votingCountries, toVoter(sentOn)];
      }
    }

    let { voterChannels } = stage;

    if (!votes && voterChannels && code in voterChannels) {
      const rest = { ...voterChannels };

      delete rest[code];
      voterChannels = Object.keys(rest).length > 0 ? rest : undefined;
    }

    return {
      ...stage,
      countries,
      ...(runningOrder ? { runningOrder } : {}),
      ...(firstHalfSize !== undefined ? { firstHalfSize } : {}),
      ...(votingCountries ? { votingCountries } : {}),
      voterChannels,
      withdrawals: [...(stage.withdrawals ?? []), withdrawal],
    };
  };

  const updated = stages.map((stage) => {
    if (stage.id === stageId) return updateTarget(stage);
    if (from && stage.id === from.id) return updateFrom(stage);

    return stage;
  });

  // Pick qualifiers mode numbers the qualifiers: the next in line takes the
  // withdrawn entry's number.
  let nextOrder = qualificationOrder;
  const fromOrder = from ? qualificationOrder[from.id] : undefined;

  if (from && fromOrder && code in fromOrder) {
    const { [code]: number, ...rest } = fromOrder;

    nextOrder = {
      ...qualificationOrder,
      [from.id]: sentOn ? { ...rest, [sentOn.code]: number } : rest,
    };
  }

  return {
    stages: updated,
    qualificationOrder: nextOrder,
    withdrawal,
    replacement: sentOn,
  };
};

/** A saved running order with the stage's withdrawals applied: replaced in place, or left out. */
export const applyWithdrawalsToOrder = (
  order: string[] | undefined,
  withdrawals: StageWithdrawal[] | undefined,
): string[] | undefined => {
  if (!order || !withdrawals?.length) return order;

  const byCode = new Map(withdrawals.map((w) => [w.code, w]));

  return order.flatMap((code) => {
    const withdrawal = byCode.get(code);

    if (!withdrawal) return [code];

    return withdrawal.replacedBy && !order.includes(withdrawal.replacedBy)
      ? [withdrawal.replacedBy]
      : [];
  });
};

/**
 * A stage's default voters with its withdrawals applied: the ones that no
 * longer vote leave, the ones that still vote stay (they're no longer among
 * its entries). `lookup` gives a code's name and flag.
 */
export const applyWithdrawalsToVoters = (
  voters: VotingCountry[],
  withdrawals: StageWithdrawal[] | undefined,
  lookup: (code: string) => VotingCountry | undefined,
): VotingCountry[] => {
  if (!withdrawals?.length) return voters;

  const silent = new Set(
    withdrawals.filter((w) => !w.votes).map((w) => w.code),
  );
  const kept = voters.filter((v) => !silent.has(v.code));
  const present = new Set(kept.map((v) => v.code));
  const added = withdrawals
    .filter((w) => w.votes && !present.has(w.code))
    .map((w) => lookup(w.code))
    .filter((v): v is VotingCountry => !!v);

  return [...kept, ...added];
};
