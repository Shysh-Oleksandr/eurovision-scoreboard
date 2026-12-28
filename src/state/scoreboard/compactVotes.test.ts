import { describe, expect, it } from 'vitest';

import {
  decodePredefinedVotes,
  encodePredefinedVotes,
  restorePredefinedVotes,
} from './compactVotes';
import type { StageVotes, Vote } from './types';

const vote = (countryCode: string, points: number, pointsId: number): Vote => ({
  countryCode,
  points,
  pointsId,
  showDouzePointsAnimation: points === 12,
});

const stage: Partial<StageVotes> = {
  jury: { SE: [vote('NO', 12, 11), vote('FI', 10, 10)] },
  televote: { SE: [vote('DK', 12, 11)], NO: [vote('SE', 1, 0)] },
  fromHalves: true,
  rankingRest: { jury: { SE: ['IS', 'EE'] } },
};

describe('compact predefined votes', () => {
  it('round-trips every field', () => {
    const encoded = encodePredefinedVotes({ sf1: stage, gf: {} });

    expect(encoded.sf1.jury?.SE).toEqual([
      ['NO', 12, 11, 1],
      ['FI', 10, 10],
    ]);
    expect(decodePredefinedVotes(JSON.parse(JSON.stringify(encoded)))).toEqual({
      sf1: stage,
      gf: {},
    });
  });

  it('reads votes saved before the format', () => {
    expect(decodePredefinedVotes({ sf1: stage })).toEqual({ sf1: stage });
  });

  it('drops what it cannot read', () => {
    expect(
      decodePredefinedVotes({
        sf1: { jury: { SE: [['NO', 12, 11], [5], null, 'x'], NO: 'x' } },
        broken: 3,
      }),
    ).toEqual({
      sf1: {
        jury: {
          SE: [vote('NO', 12, 11)].map((v) => ({
            ...v,
            showDouzePointsAnimation: false,
          })),
        },
      },
    });
    expect(decodePredefinedVotes(null)).toEqual({});
  });

  it('makes a big contest fit: 130 voters ranking 125 songs, both channels', () => {
    const codes = Array.from({ length: 130 }, (_, i) => `C${i}`);
    const ballot = (voter: string) =>
      codes
        .filter((code) => code !== voter)
        .slice(0, 125)
        .map((code, i) => vote(code, 125 - i, 124 - i));
    const big = {
      gf: {
        jury: Object.fromEntries(codes.map((c) => [c, ballot(c)])),
        televote: Object.fromEntries(codes.map((c) => [c, ballot(c)])),
      },
    };
    const before = JSON.stringify(big).length;
    const after = JSON.stringify(encodePredefinedVotes(big)).length;

    // The iPhone report: 8.2 MB (4.1 M characters) for this size.
    expect(before).toBeGreaterThan(2_000_000);
    expect(after * 4).toBeLessThan(before);
    expect(after).toBeLessThan(700_000);
  });

  it('restores the store field from the new key, and leaves old state alone', () => {
    const encoded = encodePredefinedVotes({ sf1: stage });

    expect(
      restorePredefinedVotes({
        currentStageId: 'sf1',
        predefinedVotesV2: encoded,
      }),
    ).toEqual({ currentStageId: 'sf1', predefinedVotes: { sf1: stage } });

    const old = { currentStageId: 'sf1', predefinedVotes: { sf1: stage } };

    expect(restorePredefinedVotes(old)).toBe(old);
    expect(restorePredefinedVotes(undefined)).toBe(undefined);
  });
});
