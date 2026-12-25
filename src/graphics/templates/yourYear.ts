import type { Design, DesignElement } from '../model/design';

import {
  ASPECT_RATIO_PRESETS,
  ShareImageAspectRatio,
} from '@/state/generalStore';

/*
 * "Your year in DouzePoints" share image (`.scratch/your-year/spec.md` §8,
 * `.impeccable/surfaces/src-components-youryear-youryearmodal-tsx.md`): a
 * picture, not a paragraph. The champion's heart flag with its one fact
 * ("Your contests crowned Sweden 14 times"), then the announcement and the
 * label, set big. The label's reason is off unless the fan turns it on.
 * On the theme's own surface laid over its background, so nothing in the
 * picture can cross the text. Tall and Square stack it; Wide puts the
 * heart beside the words.
 */

export interface YourYearTemplateInput {
  aspectRatio: ShareImageAspectRatio;
  /** "Your 2026 in DouzePoints". */
  title: string;
  /** "And our 12 points go to…", read just before the label. */
  caption?: string;
  /** The label's name. */
  label: string;
  /** The label's reason; drawn only when given (an option in the modal). */
  why?: string;
  /** The flag's own fact, right under it. */
  fact?: string;
  /** The champion's heart; none without a champion. */
  flag?: { countryCode: string; flag?: string };
  /** The 2026 white-outlined heart (the user's heart setting). */
  use2026WhiteHeart?: boolean;
}

type Layout = {
  title: number;
  heart: number;
  fact: number;
  caption: number;
  label: number;
  why: number;
  branding: number;
  paddingX: number;
};

const LAYOUTS: Record<ShareImageAspectRatio, Layout> = {
  [ShareImageAspectRatio.LANDSCAPE]: {
    title: 22,
    heart: 280,
    fact: 19,
    caption: 24,
    label: 54,
    why: 20,
    branding: 17,
    paddingX: 64,
  },
  [ShareImageAspectRatio.SQUARE]: {
    title: 24,
    heart: 250,
    fact: 22,
    caption: 24,
    label: 56,
    why: 21,
    branding: 18,
    paddingX: 56,
  },
  [ShareImageAspectRatio.PORTRAIT]: {
    title: 26,
    heart: 330,
    fact: 24,
    caption: 27,
    label: 66,
    why: 23,
    branding: 20,
    paddingX: 52,
  },
};

const base = {
  x: 0,
  y: 0,
  rotation: 0,
  opacity: 1,
  locked: false,
  hidden: false,
};

const text = (
  id: string,
  value: string,
  fontSize: number,
  fontWeight: number,
  marginTop: number,
  options: {
    color?: string;
    uppercase?: boolean;
    align?: 'left' | 'center';
    lineHeight?: number;
  } = {},
): DesignElement => ({
  ...base,
  id,
  type: 'text',
  text: value,
  fontSize,
  fontWeight,
  color: options.color ?? '#ffffff',
  align: options.align ?? 'center',
  uppercase: options.uppercase ?? false,
  shadow: null,
  lineHeight: options.lineHeight ?? 1.15,
  fontSlot: 'ui',
  marginTop,
});

/** A blank line of a given height (stacks have one gap for all children). */
const space = (id: string, height: number) =>
  text(id, ' ', height, 400, 0, { lineHeight: 1 });

const SOFT = 'rgba(255, 255, 255, 0.78)';

export function buildYourYearDesign(input: YourYearTemplateInput): Design {
  const preset = ASPECT_RATIO_PRESETS[input.aspectRatio];
  const layout = LAYOUTS[input.aspectRatio];
  const wide = input.aspectRatio === ShareImageAspectRatio.LANDSCAPE;
  const align = wide ? 'left' : 'center';

  const heart: DesignElement[] = input.flag
    ? [
        {
          ...base,
          id: 'flag',
          type: 'flag',
          countryCode: input.flag.countryCode,
          ...(input.flag.flag ? { flag: input.flag.flag } : {}),
          shape: 'heart',
          use2026WhiteHeart: !!input.use2026WhiteHeart,
          w: layout.heart,
          h: layout.heart,
        },
        ...(input.fact
          ? [text('fact', input.fact, layout.fact, 700, 14, { color: SOFT })]
          : []),
      ]
    : [];

  const announcement: DesignElement[] = [
    ...(input.caption
      ? [
          text('caption', input.caption, layout.caption, 600, 0, {
            color: SOFT,
            align,
          }),
        ]
      : []),
    // The label lands like the winner's name on the board.
    text('label', input.label, layout.label, 800, layout.caption * 0.25, {
      uppercase: true,
      align,
      lineHeight: 1.02,
    }),
    ...(input.why
      ? [
          text('why', input.why, layout.why, 600, layout.why * 0.7, {
            color: SOFT,
            align,
            lineHeight: 1.3,
          }),
        ]
      : []),
  ];

  const title = text('title', input.title, layout.title, 600, 0, {
    color: SOFT,
    align,
  });
  const branding: DesignElement = {
    ...base,
    id: 'branding',
    type: 'branding',
    fontSize: layout.branding,
  };

  const children: DesignElement[] = wide
    ? [
        {
          ...base,
          id: 'picture',
          type: 'stack',
          direction: 'column',
          align: 'center',
          justify: 'center',
          gap: 0,
          paddingX: 0,
          paddingY: 0,
          fillCanvas: false,
          w: 460,
          // The branding centres itself, so it sits under the centred heart.
          children: [
            ...heart,
            space('brand-space', layout.title * 1.2),
            branding,
          ],
        },
        {
          ...base,
          id: 'words',
          type: 'stack',
          direction: 'column',
          align: 'start',
          justify: 'center',
          gap: 0,
          paddingX: 0,
          paddingY: 0,
          fillCanvas: false,
          w: input.flag ? 560 : 900,
          children: [
            title,
            space('title-space', layout.title * 1.4),
            ...announcement,
            ...(input.flag
              ? []
              : [space('brand-space', layout.title * 1.4), branding]),
          ],
        },
      ]
    : [
        title,
        ...(heart.length
          ? [space('heart-space', layout.title * 1.1), ...heart]
          : []),
        space('label-space', layout.caption * (heart.length ? 1.5 : 1.2)),
        ...announcement,
        space('brand-space', layout.caption * 1.3),
        branding,
      ];

  return {
    id: 'template-your-year',
    name: 'Your year',
    version: 1,
    canvas: {
      width: preset.width,
      height: preset.height,
      autoSize: false,
      background: [
        { kind: 'theme-bg', opacity: 1 },
        // The theme's own surface over its picture: the text's ground.
        { kind: 'theme-surface', opacity: 0.78 },
      ],
    },
    data: { source: 'provided' },
    elements: [
      {
        ...base,
        id: 'layout',
        type: 'stack',
        fillCanvas: true,
        direction: wide ? 'row' : 'column',
        align: 'center',
        justify: 'center',
        gap: wide ? 48 : 0,
        paddingX: layout.paddingX,
        paddingY: 40,
        locked: true,
        children,
      },
    ],
  };
}
