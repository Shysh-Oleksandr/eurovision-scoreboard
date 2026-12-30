import type {
  Design,
  DesignElement,
  MeetingsElement,
  RecordListElement,
  YearStripElement,
} from '../model/design';

import {
  ASPECT_RATIO_PRESETS,
  ShareImageAspectRatio,
} from '@/state/generalStore';

/*
 * History's share images (docs/history.md §12, `.impeccable/mocks/
 * history-v3.html`): a country's year strip, two countries' votes, one of
 * the records. On the theme's own surface laid over its background, with the
 * format as the only choice. Everything is placed from the canvas size and
 * the number of rows, so an export is the same everywhere; only text that
 * can wrap (a pair's sentences) sits in a stack.
 */

const { LANDSCAPE, PORTRAIT } = ShareImageAspectRatio;

const base = {
  x: 0,
  y: 0,
  rotation: 0,
  opacity: 1,
  locked: false,
  hidden: false,
};
const WHITE = '#ffffff';
const SOFT = 'rgba(255, 255, 255, 0.82)';

/** A font size at which `text` fits `width` on one line (bold UI fonts run to about 0.62 em a letter). */
const fitFont = (text: string, max: number, width: number) =>
  Math.min(max, Math.floor(width / (text.length * 0.62)));

/** Whether `text` needs a second line. */
const linesOf = (text: string, fontSize: number, width: number) =>
  Math.ceil((text.length * fontSize * 0.58) / width);

const text = (
  id: string,
  value: string,
  box: { x?: number; y?: number; w?: number },
  fontSize: number,
  fontWeight: number,
  options: {
    color?: string;
    align?: 'left' | 'center' | 'right';
    lineHeight?: number;
    marginTop?: number;
  } = {},
): DesignElement => ({
  ...base,
  ...box,
  id,
  type: 'text',
  text: value,
  fontSize,
  fontWeight,
  color: options.color ?? WHITE,
  align: options.align ?? 'left',
  uppercase: false,
  shadow: null,
  lineHeight: options.lineHeight ?? 1.1,
  fontSlot: 'ui',
  marginTop: options.marginTop ?? 0,
});

const flag = (
  id: string,
  code: string,
  box: { x?: number; y?: number; w: number; h: number },
  image?: string,
): DesignElement => ({
  ...base,
  ...box,
  ...(image ? { flag: image } : {}),
  id,
  type: 'flag',
  countryCode: code,
  shape: 'rect',
  use2026WhiteHeart: false,
});

const frame = (
  name: string,
  aspectRatio: ShareImageAspectRatio,
  elements: (size: { width: number; height: number }) => DesignElement[],
): Design => {
  const { width, height } = ASPECT_RATIO_PRESETS[aspectRatio];

  return {
    id: 'template-history',
    name,
    version: 1,
    canvas: {
      width,
      height,
      autoSize: false,
      background: [
        { kind: 'theme-bg', opacity: 1 },
        { kind: 'theme-surface', opacity: 0.82 },
      ],
    },
    data: { source: 'provided' },
    elements: [
      ...elements({ width, height }),
      {
        ...base,
        id: 'branding',
        type: 'branding',
        fontSize: 17,
        y: height - 52,
        w: width,
      },
    ],
  };
};

/** Where the picture ends and the branding begins. */
const FOOT = 74;

export interface HistoryCountryTemplate {
  code: string;
  /** A custom entry's own flag image. */
  flag?: string;
  name: string;
  /** "at Eurovision". */
  contest: string;
  /** "58 appearances", "7 wins", "the last in 1996": never broken inside. */
  numbers: string[];
  cells: YearStripElement['cells'];
  /** A fan's own contests instead of years. */
  rows?: YearStripElement['rows'];
  decadeLabels: string[];
  dqLabel: string;
  legend: YearStripElement['legend'];
}

/** A country: its year strip, one line in Wide, a row per decade otherwise. */
export const buildCountryDesign = (
  aspectRatio: ShareImageAspectRatio,
  input: HistoryCountryTemplate,
): Design =>
  frame(input.name, aspectRatio, ({ width, height }) => {
    const wide = aspectRatio === LANDSCAPE;
    const pad = wide ? 52 : 44;
    const nameX = pad + 130;
    const numbersWidth = wide ? 470 : width - pad * 2;
    const nameWidth =
      (wide ? width - pad - numbersWidth - 24 : width - pad) - nameX;
    const nameFont = fitFont(input.name, wide ? 60 : 54, nameWidth);
    const numbersFont = wide ? 27 : 25;
    const [first, ...rest] = input.numbers;
    const oneLine = input.numbers.join(', ');
    const broken =
      wide || linesOf(oneLine, numbersFont, numbersWidth) > 1
        ? [[first, ...rest.slice(0, 1)].join(', '), rest.slice(1).join(', ')]
            .filter(Boolean)
            .join(',\n')
        : oneLine;
    const numbersLines = broken.split('\n').length;
    const numbersFit = Math.min(
      numbersFont,
      ...broken.split('\n').map((l) => fitFont(l, numbersFont, numbersWidth)),
    );
    const stripY = wide ? 152 : 150 + numbersLines * numbersFont * 1.3;
    const anyWin = input.cells.some((cell) => cell.kind === 'won');
    const inset = wide && !anyWin ? 46 : 0;

    return [
      flag('flag', input.code, { x: pad, y: 44, w: 108, h: 72 }, input.flag),
      text(
        'name',
        input.name,
        { x: nameX, y: 44 + (54 - nameFont) / 2, w: nameWidth + 20 },
        nameFont,
        800,
        { lineHeight: 1 },
      ),
      text(
        'contest',
        input.contest,
        { x: nameX + 2, y: 102, w: nameWidth },
        21,
        600,
        { color: SOFT, lineHeight: 1.1 },
      ),
      text(
        'numbers',
        broken,
        wide
          ? { x: width - pad - numbersWidth, y: 48, w: numbersWidth }
          : { x: pad, y: 138, w: numbersWidth },
        numbersFit,
        700,
        { align: wide ? 'right' : 'left', lineHeight: 1.3 },
      ),
      {
        ...base,
        id: 'strip',
        type: 'yearStrip',
        layout: wide ? 'line' : 'decades',
        x: pad,
        y: stripY + inset,
        w: width - pad * 2,
        h: height - FOOT - 14 - stripY - inset * 1.5,
        cells: input.cells,
        ...(input.rows ? { rows: input.rows } : {}),
        decadeLabels: input.decadeLabels,
        dqLabel: input.dqLabel,
        legend: input.legend,
      },
    ];
  });

export interface HistoryPairSide {
  from: string;
  to: string;
  /** "Cyprus gives Greece". */
  title: string;
  /** "14.1"; none for countries that only met before 1975. */
  average?: string;
  /** "points a meeting, with 43 twelves since 1981". */
  line?: string;
}

export interface HistoryPairTemplate {
  name: string;
  left: HistoryPairSide;
  right: HistoryPairSide;
  /** "Their last 10 meetings, jury nearest the year". */
  caption: string;
  rows: MeetingsElement['rows'];
  scale: number;
}

/** "points a meeting," / "with 43 twelves since 1981": no year left alone. */
const brokenLine = (line: string) => line.replace(/([,.]) /, '$1\n');

const ARROW = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
)}`;

/** Two countries: what each gives the other, and their last meetings. */
export const buildPairDesign = (
  aspectRatio: ShareImageAspectRatio,
  input: HistoryPairTemplate,
): Design =>
  frame(input.name, aspectRatio, ({ width, height }) => {
    const wide = aspectRatio === LANDSCAPE;
    const pad = wide ? 52 : 44;
    const sideWidth = wide ? 268 : (width - pad * 2 - 20) / 2;
    const titleFont = wide ? 25 : 22;
    const bigFont = wide ? 96 : 78;
    const lineFont = wide ? 19 : 17;
    const sideHeight = (side: HistoryPairSide) =>
      52 +
      14 +
      linesOf(side.title, titleFont, sideWidth) * titleFont * 1.15 +
      (side.average ? 8 + bigFont : 0) +
      (side.line
        ? 6 +
          brokenLine(side.line)
            .split('\n')
            .reduce((n, l) => n + linesOf(l, lineFont, sideWidth), 0) *
            lineFont *
            1.35
        : 0);
    const top = wide
      ? 0
      : Math.max(sideHeight(input.left), sideHeight(input.right)) + 22;
    const area = wide
      ? {
          x: pad + sideWidth + 30,
          w: width - (pad + sideWidth + 30) * 2,
          y: 44,
        }
      : { x: pad, w: width - pad * 2, y: 42 + top };

    const side = (
      id: string,
      data: HistoryPairSide,
      align: 'left' | 'right',
    ): DesignElement => ({
      ...base,
      id,
      type: 'stack',
      direction: 'column',
      align: align === 'left' ? 'start' : 'end',
      justify: 'start',
      gap: 0,
      paddingX: 0,
      paddingY: 0,
      fillCanvas: false,
      x: align === 'left' ? pad : width - pad - sideWidth,
      y: 42,
      w: sideWidth,
      h: wide ? height - FOOT - 42 : top,
      children: [
        {
          ...base,
          id: `${id}-flags`,
          type: 'stack',
          direction: 'row',
          align: 'center',
          justify: 'start',
          gap: 10,
          paddingX: 0,
          paddingY: 0,
          fillCanvas: false,
          w: 200,
          h: 52,
          children: [
            flag(`${id}-from`, data.from, { w: 78, h: 52 }),
            {
              ...base,
              id: `${id}-arrow`,
              type: 'image',
              src: ARROW,
              fit: 'contain',
              radius: 0,
              mask: 'none',
              w: 24,
              h: 24,
            },
            flag(`${id}-to`, data.to, { w: 78, h: 52 }),
          ],
        },
        text(`${id}-title`, data.title, {}, titleFont, 800, {
          align,
          lineHeight: 1.15,
          marginTop: 14,
        }),
        ...(data.average
          ? [
              text(`${id}-average`, data.average, {}, bigFont, 800, {
                align,
                lineHeight: 1,
                marginTop: 8,
              }),
            ]
          : []),
        ...(data.line
          ? [
              text(`${id}-line`, brokenLine(data.line), {}, lineFont, 600, {
                align,
                color: SOFT,
                lineHeight: 1.35,
                marginTop: 6,
              }),
            ]
          : []),
      ],
    });

    return [
      side('left', input.left, 'left'),
      side('right', input.right, 'right'),
      text(
        'caption',
        input.caption,
        { x: area.x, y: area.y, w: area.w },
        fitFont(input.caption, 17, area.w),
        700,
        { align: 'center', color: SOFT },
      ),
      {
        ...base,
        id: 'meetings',
        type: 'meetings',
        x: area.x,
        y: area.y + 30,
        w: area.w,
        h: height - FOOT - area.y - 30,
        rows: input.rows,
        scale: input.scale,
      },
    ];
  });

export interface HistoryRecordTemplate {
  title: string;
  /** "Eurovision, 1956 to 2026". */
  subtitle: string;
  rows: RecordListElement['rows'];
  /** Nul points in finals: every flag instead of rows. */
  grid?: boolean;
}

/** One of the records, whole: its ties too. */
export const buildRecordDesign = (
  aspectRatio: ShareImageAspectRatio,
  input: HistoryRecordTemplate,
): Design =>
  frame(input.title, aspectRatio, ({ width, height }) => {
    const wide = aspectRatio === LANDSCAPE;
    const tall = aspectRatio === PORTRAIT;
    const pad = wide ? 52 : 44;
    const w = width - pad * 2;
    const titleFont = fitFont(input.title, 46, w);
    const count = input.rows.length;
    const columns = input.grid
      ? wide
        ? 10
        : tall
        ? 6
        : 7
      : count > (wide ? 5 : tall ? 14 : 10)
      ? 2
      : 1;
    const y = 134;

    return [
      text('title', input.title, { x: pad, y: 42, w }, titleFont, 800, {
        lineHeight: 1.05,
      }),
      text(
        'subtitle',
        input.subtitle,
        { x: pad, y: 96, w },
        fitFont(input.subtitle, 20, w),
        600,
        { color: SOFT },
      ),
      {
        ...base,
        id: 'records',
        type: 'recordList',
        layout: input.grid ? 'grid' : 'rows',
        columns,
        x: pad,
        y,
        w,
        h: height - FOOT - y,
        rows: input.rows,
      },
    ];
  });
