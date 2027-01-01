import { SAMPLE_SEMI_NAME } from '../../data/sampleRows';

import {
  brand,
  finish,
  isRoundTheme,
  pointsScale,
  SIZES,
  stack,
  text,
  THEME_BARS,
} from './parts';
import { boardRows, finishedStages, stageOf } from './rows';
import type { OwnDesign, OwnInput } from './types';

/** The contest's name on the floor, across from the brand mark. */
const onFloor = (input: OwnInput, margin: number) => {
  const { width, height } = SIZES[input.choices.shape];

  return text('contest', input.facts.contest, 32, {
    x: width - margin - 620,
    y: height - 82,
    w: 620,
    align: 'right',
    fontWeight: 600,
    lineHeight: 1.2,
  });
};

/** Who goes through from a stage, in the running order. */
export const qualifiers: OwnDesign = {
  id: 'qualifiers',
  kind: 'running-order',
  shapes: ['portrait', 'wide'],
  backgrounds: ['bright', 'dark', 'picture'],
  labels: { title: 'heading', stage: 'stage', contest: 'contest' },
  build: (input) => {
    const { facts, words, choices } = input;
    const wide = choices.shape === 'wide';
    const { width, height } = SIZES[choices.shape];
    const margin = wide ? 96 : 72;
    const finished = finishedStages(facts);
    // The last one first: that's what a fan has just watched.
    const stage = stageOf(
      finished,
      choices.stageId,
      finished[finished.length - 1],
    );
    const toFinal = !stage || (stage.goesTo.length === 1 && stage.toFinal);

    return finish(input, {
      data: { source: 'live', ...(stage ? { stageId: stage.id } : {}) },
      elements: [
        ...pointsScale({
          from: 'bottom',
          box: wide
            ? { x: 0, y: 560, w: width, h: 402 }
            : { x: 0, y: 560, w: width, h: 672 },
          colors: THEME_BARS,
          isRound: isRoundTheme(input),
        }),
        stack(
          'words',
          wide
            ? { x: margin, y: 84, w: 720, h: 560 }
            : { x: margin, y: 72, w: 936, h: 360 },
          [
            text(
              'title',
              words(toFinal ? 'qualifiers.toFinal' : 'qualifiers.through'),
              wide ? 150 : 146,
              {
                w: wide ? 720 : 936,
                lines: wide ? 3 : 2,
                maxHeight: wide ? 450 : 290,
                lineHeight: 0.98,
              },
            ),
            text('stage', stage?.name ?? SAMPLE_SEMI_NAME, wide ? 56 : 50, {
              w: wide ? 700 : 936,
              marginTop: wide ? 24 : 20,
              fontWeight: 500,
            }),
          ],
        ),
        boardRows({
          look: 'pills',
          only: 'qualified',
          alsoOut: choices.alsoOut,
          showNextStage: true,
          showRankings: false,
          rowOrder: 'runningOrder',
          use2026WhiteHeart: facts.whiteHearts,
          labels: { outLabel: words('qualifiers.out') },
          ...(wide
            ? { x: 880, y: 120, w: 960, h: 800 }
            : { x: margin, y: 475, w: 936, h: 715 }),
        }),
        brand(margin, height, 47),
        onFloor(input, margin),
      ],
    });
  },
};
