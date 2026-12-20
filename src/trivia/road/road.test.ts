import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { isDailyCandidate } from '../daily/pools';
import { TriviaData, TriviaEntry } from '../triviaIndex';

import {
  ROAD_CHAPTER_POINTS,
  RoadFile,
  buildRoad,
  extendRoad,
  layRoad,
  nextTileAfter,
  openAtOf,
  roadDifficulty,
  roadFingerprint,
  roadStateOf,
  roadStillFitsFrom,
} from './road';
import { ROAD_LOCK } from './roadLock';

/*
 * The road to douze points (public/data/trivia/road.json,
 * `yarn gen:trivia-road`) against the lock and its rules, and the state the
 * map shows: open stages, the next tile, chapters reached.
 */

const triviaDir = path.join(process.cwd(), 'public', 'data', 'trivia');
const data = JSON.parse(
  fs.readFileSync(path.join(triviaDir, 'esc-trivia.json'), 'utf8'),
) as TriviaData;
const file = JSON.parse(
  fs.readFileSync(path.join(triviaDir, 'road.json'), 'utf8'),
) as RoadFile;
const byId = new Map(data.entries.map((entry) => [entry.id, entry]));
const road = buildRoad(file);

const mean = (values: number[]) =>
  values.reduce((sum, v) => sum + v, 0) / values.length;

describe('the road file', () => {
  it('keeps its laid order (the lock)', () => {
    expect(file.chapters.flat(2)).toHaveLength(ROAD_LOCK.tiles);
    expect(roadFingerprint(file)).toBe(ROAD_LOCK.fingerprint);
  });

  it('holds every candidate exactly once, and nothing else', () => {
    const ids = [...file.chapters.flat(2), ...file.bonus.flatMap((s) => s.ids)];
    const candidates = data.entries.filter(isDailyCandidate).map((e) => e.id);

    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual([...candidates].sort());
  });

  it('has ten chapters named on the ladder, in stages of about 20', () => {
    expect(file.chapters).toHaveLength(ROAD_CHAPTER_POINTS.length);
    file.chapters.flat().forEach((stage) => {
      expect(stage.length).toBeGreaterThanOrEqual(15);
      expect(stage.length).toBeLessThanOrEqual(25);
    });
  });

  it('gets harder chapter by chapter', () => {
    const hardness = file.chapters.map((chapter) =>
      mean(chapter.flat().map((id) => roadDifficulty(byId.get(id)!))),
    );

    hardness.slice(1).forEach((value, i) => {
      expect(value).toBeGreaterThanOrEqual(hardness[i]);
    });
    // The first chapter is recent and high up: winners and top 5s since 2016.
    const first = file.chapters[0].flat().map((id) => byId.get(id)!);

    expect(mean(first.map((e) => e.final!.place!))).toBeLessThan(5);
    expect(mean(first.map((e) => e.year))).toBeGreaterThan(2014);
  });

  it('is laid the same way every time', () => {
    expect(roadFingerprint(layRoad(data.entries))).toBe(ROAD_LOCK.fingerprint);
  });
});

describe('extending the road', () => {
  it('adds a new contest as a stage of its year and moves nothing', () => {
    const extra: TriviaEntry[] = [
      {
        id: '2027-SE',
        year: 2027,
        code: 'SE',
        artist: 'A',
        song: 'B',
        final: { running: 1, place: 1, points: 400 },
      },
      {
        id: '2027-NO',
        year: 2027,
        code: 'NO',
        artist: 'C',
        song: 'D',
        final: { running: 2, place: 2, points: 300 },
      },
    ];
    const next = extendRoad(file, [...data.entries, ...extra]);

    expect(next.chapters).toBe(file.chapters);
    expect(next.bonus).toEqual([
      ...file.bonus,
      { year: 2027, ids: ['2027-SE', '2027-NO'] },
    ]);
    expect(extendRoad(next, [...data.entries, ...extra])).toEqual(next);
  });
});

describe('the road state', () => {
  const [first, second] = road.stages;
  const finish = (ids: string[], points = 12) =>
    Object.fromEntries(ids.map((id) => [id, points]));

  it('opens with the first stage and its first tile', () => {
    const state = roadStateOf(road, {});

    expect(state.stages[0].open).toBe(true);
    expect(state.stages[1].open).toBe(false);
    expect(state.next).toBe(first.ids[0]);
    expect(state.current).toBe(0);
    expect(road.tiles.get(first.ids[0])?.number).toBe(1);
    expect(road.total).toBe(ROAD_LOCK.tiles);
  });

  it('opens the next stage at three in four, misses included', () => {
    const need = openAtOf(first.ids.length);
    const almost = finish(first.ids.slice(0, need - 1), 0);

    expect(roadStateOf(road, almost).stages[1].open).toBe(false);

    const enough = { ...almost, [first.ids[need - 1]]: 0 };
    const state = roadStateOf(road, enough);

    expect(state.stages[1].open).toBe(true);
    expect(state.stages[2].open).toBe(false);
    // The rest of the first stage comes before the second's.
    expect(state.next).toBe(first.ids[need]);
  });

  it('counts tiles and points, and moves to the next stage when one is full', () => {
    const results = { ...finish(first.ids), [second.ids[0]]: 8 };
    const state = roadStateOf(road, results);

    expect(state.done).toBe(first.ids.length + 1);
    expect(state.points).toBe(first.ids.length * 12 + 8);
    expect(state.next).toBe(second.ids[1]);
  });

  it('reaches a chapter when the next chapter opens', () => {
    const [chapter] = road.chapters;
    const results = Object.fromEntries(
      chapter.stages.flatMap((s) =>
        road.stages[s].ids.map((id) => [id, 10] as const),
      ),
    );
    const state = roadStateOf(road, results);
    const [nextFirst] = road.chapters[1].stages;

    expect(state.chapters[0].reached).toBe(true);
    expect(state.chapters[1].reached).toBe(false);
    expect(state.stages[nextFirst].open).toBe(true);
    expect(state.current).toBe(1);
  });

  it('offers the next tile after one, in its stage first', () => {
    const results = finish([first.ids[0]]);

    expect(nextTileAfter(road, results, first.ids[0])).toBe(first.ids[1]);
    expect(
      nextTileAfter(road, { ...results, [first.ids[1]]: 5 }, first.ids[0]),
    ).toBe(first.ids[2]);
  });

  it('opens still fits from clue 3 in the first three chapters, then 5', () => {
    expect(roadStillFitsFrom(0)).toBe(3);
    expect(roadStillFitsFrom(2)).toBe(3);
    expect(roadStillFitsFrom(3)).toBe(5);
    expect(roadStillFitsFrom(null)).toBe(5);
  });
});
