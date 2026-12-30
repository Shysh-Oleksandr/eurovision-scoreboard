import { describe, expect, it } from 'vitest';

import {
  PREVIEW_ROW_COUNT,
  PREVIEW_VIEWS,
  previewBoardRows,
  previewOrder,
  shownCodes,
} from './previewBoardRows';

const mineOf = (view: (typeof PREVIEW_VIEWS)[number]) =>
  previewBoardRows(view, 'UA').findIndex((row) => row.isMine);

describe('the preview’s rows', () => {
  it.each(PREVIEW_VIEWS)('%s: eight rows by points, one of them yours', (v) => {
    const rows = previewBoardRows(v, 'ua');

    expect(rows).toHaveLength(PREVIEW_ROW_COUNT);
    expect(rows.filter((row) => row.isMine).map((row) => row.code)).toEqual([
      'UA',
    ]);
    expect(rows.map((row) => row.points)).toEqual(
      rows.map((row) => row.points).sort((a, b) => b - a),
    );
  });

  it('never shows your country twice', () => {
    PREVIEW_VIEWS.forEach((view) => {
      ['SE', 'BA', 'gb', 'FR'].forEach((country) => {
        const codes = previewBoardRows(view, country).map((row) => row.code);

        expect(new Set(codes).size).toBe(codes.length);
      });
    });
  });

  it('starts your row third in Jury, without points', () => {
    expect(mineOf('jury')).toBe(2);
    expect(previewBoardRows('jury', 'UA')[2].lastPoints).toBeNull();
  });

  it('shows one of each kind when there’s room for three', () => {
    const states = (view: (typeof PREVIEW_VIEWS)[number]) => {
      const rows = previewBoardRows(view, 'UA');
      const shown = shownCodes(view, rows, 3);

      return rows
        .filter((row) => shown.has(row.code))
        .map((row) =>
          row.isMine
            ? 'mine'
            : row.isVotingCountry
            ? 'giving'
            : row.lastPoints !== null && row.state === 'jury'
            ? 'got'
            : row.state,
        );
    };

    expect(states('jury')).toEqual(['got', 'mine', 'giving']);
    expect(states('televote')).toEqual([
      'televoteFinished',
      'mine',
      'televoteUnfinished',
    ]);
    expect(states('unqualified')).toEqual([
      'televoteFinished',
      'mine',
      'unqualified',
    ]);
  });
});

describe('points given to your row', () => {
  const rows = previewBoardRows('jury', 'UA');
  const place = (given: number) => previewOrder(rows, given).indexOf('UA') + 1;

  it('a 12 takes the lead, a 10 too, less doesn’t', () => {
    expect([1, 4, 5, 8, 10, 12].map(place)).toEqual([3, 3, 2, 2, 1, 1]);
  });

  it('keeps everyone else in order', () => {
    expect(previewOrder(rows, 12).slice(0, 4)).toEqual([
      'UA',
      'BA',
      'TR',
      'GB',
    ]);
  });
});
