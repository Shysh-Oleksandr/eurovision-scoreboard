import { describe, expect, it } from 'vitest';

import { hasSavedVotes, openLoadOptions } from './contestLoadOptions';

import { SimulationLoadOptions } from '@/helpers/contestSnapshot';
import type { ContestLoadRequest } from '@/state/generalStore';
import type { Contest } from '@/types/contest';

const request = (
  contest: Partial<Contest>,
  simulation?: object,
): ContestLoadRequest => ({
  contest: { isSimulationStarted: false, ...contest } as Contest,
  snapshot: { setup: {}, ...(simulation ? { simulation } : {}) },
});

describe('hasSavedVotes', () => {
  it('needs both the started flag and saved simulation state', () => {
    expect(hasSavedVotes(request({ isSimulationStarted: true }, {}))).toBe(
      true,
    );
    expect(hasSavedVotes(request({ isSimulationStarted: true }))).toBe(false);
    expect(hasSavedVotes(request({ isSimulationStarted: false }, {}))).toBe(
      false,
    );
  });
});

describe('openLoadOptions', () => {
  const simulated = request(
    { isSimulationStarted: true, standardThemeId: '2024' },
    {},
  );

  it('loads everything, the votes where they stopped, by default', () => {
    expect(openLoadOptions(simulated)).toEqual({
      generalInfo: true,
      theme: true,
      setup: true,
      simulation: true,
      simulationLoadOption: SimulationLoadOptions.RESULTS,
    });
  });

  it('replays the votes as a presentation', () => {
    expect(openLoadOptions(simulated, 'replay')).toMatchObject({
      simulation: true,
      simulationLoadOption: SimulationLoadOptions.PRESENTATION,
    });
  });

  it('leaves the votes out for a new vote', () => {
    expect(openLoadOptions(simulated, 'fresh')).toMatchObject({
      setup: true,
      simulation: false,
    });
  });

  it('never asks for votes a contest does not have, nor a missing theme', () => {
    expect(openLoadOptions(request({}), 'replay')).toMatchObject({
      theme: false,
      simulation: false,
    });
  });
});
