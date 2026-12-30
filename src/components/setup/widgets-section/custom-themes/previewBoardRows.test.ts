import { describe, expect, it } from 'vitest';

import {
  PREVIEW_VIEWS,
  previewBoardRows,
  type PreviewRowCount,
} from './previewBoardRows';

import { ALL_COUNTRIES } from '@/data/countries/common-countries';

const COUNTS: PreviewRowCount[] = [2, 3, 5];

describe('previewBoardRows', () => {
  it.each(PREVIEW_VIEWS)('%s: totals fall from top to bottom', (view) => {
    for (const count of COUNTS) {
      const points = previewBoardRows(view, 'UA', count).map((r) => r.points);

      expect(points).toHaveLength(count);
      expect(points).toEqual([...points].sort((a, b) => b - a));
    }
  });

  it('keeps the order after a few 12s for the viewer', () => {
    for (const view of ['jury', 'televote'] as const) {
      const points = previewBoardRows(view, 'UA').map((r) =>
        r.isMine ? r.points + 12 * 5 : r.points,
      );

      expect(points).toEqual([...points].sort((a, b) => b - a));
    }
  });

  it('shows one of each kind with three rows', () => {
    const kinds = (view: (typeof PREVIEW_VIEWS)[number], count: 3 | 5) =>
      new Set(
        previewBoardRows(view, 'UA', count).map((r) =>
          [
            r.state,
            !!r.isVotingCountry,
            r.state === 'jury' && !!r.lastPoints,
          ].join(),
        ),
      );

    for (const view of PREVIEW_VIEWS) {
      expect(kinds(view, 3)).toEqual(kinds(view, 5));
    }
  });

  it('has the viewer once, whoever they are, and nobody twice', () => {
    for (const country of ['UA', 'BA', 'tr', 'GB', 'NO', 'SE', 'WW']) {
      for (const view of PREVIEW_VIEWS) {
        const rows = previewBoardRows(view, country);
        const codes = rows.map((r) => r.code);

        expect(new Set(codes).size).toBe(codes.length);
        expect(rows.filter((r) => r.isMine).map((r) => r.code)).toEqual([
          country.toUpperCase(),
        ]);
        expect(
          codes.every((code) => ALL_COUNTRIES.some((c) => c.code === code)),
        ).toBe(true);
      }
    }
  });
});
