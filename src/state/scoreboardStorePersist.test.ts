import { describe, expect, it } from 'vitest';

import type { Vote } from './scoreboard/types';
import { useScoreboardStore } from './scoreboardStore';

const vote = (countryCode: string, points: number, pointsId: number): Vote => ({
  countryCode,
  points,
  pointsId,
  showDouzePointsAnimation: points === 12,
});

const saved = () =>
  JSON.parse(localStorage.getItem('scoreboard-storage') ?? '{}').state;

describe('scoreboard-storage', () => {
  it('saves predefined votes as tuples under the new key, and reads them back', async () => {
    const predefinedVotes = {
      sf1: { jury: { SE: [vote('NO', 12, 11), vote('FI', 10, 10)] } },
    };

    useScoreboardStore.setState({ predefinedVotes });
    expect(saved().predefinedVotes).toBeUndefined();
    expect(saved().predefinedVotesV2.sf1.jury.SE).toEqual([
      ['NO', 12, 11, 1],
      ['FI', 10, 10],
    ]);

    useScoreboardStore.setState({ predefinedVotes: {} });
    // Back to the saved copy, as a launch would.
    localStorage.setItem(
      'scoreboard-storage',
      JSON.stringify({
        state: {
          predefinedVotesV2: {
            sf1: {
              jury: {
                SE: [
                  ['NO', 12, 11, 1],
                  ['FI', 10, 10],
                ],
              },
            },
          },
        },
        version: 0,
      }),
    );
    await useScoreboardStore.persist.rehydrate();

    expect(useScoreboardStore.getState().predefinedVotes).toEqual(
      predefinedVotes,
    );
    expect(
      (useScoreboardStore.getState() as unknown as Record<string, unknown>)
        .predefinedVotesV2,
    ).toBeUndefined();
  });

  it('still reads predefined votes saved the old way', async () => {
    const predefinedVotes = { gf: { televote: { NO: [vote('SE', 12, 11)] } } };

    localStorage.setItem(
      'scoreboard-storage',
      JSON.stringify({ state: { predefinedVotes }, version: 0 }),
    );
    await useScoreboardStore.persist.rehydrate();

    expect(useScoreboardStore.getState().predefinedVotes).toEqual(
      expect.objectContaining(predefinedVotes),
    );
  });
});
