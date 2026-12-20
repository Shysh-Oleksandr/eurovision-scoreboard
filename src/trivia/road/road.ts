import { isDailyCandidate } from '../daily/pools';
import type { TriviaEntry } from '../triviaIndex';

/**
 * The road to douze points (docs/trivia.md §10): every Guess the entry
 * puzzle in one order, easiest first, in chapters named after the scoring
 * ladder and stages of about 20. The order lives in
 * public/data/trivia/road.json (`yarn gen:trivia-road`), which only grows,
 * so a finished stage never changes. Progress is kept by entry id.
 */

/** Each chapter's name: the points it's worth, from 1 point to douze. */
export const ROAD_CHAPTER_POINTS = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12] as const;

/** Puzzles a stage holds, about. */
export const ROAD_STAGE_SIZE = 20;

/** The file: chapters of stages of entry ids, then a year's new entries. */
export type RoadFile = {
  chapters: string[][][];
  /** Entries added after the road was laid: a stage per contest year. */
  bonus: { year: number; ids: string[] }[];
};

/* ---------- laying the road (the script) ---------- */

/** 0 (newest) to 4 (1975–89). */
const eraTier = (year: number) =>
  year >= 2016 ? 0 : year >= 2010 ? 1 : year >= 2000 ? 2 : year >= 1990 ? 3 : 4;

/** 0 (a winner) to 4 (19th or lower). */
const placeTier = (place: number) =>
  place === 1 ? 0 : place <= 5 ? 1 : place <= 10 ? 2 : place <= 18 ? 3 : 4;

/** How hard an entry is to guess: older and lower down is harder. */
export const roadDifficulty = (entry: TriviaEntry) =>
  eraTier(entry.year) + placeTier(entry.final?.place ?? 99);

/** Every candidate, easiest first: difficulty, then place, then newest. */
export const roadOrder = (entries: readonly TriviaEntry[]): TriviaEntry[] =>
  entries
    .filter(isDailyCandidate)
    .sort(
      (a, b) =>
        roadDifficulty(a) - roadDifficulty(b) ||
        (a.final?.place ?? 0) - (b.final?.place ?? 0) ||
        b.year - a.year ||
        a.id.localeCompare(b.id),
    );

/** 32-bit string hash and mulberry32, so a stage's shuffle is fixed. */
const seeded = (seed: string) => {
  let h = 1779033703 ^ seed.length;

  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }

  let a = h >>> 0;

  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);

    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** A fixed shuffle, so a stage doesn't read as a sorted list. */
export const shuffleStage = (ids: readonly string[]): string[] => {
  const out = [...ids];
  const random = seeded(out.join(','));

  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));

    [out[i], out[j]] = [out[j], out[i]];
  }

  return out;
};

/** Cuts a list into `parts` runs whose lengths differ by one at most. */
const cut = <T>(items: readonly T[], parts: number): T[][] => {
  const out: T[][] = [];
  let from = 0;

  for (let i = 0; i < parts; i += 1) {
    const to = Math.round(((i + 1) * items.length) / parts);

    out.push(items.slice(from, to));
    from = to;
  }

  return out;
};

/** The road laid from scratch: ten chapters, each in stages of about 20. */
export const layRoad = (entries: readonly TriviaEntry[]): RoadFile => {
  const ids = roadOrder(entries).map((entry) => entry.id);
  const chapters = cut(ids, ROAD_CHAPTER_POINTS.length).map((chapter) =>
    cut(chapter, Math.max(1, Math.round(chapter.length / ROAD_STAGE_SIZE))).map(
      shuffleStage,
    ),
  );

  return { chapters, bonus: [] };
};

/**
 * The road with any candidate not on it yet (a new contest's entries) added
 * as a stage of its year, easiest first. Nothing already on it moves.
 */
export const extendRoad = (
  file: RoadFile,
  entries: readonly TriviaEntry[],
): RoadFile => {
  const placed = new Set([
    ...file.chapters.flat(2),
    ...file.bonus.flatMap((stage) => stage.ids),
  ]);
  const fresh = roadOrder(entries).filter((entry) => !placed.has(entry.id));
  const years = [...new Set(fresh.map((entry) => entry.year))].sort();

  return {
    chapters: file.chapters,
    bonus: [
      ...file.bonus,
      ...years.map((year) => ({
        year,
        ids: fresh.filter((entry) => entry.year === year).map((e) => e.id),
      })),
    ],
  };
};

/** A fingerprint of the laid road, which the tests hold the file to. */
export const roadFingerprint = (file: RoadFile): string => {
  let h = 2166136261;
  const text = file.chapters.map((c) => c.map((s) => s.join(',')).join('|'));

  text
    .join('#')
    .split('')
    .forEach((char) => {
      h ^= char.charCodeAt(0);
      h = Math.imul(h, 16777619);
    });

  return (h >>> 0).toString(16).padStart(8, '0');
};

/* ---------- playing it (the app) ---------- */

export type RoadStage = {
  /** Position on the road, from 0; bonus stages come after the chapters. */
  index: number;
  /** Its chapter (0–9), or null for a year's bonus stage. */
  chapter: number | null;
  /** The stage's number as shown ("Stage 7"), or its year for a bonus. */
  label: number;
  ids: string[];
  /** The road number of its first tile (1-based). */
  first: number;
};

export type RoadChapter = { index: number; points: number; stages: number[] };

export type Road = {
  stages: RoadStage[];
  chapters: RoadChapter[];
  /** Where each tile sits. */
  tiles: Map<string, { number: number; stage: number }>;
  total: number;
};

export const buildRoad = (file: RoadFile): Road => {
  const stages: RoadStage[] = [];
  const chapters: RoadChapter[] = [];
  let number = 1;

  file.chapters.forEach((chapter, c) => {
    chapters.push({
      index: c,
      points: ROAD_CHAPTER_POINTS[c] ?? 12,
      stages: [],
    });
    chapter.forEach((ids) => {
      chapters[c].stages.push(stages.length);
      stages.push({
        index: stages.length,
        chapter: c,
        label: stages.length + 1,
        ids,
        first: number,
      });
      number += ids.length;
    });
  });
  file.bonus.forEach(({ year, ids }) => {
    stages.push({
      index: stages.length,
      chapter: null,
      label: year,
      ids,
      first: number,
    });
    number += ids.length;
  });

  const tiles = new Map<string, { number: number; stage: number }>();

  stages.forEach((stage) =>
    stage.ids.forEach((id, i) =>
      tiles.set(id, { number: stage.first + i, stage: stage.index }),
    ),
  );

  return { stages, chapters, tiles, total: number - 1 };
};

/** Finished tiles a stage needs before the next one opens: three in four. */
export const openAtOf = (size: number) => Math.ceil(size * 0.75);

/** From which clue "still fits" opens on a tile: 3 early on, then 5. */
export const roadStillFitsFrom = (chapter: number | null) =>
  chapter !== null && chapter < 3 ? 3 : 5;

export type RoadStageState = {
  done: number;
  points: number;
  open: boolean;
};

export type RoadState = {
  stages: RoadStageState[];
  /** Per chapter: tiles finished, points, and whether the next opened. */
  chapters: { done: number; points: number; reached: boolean }[];
  done: number;
  points: number;
  /** The first tile not finished in an open stage, in road order. */
  next: string | null;
  /** The chapter the player is in: the next tile's (the last when done). */
  current: number;
};

/**
 * Where the player is: what's finished and won, which stages are open (the
 * first always; each next one once three in four of the one before are
 * finished; a year's bonus stage always), the next tile and the chapter.
 */
export const roadStateOf = (
  road: Road,
  results: Record<string, number> | undefined,
): RoadState => {
  const won = results ?? {};
  const stages: RoadStageState[] = [];

  road.stages.forEach((stage, i) => {
    const finished = stage.ids.filter((id) => won[id] !== undefined);
    const before = stages[i - 1];
    const prev = road.stages[i - 1];
    const open =
      i === 0 ||
      stage.chapter === null ||
      (!!before && before.open && before.done >= openAtOf(prev.ids.length));

    stages.push({
      done: finished.length,
      points: finished.reduce((sum, id) => sum + (won[id] ?? 0), 0),
      open,
    });
  });

  const chapters = road.chapters.map((chapter) => {
    const own = chapter.stages.map((s) => stages[s]);
    const last = chapter.stages[chapter.stages.length - 1] ?? 0;
    const after = stages[last + 1];
    const lastDone =
      stages[last].done >= openAtOf(road.stages[last].ids.length);

    return {
      done: own.reduce((sum, s) => sum + s.done, 0),
      points: own.reduce((sum, s) => sum + s.points, 0),
      reached:
        after && road.stages[last + 1].chapter !== null ? after.open : lastDone,
    };
  });

  // Bonus stages first: they're new and short.
  const order = [
    ...road.stages.filter((s) => s.chapter === null),
    ...road.stages.filter((s) => s.chapter !== null),
  ];
  const nextStage = order.find(
    (s) => stages[s.index].open && stages[s.index].done < s.ids.length,
  );
  const next = nextStage?.ids.find((id) => won[id] === undefined) ?? null;
  const nextChapter = next
    ? road.stages[road.tiles.get(next)?.stage ?? 0].chapter
    : null;
  const unreached = chapters.findIndex((chapter) => !chapter.reached);
  const current =
    nextChapter ?? (unreached === -1 ? road.chapters.length - 1 : unreached);

  return {
    stages,
    chapters,
    done: stages.reduce((sum, s) => sum + s.done, 0),
    points: stages.reduce((sum, s) => sum + s.points, 0),
    next,
    current,
  };
};

/** The tile after `id` to play: the next unfinished one in an open stage. */
export const nextTileAfter = (
  road: Road,
  results: Record<string, number> | undefined,
  id: string,
): string | null => {
  const state = roadStateOf(road, results);
  const at = road.tiles.get(id);

  if (at) {
    const stage = road.stages[at.stage];
    const rest = stage.ids
      .slice(at.number - stage.first + 1)
      .find((other) => results?.[other] === undefined);

    if (rest) return rest;
  }

  return state.next;
};
