import { Design, StatsElement, TextElement } from '../model/design';

import { StatsTableType } from '@/models';

export const STATS_MIN_WIDTH = 400;

const PADDING_X = 28;

export interface StatsTemplateInput {
  title: string;
  /** Under the title; left out when empty. */
  subtitle?: string;
  table: StatsTableType;
  showBackgroundImage: boolean;
  /** Only the first places (Summary, Split and Breakdown); absent = all. */
  limit?: number;
  /** Votes: whose points, and which way. */
  country?: string;
  direction?: StatsElement['direction'];
  /** Measured canvas width from the previous render pass (content-sized). */
  measuredWidth: number;
}

const clamp = (min: number, max: number, v: number) =>
  Math.round(Math.max(min, Math.min(max, v)));

/** How the design says which picture it is (`statsElementSchema`). */
const pictureOf = (
  table: StatsTableType,
): Pick<StatsElement, 'table' | 'view'> => {
  switch (table) {
    case StatsTableType.TOP_POINTS:
      return { table: StatsTableType.SUMMARY, view: 'TopPoints' };
    case StatsTableType.VOTES:
      return { table: StatsTableType.SUMMARY, view: 'Votes' };
    default:
      return { table };
  }
};

/**
 * How much of the theme's picture shows on the app's dark surface: any more
 * and secondary text drops under 4.5:1 on a pale photo.
 */
const PICTURE_OPACITY = 0.13;

/** Between the picture's parts, and between the title and its subtitle. */
const GAP = 26;
const SUBTITLE_GAP = 8;

const text = (
  id: string,
  value: string,
  style: Pick<TextElement, 'fontSize' | 'fontWeight' | 'color' | 'marginTop'>,
): TextElement => ({
  id,
  type: 'text',
  text: value,
  align: 'center',
  uppercase: false,
  shadow: null,
  lineHeight: 1.1,
  fontSlot: 'ui',
  // A long contest name takes a second line; the picture keeps its width.
  wrap: 'content',
  x: 0,
  y: 0,
  rotation: 0,
  opacity: 1,
  locked: false,
  hidden: false,
  ...style,
});

/**
 * The "Share stats" image as a design. The canvas is content-sized: the
 * picture decides the width and height (each has its own fixed width), and
 * the title/branding font sizes follow the measured width. White text sits on
 * the interface's dark surface, never on the theme's own shade or its
 * picture alone, so light themes stay readable.
 */
export function buildStatsDesign({
  title,
  subtitle = '',
  table,
  showBackgroundImage,
  limit,
  country,
  direction,
  measuredWidth,
}: StatsTemplateInput): Design {
  const width = Math.max(STATS_MIN_WIDTH, measuredWidth);
  const titleFontSize = clamp(30, 52, width * 0.05);
  const subtitleFontSize = clamp(18, 28, width * 0.028);
  const brandingFontSize = clamp(18, 26, width * 0.028);
  // The Votes picture has a name of its own to read first.
  const isVotes = table === StatsTableType.VOTES;

  return {
    id: 'template-stats',
    name: 'Stats',
    version: 1,
    canvas: {
      width: STATS_MIN_WIDTH,
      height: STATS_MIN_WIDTH,
      autoSize: true,
      background: [
        { kind: 'theme-surface', opacity: 1, tone: 'interface' },
        ...(showBackgroundImage
          ? [{ kind: 'theme-bg' as const, opacity: PICTURE_OPACITY }]
          : []),
      ],
    },
    data: { source: 'provided' },
    elements: [
      {
        id: 'layout',
        type: 'stack',
        fillCanvas: true,
        direction: 'column',
        align: 'center',
        justify: 'center',
        gap: GAP,
        paddingX: PADDING_X,
        paddingY: 34,
        x: 0,
        y: 0,
        rotation: 0,
        opacity: 1,
        locked: true,
        hidden: false,
        children: [
          text('title', title, {
            fontSize: isVotes
              ? Math.round(titleFontSize * 0.62)
              : titleFontSize,
            fontWeight: 800,
            color: '#ffffff',
            marginTop: 0,
          }),
          ...(subtitle
            ? [
                text('subtitle', subtitle, {
                  fontSize: isVotes
                    ? Math.round(subtitleFontSize * 0.8)
                    : subtitleFontSize,
                  fontWeight: 600,
                  color: 'rgba(255, 255, 255, 0.75)',
                  // Closer to the title than the rest of the picture.
                  marginTop: SUBTITLE_GAP - GAP,
                }),
              ]
            : []),
          {
            id: 'stats',
            type: 'stats',
            look: 'window',
            ...pictureOf(table),
            voteType: 'Total',
            ...(limit ? { limit } : {}),
            ...(isVotes && country ? { country } : {}),
            ...(isVotes && direction ? { direction } : {}),
            x: 0,
            y: 0,
            // Content-sized: the picture decides.
            w: undefined,
            rotation: 0,
            opacity: 1,
            locked: false,
            hidden: false,
          },
          {
            id: 'branding',
            type: 'branding',
            fontSize: brandingFontSize,
            x: 0,
            y: 0,
            rotation: 0,
            opacity: 1,
            locked: false,
            hidden: false,
          },
        ],
      },
    ],
  };
}
