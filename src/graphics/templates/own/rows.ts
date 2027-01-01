import type { ManualRow, ScoreboardElement } from '../../model/design';

import { INK } from './parts';
import type { OwnFacts, OwnStage } from './types';

/** A scoreboard for ours; an older app fits the same rows as board rows. */
export const boardRows = (
  over: Partial<ScoreboardElement> & { w: number; h: number },
): ScoreboardElement => ({
  id: 'rows',
  type: 'scoreboard',
  x: 0,
  y: 0,
  rotation: 0,
  opacity: 1,
  locked: false,
  hidden: false,
  columns: 2,
  itemSize: 'md',
  showPoints: true,
  showRankings: true,
  shortNames: false,
  showSongs: false,
  showNextStage: false,
  limit: 0,
  statusMode: 'live',
  rowOrder: 'ranked',
  paddingY: 0,
  fit: 'auto',
  ink: INK,
  ...over,
});

/** Stages that are over and sent entries on, in show order. */
export const finishedStages = (facts: Pick<OwnFacts, 'stages'>): OwnStage[] =>
  facts.stages.filter((s) => s.isOver && s.goesTo.length > 0);

/** Stages with a line-up to show. */
export const lineupStages = (facts: Pick<OwnFacts, 'stages'>): OwnStage[] =>
  facts.stages.filter((s) => s.entries.length > 1);

export const stageOf = (
  stages: readonly OwnStage[],
  id: string | undefined,
  otherwise: OwnStage | undefined,
): OwnStage | undefined => stages.find((s) => s.id === id) ?? otherwise;

/** A stage's entries as rows of the document's own, in running order. */
export const rowsOf = (stage: OwnStage): ManualRow[] =>
  stage.entries.map(({ code, name, flag, artist, song }) => ({
    code,
    name,
    points: 0,
    ...(flag ? { flag } : {}),
    ...(artist ? { artist } : {}),
    ...(song ? { song } : {}),
  }));
