import type { ManualRow } from '../../model/design';
import type { FillEntry } from '../countryParts';

import { listHeading } from './participants';
import { contestEntries } from './participation';
import {
  brand,
  finish,
  FLAG_BARS,
  isRoundTheme,
  pointsScale,
  SIZES,
} from './parts';
import { leaderHeart } from './resultsList';
import { boardRows } from './rows';
import type { OwnDesign, OwnFacts, OwnStageEntry } from './types';

import { PARTICIPATION_HISTORY } from '@/state/nextYear/participation';

const POINTS = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];

/** The last edition's countries, for a contest without any. */
const lastEdition = (facts: OwnFacts): FillEntry[] => {
  const history = PARTICIPATION_HISTORY.esc;
  const last = Math.max(...Object.values(history).flat());

  return facts.groups
    .flatMap((g) => g.entries)
    .filter((e) => history[e.code]?.includes(last));
};

/**
 * The ten it starts with: as the fan left them, else the first in the running
 * order (the stage on the board, or the first with ten), else A–Z.
 */
export const topEntries = (facts: OwnFacts): OwnStageEntry[] => {
  const known = new Map(
    facts.groups.flatMap((g) => g.entries.map((e) => [e.code, e] as const)),
  );
  const saved = facts.savedTop?.flatMap((code) => known.get(code) ?? []) ?? [];

  if (saved.length === POINTS.length) return saved;
  const ten = (list: readonly OwnStageEntry[]) => list.slice(0, POINTS.length);
  const stages = facts.stages.filter((s) => s.entries.length >= POINTS.length);
  const stage = stages.find((s) => s.isInView) ?? stages[0];

  if (stage) return ten(stage.entries);
  const entries = contestEntries(facts);

  return ten(entries.length >= POINTS.length ? entries : lastEdition(facts));
};

const toRows = (entries: readonly OwnStageEntry[]): ManualRow[] =>
  entries.map(({ code, name, flag, artist, song }, i) => ({
    code,
    name,
    points: POINTS[i],
    ...(flag ? { flag } : {}),
    ...(artist ? { artist } : {}),
    ...(song ? { song } : {}),
  }));

/** A fan's ten favourites, with the points a country gives. */
export const myTop10: OwnDesign = {
  id: 'myTop10',
  kind: 'ranking',
  shapes: ['portrait', 'wide'],
  backgrounds: ['dark', 'bright', 'picture'],
  labels: { title: 'heading', contest: 'contest' },
  build: (input) => {
    const { facts, words, choices } = input;
    const wide = choices.shape === 'wide';
    const { height } = SIZES[choices.shape];
    const margin = wide ? 96 : 72;

    return finish(input, {
      data: { source: 'manual', rows: toRows(topEntries(facts)) },
      elements: [
        ...pointsScale({
          from: 'right',
          box: wide
            ? { x: 1120, y: 0, w: 800, h: 290 }
            : { x: 560, y: 0, w: 520, h: 260 },
          colors: FLAG_BARS,
          isRound: isRoundTheme(input),
        }),
        leaderHeart(
          input,
          wide ? { x: 1540, y: 26, size: 290 } : { x: 770, y: 26, size: 250 },
        ),
        listHeading(
          wide
            ? { x: margin, y: 72, w: 1000, h: 230 }
            : { x: margin, y: 64, w: 690, h: 230 },
          {
            words: words('myTop10.title'),
            size: wide ? 150 : 120,
            w: wide ? 1000 : 660,
          },
          { words: facts.contest, size: wide ? 50 : 46 },
        ),
        boardRows({
          look: 'fill',
          itemSize: '2xl',
          columns: wide ? 2 : 1,
          showRankings: false,
          showSongs: choices.songs,
          statusMode: 'uniform',
          ...(wide
            ? { x: margin, y: 340, w: 1728, h: choices.songs ? 590 : 605 }
            : { x: margin, y: 304, w: 936, h: 910 }),
        }),
        brand(margin, height, wide ? 72 : 60),
      ],
    });
  },
};
