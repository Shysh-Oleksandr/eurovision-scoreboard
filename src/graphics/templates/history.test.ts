import { describe, expect, it } from 'vitest';

import { DesignElement, isStack, parseDesign } from '../model/design';

import {
  buildCountryDesign,
  buildPairDesign,
  buildRecordDesign,
  HistoryCountryTemplate,
} from './history';

import {
  ASPECT_RATIO_PRESETS,
  ShareImageAspectRatio,
} from '@/state/generalStore';

const FORMATS = [
  ShareImageAspectRatio.LANDSCAPE,
  ShareImageAspectRatio.SQUARE,
  ShareImageAspectRatio.PORTRAIT,
];
const country = (
  over: Partial<HistoryCountryTemplate> = {},
): HistoryCountryTemplate => ({
  code: 'IE',
  name: 'Ireland',
  contest: 'at Eurovision',
  numbers: ['58 appearances', '7 wins', 'the last in 1996'],
  cells: Array.from({ length: 71 }, (_, i) => ({
    year: 1956 + i,
    kind: i === 14 ? ('won' as const) : ('final' as const),
    place: i === 14 ? 1 : 12,
  })),
  decadeLabels: ['1950s'],
  dqLabel: 'DQ',
  legend: [{ kind: 'won', label: 'Won' }],
  ...over,
});
const row = (i: number) => ({
  code: 'IE',
  name: 'Ireland',
  rank: i,
  value: '7',
  tone: 'douze' as const,
  line: `${1950 + i}`,
});
const find = (elements: DesignElement[], id: string): DesignElement => {
  const all = elements.flatMap((el) => [
    el,
    ...(isStack(el) ? el.children : []),
  ]);
  const el = all.find((e) => e.id === id);

  if (!el) throw new Error(id);

  return el;
};

describe("History's share images", () => {
  it.each(FORMATS)(
    'stay inside the canvas and above the branding (%s)',
    (f) => {
      const { width, height } = ASPECT_RATIO_PRESETS[f];
      const side = {
        from: 'BA',
        to: 'CS',
        title: 'Bosnia & Herzegovina gives Serbia & Montenegro',
        average: '10.4',
        line: 'points a meeting in the televotes, with 12 twelves since 2016',
      };
      const designs = [
        buildCountryDesign(f, country()),
        buildCountryDesign(
          f,
          country({
            name: 'Bosnia & Herzegovina',
            numbers: ['19 appearances', 'no wins', 'best place 3rd (2006)'],
          }),
        ),
        buildPairDesign(f, {
          name: 'x',
          left: side,
          right: side,
          caption: 'Their last 10 meetings, jury nearest the year',
          rows: [],
          scale: 26,
        }),
        ...[1, 7, 8, 13, 24].map((n) =>
          buildRecordDesign(f, {
            title: 'Most appearances without a win',
            subtitle: 'Junior Eurovision, 2003 to 2025',
            rows: Array.from({ length: n }, (_, i) => row(i)),
          }),
        ),
        buildRecordDesign(f, {
          title: 'Nul',
          subtitle: 'x',
          grid: true,
          rows: Array.from({ length: 37 }, (_, i) => row(i)),
        }),
      ];

      for (const design of designs) {
        // The document is one the studio can read back.
        expect(parseDesign(JSON.parse(JSON.stringify(design)))).toBeTruthy();

        const branding = find(design.elements, 'branding');

        for (const el of design.elements) {
          expect(el.x, el.id).toBeGreaterThanOrEqual(0);
          expect(el.x + (el.w ?? 0), el.id).toBeLessThanOrEqual(width);
          if (el.id === 'branding' || el.h === undefined) continue;
          expect(el.h, el.id).toBeGreaterThan(
            120 * (el.type === 'flag' ? 0.5 : 1),
          );
          expect(el.y + el.h, el.id).toBeLessThanOrEqual(branding.y);
          expect(el.y + el.h, el.id).toBeLessThanOrEqual(height);
        }
      }
    },
  );

  it('breaks the numbers between them, never inside one', () => {
    const wide = buildCountryDesign(ShareImageAspectRatio.LANDSCAPE, country());

    expect(find(wide.elements, 'numbers')).toMatchObject({
      text: '58 appearances, 7 wins,\nthe last in 1996',
      align: 'right',
    });

    const square = buildCountryDesign(ShareImageAspectRatio.SQUARE, country());

    expect(find(square.elements, 'numbers')).toMatchObject({
      text: '58 appearances, 7 wins, the last in 1996',
    });
  });

  it('puts long lists in two columns', () => {
    const columns = (f: ShareImageAspectRatio, n: number) =>
      find(
        buildRecordDesign(f, {
          title: 'x',
          subtitle: 'x',
          rows: Array.from({ length: n }, (_, i) => row(i)),
        }).elements,
        'records',
      );

    expect(columns(ShareImageAspectRatio.LANDSCAPE, 13)).toMatchObject({
      columns: 2,
    });
    expect(columns(ShareImageAspectRatio.PORTRAIT, 13)).toMatchObject({
      columns: 1,
    });
  });

  it('leaves out an average two countries never had', () => {
    const none = { from: 'BE', to: 'NL', title: 'Belgium gives Netherlands' };
    const design = buildPairDesign(ShareImageAspectRatio.SQUARE, {
      name: 'x',
      left: none,
      right: none,
      caption: 'Their only meeting',
      rows: [{ year: 1960, stage: 'Final', left: [2], right: null }],
      scale: 13,
    });
    const left = find(design.elements, 'left');

    expect(isStack(left) && left.children.map((el) => el.id)).toEqual([
      'left-flags',
      'left-title',
    ]);
  });
});
