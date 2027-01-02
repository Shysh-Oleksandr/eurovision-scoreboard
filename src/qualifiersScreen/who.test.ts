import { describe, expect, it } from 'vitest';

import { fitQualifiers } from './fit';
import { getQualifiers } from './who';

import { Country, EventStage, StageVotingMode } from '@/models';

/** Entries in the board's order; the first `through` go on. */
const heat = (
  board: string[],
  through: number,
  qualifiesTo: EventStage['qualifiesTo'],
  runningOrder: string[] | undefined = [...board].sort(),
): EventStage => ({
  id: 'H1',
  name: 'Heat 1',
  order: 0,
  votingMode: StageVotingMode.TELEVOTE_ONLY,
  countries: board.map(
    (code, i): Country => ({
      code,
      name: code,
      juryPoints: 0,
      televotePoints: 100 - i,
      points: 100 - i,
      lastReceivedPoints: null,
      ...(i < through && { qualifiedFromStageIds: ['H1'] }),
    }),
  ),
  votingCountries: [],
  runningOrder,
  isOver: true,
  isJuryVoting: false,
  qualifiesTo,
});

const later = (id: string, name: string, isLastStage = false) =>
  ({ ...heat([], 0, undefined), id, name, isLastStage } as EventStage);

const read = (stage: EventStage, others: EventStage[]) =>
  getQualifiers(stage, [stage, ...others], undefined);

const GF = later('GF', 'Grand Final', true);
const F = later('F', 'Final', true);
const SC = later('SC', 'Second chance');
const BOARD = ['D', 'B', 'E', 'A', 'C', 'F'];

describe('who is on it', () => {
  it('everyone who goes on, in the running order', () => {
    const stage = heat(BOARD, 3, [{ targetStageId: 'GF', amount: 3 }]);

    expect(read(stage, [GF])).toEqual({
      title: { kind: 'grandFinal' },
      groups: [{ stageName: null, codes: ['B', 'D', 'E'] }],
    });
  });

  it('a national final’s last stage by its own name', () => {
    const stage = heat(BOARD, 3, [{ targetStageId: 'F', amount: 3 }]);

    expect(read(stage, [F])?.title).toEqual({
      kind: 'target',
      stageName: 'Final',
    });
  });

  it('a heading for each destination', () => {
    const stage = heat(BOARD, 4, [
      { targetStageId: 'F', amount: 0, minRank: 1, maxRank: 2 },
      { targetStageId: 'SC', amount: 0, minRank: 3, maxRank: 4 },
    ]);

    expect(read(stage, [SC, F])).toEqual({
      title: { kind: 'stage', stageName: 'Heat 1' },
      groups: [
        { stageName: 'Final', codes: ['B', 'D'] },
        { stageName: 'Second chance', codes: ['A', 'E'] },
      ],
    });
  });

  it('two ranges to the same stage are one group', () => {
    const stage = heat(BOARD, 4, [
      { targetStageId: 'F', amount: 0, minRank: 1, maxRank: 1 },
      { targetStageId: 'SC', amount: 0, minRank: 2, maxRank: 3 },
      { targetStageId: 'F', amount: 0, minRank: 4, maxRank: 4 },
    ]);

    expect(read(stage, [SC, F])?.groups).toEqual([
      { stageName: 'Final', codes: ['A', 'D'] },
      { stageName: 'Second chance', codes: ['B', 'E'] },
    ]);
  });

  it('one destination that isn’t the final, by its name', () => {
    const stage = heat(BOARD, 2, [{ targetStageId: 'SC', amount: 2 }]);

    expect(read(stage, [SC, F])?.title).toEqual({
      kind: 'target',
      stageName: 'Second chance',
    });
  });

  it('nobody before the end, or from a stage that sends nobody on', () => {
    const stage = heat(BOARD, 3, [{ targetStageId: 'GF', amount: 3 }]);

    expect(read({ ...stage, isOver: false }, [GF])).toBeNull();
    expect(read(heat(BOARD, 0, undefined), [])).toBeNull();
  });
});

describe('the size', () => {
  const desktop = (groups: number[], heightPx = 717) =>
    fitQualifiers({
      groups,
      boardColumns: 2,
      boardZoom: 1.25,
      widthPx: 958,
      heightPx,
      rowHeight: 36,
      wantedWidth: 250,
      phone: false,
    });
  /** What the rows take, on screen. */
  const height = (groups: number[], fit: ReturnType<typeof desktop>) => {
    const rows = groups.reduce(
      (sum, count) => sum + Math.ceil(count / fit.columns),
      0,
    );

    return fit.zoom * (rows * 36 + (rows - groups.length) * fit.gap);
  };

  it.each([
    [[1]],
    [[10]],
    [[12]],
    [[2, 1]],
    [[4, 4]],
    [[20]],
    [[10, 5]],
    [[40]],
  ])('%j rows are all in view', (groups) => {
    expect(height(groups, desktop(groups))).toBeLessThanOrEqual(717.01);
  });

  it('one column while its rows are as big as the board’s', () => {
    expect(desktop([1])).toMatchObject({ columns: 1, zoom: 1.25 * 1.45 });
    expect(desktop([10]).columns).toBe(1);
    expect(desktop([10]).zoom).toBeGreaterThan(1.6);
    expect(desktop([12])).toMatchObject({ columns: 1 });
    expect(desktop([12]).zoom).toBeGreaterThan(1.25);
    expect(desktop([20])).toMatchObject({ columns: 2, zoom: 1.25 });
    expect(desktop([40]).columns).toBe(2);
  });

  it('has no gaps where the theme’s rows touch', () => {
    const fit = fitQualifiers({
      groups: [10, 5],
      boardColumns: 2,
      boardZoom: 1.25,
      widthPx: 958,
      heightPx: 717,
      rowHeight: 36,
      wantedWidth: 250,
      phone: false,
      together: true,
      columnGap: 4,
    });

    expect(fit.gap).toBe(0);
    expect(fit.zoom).toBeGreaterThanOrEqual(desktop([10, 5]).zoom);
    expect(height([10, 5], fit)).toBeLessThanOrEqual(717.01);
  });

  it('a row is as wide as the longest name needs, within limits', () => {
    expect(desktop([10]).rowWidth).toBe(310);

    const long = fitQualifiers({
      groups: [10],
      boardColumns: 2,
      boardZoom: 1.25,
      widthPx: 958,
      heightPx: 717,
      rowHeight: 36,
      wantedWidth: 700,
      phone: false,
    });

    expect(long.rowWidth).toBe(430);
  });

  it('a phone’s rows are as wide as the screen', () => {
    const phone = (count: number) =>
      fitQualifiers({
        groups: [count],
        boardColumns: 1,
        boardZoom: 1,
        widthPx: 374,
        heightPx: 560,
        rowHeight: 32,
        wantedWidth: 200,
        phone: true,
      });

    [10, 12, 20].forEach((count) => {
      const { columns, zoom, rowWidth } = phone(count);

      expect(zoom * (columns * rowWidth + (columns - 1) * 6)).toBeCloseTo(374);
    });
    expect(phone(12).columns).toBe(1);
    expect(phone(20).columns).toBe(2);
  });
});
