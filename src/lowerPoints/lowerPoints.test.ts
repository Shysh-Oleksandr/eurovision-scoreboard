import gsap from 'gsap';
import { describe, expect, it } from 'vitest';

import { getExit, getListEntrance, slantedClip } from './entrances';
import { fitLowerPointsList } from './fit';
import { buildLowerPointsList } from './rows';
import { presentationTimings, RANDOM_TIMINGS } from './timings';

import { EventStage, PointsItem, StageVotingMode } from '@/models';
import { getJuryPointsGroup } from '@/state/scoreboard/juryPointsGroup';
import type { Vote } from '@/state/scoreboard/types';

/* The list of lower points (docs/lower-points-list.md): its pure parts. */

const system = (values: number[], special: number[] = [12]): PointsItem[] =>
  values.map((value, id) => ({
    id,
    value,
    showDouzePoints: special.includes(value),
  }));

const ESC = system([1, 2, 3, 4, 5, 6, 7, 8, 10, 12]);

const ballotOf = (points: PointsItem[], codes?: string[]): Vote[] =>
  points.map((item, i) => ({
    countryCode: codes?.[i] ?? `C${i}`,
    points: item.value,
    pointsId: item.id,
    showDouzePointsAnimation: item.showDouzePoints,
  })) as Vote[];

const stage = (over: Partial<EventStage> = {}) =>
  ({
    votingMode: StageVotingMode.JURY_AND_TELEVOTE,
    isJuryVoting: true,
    isOver: false,
    countries: Array.from({ length: 30 }, (_, i) => ({
      code: `C${i}`,
      name: `C${i}`,
      points: i * 10,
    })),
    ...over,
  } as EventStage);

const build = (
  pointsSystem: PointsItem[],
  over: Partial<Parameters<typeof buildLowerPointsList>[0]> = {},
) =>
  buildLowerPointsList({
    stage: stage(),
    ballot: ballotOf(pointsSystem),
    pointsSystem,
    votingPointsIndex: 0,
    ...over,
  });

describe('getJuryPointsGroup', () => {
  it('gives the lower points together and a special value alone', () => {
    expect(getJuryPointsGroup(ESC, 0)).toEqual({ startIndex: 0, endIndex: 8 });
    expect(getJuryPointsGroup(ESC, 3)).toEqual({ startIndex: 3, endIndex: 8 });
    expect(getJuryPointsGroup(ESC, 9)).toEqual({ startIndex: 9, endIndex: 9 });
    expect(getJuryPointsGroup(system([1, 2, 3], []), 0).endIndex).toBe(2);
  });
});

describe('buildLowerPointsList', () => {
  it('lists the values before the 12 from the top, with the new totals', () => {
    const list = build(ESC)!;

    expect(list.rows.map((r) => r.points)).toEqual([
      10, 8, 7, 6, 5, 4, 3, 2, 1,
    ]);
    expect(list.rows[0]).toMatchObject({ code: 'C8', total: 90 });
    expect(list).toMatchObject({ nextIndex: 9, nextPoints: 12 });
  });

  it('shows the whole vote when no value is special', () => {
    const list = build(system([1, 2, 3, 4], []))!;

    expect(list.rows).toHaveLength(4);
    expect(list.nextIndex).toBe(3);
  });

  it('adds up the points one entry gets from the voter', () => {
    const points = system([1, 2, 3, 4, 12]);
    const list = build(points, {
      ballot: ballotOf(points, ['C1', 'C1', 'C2', 'C3', 'C4']),
    })!;

    expect(list.rows.map((r) => [r.code, r.points, r.total])).toEqual([
      ['C3', 4, 34],
      ['C1', 3, 13],
      ['C2', 3, 23],
    ]);
  });

  it('adds up ten single points, as in 1957–1974', () => {
    const points = system(Array(10).fill(1));
    const given = ['C1', 'C2', 'C1', 'C3', 'C1', 'C2', 'C1', 'C4', 'C2', 'C3'];
    const list = build(points, { ballot: ballotOf(points, given) })!;

    expect(list.rows.map((r) => [r.code, r.points])).toEqual([
      ['C1', 4],
      ['C2', 3],
      ['C3', 2],
      ['C4', 1],
    ]);
    // Too few entries for a list: straight to the board.
    expect(
      build(points, { ballot: ballotOf(points, Array(10).fill('C1')) }),
    ).toBeNull();
  });

  it('has nothing to show in the other cases', () => {
    expect(build(system([1, 2, 12]))).toBeNull();
    expect(build(system([12, 1, 2, 3]))).toBeNull();
    expect(build(ESC, { votingPointsIndex: 2 })).toBeNull();
    expect(build(ESC, { ballot: undefined })).toBeNull();
    expect(build(ESC, { stage: stage({ isJuryVoting: false }) })).toBeNull();
    expect(build(ESC, { stage: stage({ isOver: true }) })).toBeNull();
    expect(
      build(ESC, {
        stage: stage({ overrides: { juryAnnouncement: 'together' } }),
      }),
    ).toBeNull();
  });
});

describe('fitLowerPointsList', () => {
  // The 2023 board at 1440 × 900, as measured: 40px rows at 1.22.
  const desktop = {
    widthPx: 958,
    heightPx: 658,
    rowHeight: 40,
    boardZoom: 1.1,
    phone: false,
  };
  const phone = {
    widthPx: 374,
    heightPx: 617,
    rowHeight: 28,
    boardZoom: 1,
    phone: true,
  };
  const heightOf = (fit: ReturnType<typeof fitLowerPointsList>, row: number) =>
    fit.zoom * (fit.rowsPerColumn * row + (fit.rowsPerColumn - 1) * fit.gap);

  it('makes nine rows one column, bigger than the board’s', () => {
    const fit = fitLowerPointsList({ ...desktop, count: 9 });

    expect(fit.columns).toBe(1);
    expect(fit.zoom / desktop.boardZoom).toBeGreaterThan(1.3);
  });

  it('has no gaps where the theme’s rows touch', () => {
    const fit = fitLowerPointsList({ ...desktop, count: 9, together: true });

    expect(fit.gap).toBe(0);
    expect(fit.zoom).toBeGreaterThanOrEqual(
      fitLowerPointsList({ ...desktop, count: 9 }).zoom,
    );

    const two = fitLowerPointsList({
      ...desktop,
      count: 25,
      together: true,
      columnGap: 4,
    });

    expect(two.columns).toBe(2);
    expect((two.rowWidth * 2 + 4) * two.zoom).toBeLessThanOrEqual(958.01);
  });

  it('takes two columns only when one doesn’t fit', () => {
    expect(fitLowerPointsList({ ...desktop, count: 12 }).columns).toBe(1);
    expect(fitLowerPointsList({ ...desktop, count: 15 }).columns).toBe(2);
    expect(fitLowerPointsList({ ...phone, count: 15 }).columns).toBe(1);
    expect(fitLowerPointsList({ ...phone, count: 25 }).columns).toBe(2);
  });

  it('never runs out of its place', () => {
    for (const place of [desktop, phone, { ...desktop, heightPx: 320 }]) {
      for (const count of [3, 9, 10, 13, 15, 20, 25, 40, 60]) {
        const fit = fitLowerPointsList({ ...place, count });
        const width =
          fit.zoom *
          (fit.columns * fit.rowWidth +
            (fit.columns - 1) * (place.phone ? 6 : 22));

        expect(heightOf(fit, place.rowHeight)).toBeLessThanOrEqual(
          place.heightPx + 0.01,
        );
        expect(width).toBeLessThanOrEqual(place.widthPx + 0.01);
        expect(fit.columns * fit.rowsPerColumn).toBeGreaterThanOrEqual(count);
      }
    }
  });
});

describe('timings', () => {
  const wipe = getListEntrance('year2023');

  it('brings nine rows in over 2.5 s, longer lists no slower', () => {
    expect(wipe.durationMs(9, RANDOM_TIMINGS.speed)).toBe(2500);
    expect(wipe.durationMs(25, 1)).toBeCloseTo(2500);
    expect(wipe.durationMs(3, 1)).toBe(1300);
  });

  it('follows the presentation’s speed', () => {
    const standard = presentationTimings(2500);
    const fastest = presentationTimings(500);

    expect(standard).toEqual(RANDOM_TIMINGS);
    expect(wipe.durationMs(9, fastest.speed)).toBeGreaterThanOrEqual(1200);
    expect(wipe.durationMs(9, fastest.speed)).toBeLessThan(1500);
    expect(fastest.holdMs).toBe(1000);
    expect(presentationTimings(7000)).toMatchObject({ speed: 1, holdMs: 7000 });
  });

  it('gives every 12 points animation an entrance', () => {
    expect(getListEntrance('heartsGrid')).toBe(wipe);
    expect(getListEntrance(undefined)).toBe(wipe);
    expect(slantedClip(0.5)).toContain('calc(50% + 14px)');
  });

  it('takes the rows out again backwards, and quicker', () => {
    const exit = getExit(wipe);
    const rows = Array.from({ length: 5 }, () => document.createElement('div'));
    const before = gsap.globalTimeline.getChildren(false).length;
    const playing = exit.play(rows, 1);
    const timeline = gsap.globalTimeline.getChildren(false)[
      before
    ] as gsap.core.Timeline;

    expect(timeline.duration() * 1000).toBeCloseTo(exit.durationMs(5, 1));
    expect(exit.durationMs(1, 1)).toBeLessThan(wipe.durationMs(1, 1) / 2);
    expect(exit.durationMs(25, 1)).toBeLessThan(1000);

    // The first row, the last to come in, is the first to go.
    timeline.time(0.43);
    expect(rows[0].style.clipPath).toBe(slantedClip(-0.12));
    expect(rows[4].style.clipPath).not.toBe(slantedClip(-0.12));
    timeline.progress(1);
    rows.forEach((row) => expect(row.style.clipPath).toBe(slantedClip(-0.12)));
    playing.cancel();
    expect(rows[0].style.clipPath).toBe('');
    // An entrance without its own way out goes like the wipe.
    expect(getExit({ ...wipe, exit: undefined })).toBe(exit);
  });

  it('hides the rows at once and leaves them wide open, from the last', () => {
    const rows = Array.from({ length: 9 }, () => document.createElement('div'));
    const clips = () => rows.map((row) => row.style.clipPath);
    const before = gsap.globalTimeline.getChildren(false).length;
    const playing = wipe.play(rows, 1);
    const timeline = gsap.globalTimeline.getChildren(false)[
      before
    ] as gsap.core.Timeline;
    const hidden = slantedClip(-0.12);
    const open = slantedClip(1.12);

    expect(clips()).toEqual(rows.map(() => hidden));
    expect(timeline.duration()).toBeCloseTo(2.5);

    timeline.pause().time(1);
    expect(clips()[8]).toBe(open);
    expect(clips()[0]).toBe(hidden);

    timeline.time(2.5);
    expect(clips()).toEqual(rows.map(() => open));

    playing.cancel();
    expect(clips()).toEqual(rows.map(() => ''));
  });
});
