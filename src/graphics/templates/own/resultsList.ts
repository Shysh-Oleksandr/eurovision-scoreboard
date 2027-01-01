import { SAMPLE_STAGE } from '../../data/sampleRows';

import { listHeading } from './participants';
import {
  brand,
  finish,
  FLAG_BARS,
  heart,
  isRoundTheme,
  pointsScale,
  SIZES,
} from './parts';
import { boardRows } from './rows';
import type { OwnDesign, OwnInput } from './types';

/** A ranking's heart: the first place's, whoever that is by now. */
export const leaderHeart = (
  input: OwnInput,
  box: { x: number; y: number; size: number },
) => ({
  ...heart(input.facts.host, box.x, box.y, box.size, input.facts.whiteHearts),
  follow: 'first' as const,
});

/** The stage on the board; the sample's final before a show. */
const stageName = ({ facts, source }: OwnInput) =>
  source.stage ??
  facts.stages.find((s) => s.isInView)?.name ??
  SAMPLE_STAGE.name;

/** A whole result, the first ten large. */
export const resultsList: OwnDesign = {
  id: 'resultsList',
  kind: 'results',
  shapes: ['wide', 'portrait'],
  backgrounds: ['dark', 'bright', 'picture'],
  labels: { title: 'stage', contest: 'contest' },
  hasData: true,
  build: (input) => {
    const wide = input.choices.shape === 'wide';
    const { height } = SIZES[input.choices.shape];
    const margin = wide ? 96 : 72;

    return finish(input, {
      elements: [
        ...pointsScale({
          from: 'right',
          box: wide
            ? { x: 1120, y: 0, w: 800, h: 250 }
            : { x: 560, y: 0, w: 520, h: 270 },
          colors: FLAG_BARS,
          isRound: isRoundTheme(input),
        }),
        leaderHeart(
          input,
          wide ? { x: 1560, y: 24, size: 260 } : { x: 740, y: 30, size: 270 },
        ),
        listHeading(
          wide
            ? { x: margin, y: 64, w: 1000, h: 190 }
            : { x: margin, y: 64, w: 640, h: 220 },
          {
            words: stageName(input),
            size: wide ? 110 : 100,
            w: wide ? 1000 : 600,
          },
          {
            words: input.source.contest ?? input.facts.contest,
            size: wide ? 46 : 44,
          },
        ),
        boardRows({
          look: 'plain',
          lead: 10,
          ...(wide
            ? { x: margin, y: 288, w: 1728, h: 640 }
            : { x: margin, y: 320, w: 936, h: 905 }),
        }),
        brand(margin, height, wide ? 84 : 60),
      ],
    });
  },
};
