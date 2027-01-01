import {
  brand,
  finish,
  FLAG_BARS,
  heart,
  isRoundTheme,
  pointsScale,
  SIZES,
  stack,
  text,
} from './parts';
import { boardRows, lineupStages, rowsOf, stageOf } from './rows';
import type { OwnDesign, OwnFacts } from './types';

/** The stage in view; before a show the one that comes first. */
export const openingStage = (facts: OwnFacts) =>
  facts.stages.find((s) => s.isInView && s.entries.length > 1) ??
  lineupStages(facts)[0];

/** A national final's songs, with their numbers. */
export const nfLineup: OwnDesign = {
  id: 'nfLineup',
  kind: 'people',
  shapes: ['portrait', 'wide'],
  backgrounds: ['flag', 'theme', 'picture'],
  country: (facts) => facts.host,
  labels: { contest: 'contest', stage: 'stage' },
  build: (input) => {
    const { facts, words, choices } = input;
    const entry = input.entry ?? facts.host;
    const wide = choices.shape === 'wide';
    const { height } = SIZES[choices.shape];
    const margin = wide ? 96 : 72;
    const stage = stageOf(
      lineupStages(facts),
      choices.stageId,
      openingStage(facts),
    );
    const w = wide ? 620 : 570;

    return finish(input, {
      // While a show runs the picture follows it, as a copy does; before one
      // the scoreboard has no rows yet, only the sample's.
      data:
        !stage || stage.isRunning
          ? { source: 'live', ...(stage ? { stageId: stage.id } : {}) }
          : { source: 'manual', rows: rowsOf(stage) },
      elements: [
        ...pointsScale({
          from: wide ? 'left' : 'right',
          box: wide
            ? { x: 0, y: 0, w: 740, h: 620 }
            : { x: 330, y: 0, w: 750, h: 400 },
          colors: FLAG_BARS,
          isRound: isRoundTheme(input),
        }),
        wide
          ? heart(entry, 110, 70, 480, facts.whiteHearts)
          : heart(entry, 670, 36, 360, facts.whiteHearts),
        stack(
          'words',
          wide
            ? { x: margin, y: 620, w, h: 306 }
            : { x: margin, y: 130, w, h: 280 },
          [
            text('contest', facts.contest, 120, {
              w,
              lines: 2,
              maxHeight: wide ? 230 : 220,
              lineHeight: 1,
            }),
            text(
              'stage',
              stage
                ? words('nfLineup.stage', {
                    stage: stage.name,
                    count: stage.entries.length,
                  })
                : '',
              wide ? 50 : 46,
              { w, lines: 2, marginTop: 16, fontWeight: 500, lineHeight: 1.12 },
            ),
          ],
          { justify: 'end' },
        ),
        boardRows({
          look: 'pills',
          numbers: true,
          showSongs: true,
          showPoints: false,
          showRankings: true,
          showNextStage: false,
          rowOrder: 'runningOrder',
          statusMode: 'uniform',
          use2026WhiteHeart: facts.whiteHearts,
          ...(wide
            ? { x: 820, y: 96, w: 1004, h: 888 }
            : { x: margin, y: 462, w: 936, h: 762 }),
        }),
        brand(margin, height, margin - (wide ? 0 : 8)),
      ],
      parts: { flags: ['flag'] },
    });
  },
};
