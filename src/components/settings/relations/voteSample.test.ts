import { describe, expect, it, vi } from 'vitest';

import {
  averagePoints,
  exampleVote,
  readPair,
  relationEffect,
  SampleSetup,
  withSeed,
} from './voteSample';

import {
  DEFAULT_DIASPORA_SETTINGS,
  DiasporaSettings,
} from '@/state/scoreboard/diaspora';

const codes = 'GR CY SE NO IT FR DE AL AM ES PT UA'.split(' ');
const points = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1].map((value, id) => ({
  id,
  value,
  showDouzePoints: value === 12,
}));
const setup: SampleSetup = {
  entries: codes.map((code) => ({ code, name: code })),
  countryOdds: {},
  randomnessLevel: 50,
  pointsSpread: 50,
  juryPoints: points,
  televotePoints: points,
  severalPerEntry: false,
};
const defaults = DEFAULT_DIASPORA_SETTINGS;

describe('withSeed', () => {
  it('repeats itself and gives Math.random back, whatever happens', () => {
    const { random } = Math;

    expect(withSeed(3, Math.random.bind(Math) as () => number)).not.toBeNaN();
    expect(withSeed(3, () => [Math.random(), Math.random()])).toEqual(
      withSeed(3, () => [Math.random(), Math.random()]),
    );
    expect(() =>
      withSeed(3, () => {
        throw new Error('stop');
      }),
    ).toThrow('stop');
    expect(Math.random).toBe(random);
  });
});

describe('the example vote', () => {
  it('is a whole valid vote, the same for the same seed', () => {
    const vote = exampleVote(setup, 'GR', defaults, 5);

    (['jury', 'televote'] as const).forEach((channel) => {
      expect(vote[channel].map((v) => v.points)).toEqual(
        points.map((p) => p.value),
      );
      expect(vote[channel].map((v) => v.countryCode)).not.toContain('GR');
    });
    expect(exampleVote(setup, 'GR', defaults, 5)).toEqual(vote);
  });

  it('follows the relations', () => {
    const rivals: DiasporaSettings = {
      ...defaults,
      strength: 100,
      overrides: [{ from: 'GR', to: 'CY', affinity: -100 }],
    };
    const got = (d: DiasporaSettings) =>
      Array.from({ length: 30 }, (_, seed) =>
        exampleVote(setup, 'GR', d, seed),
      ).filter((v) => v.televote.some((x) => x.countryCode === 'CY')).length;

    expect(got(defaults)).toBe(30);
    expect(got(rivals)).toBeLessThan(10);
  });
});

describe('the averages', () => {
  it('say what a relation adds, less from the jury', () => {
    const effect = relationEffect(setup, 'GR', 'CY', defaults);

    expect(effect.televote).toBeGreaterThan(effect.televoteWithout + 3);
    expect(effect.jury).toBeGreaterThan(effect.juryWithout);
    expect(effect.jury - effect.juryWithout).toBeLessThan(
      effect.televote - effect.televoteWithout,
    );
  });

  it('are nothing for a relation of 0, and with an effect of 0', () => {
    const zero = relationEffect(setup, 'GR', 'CY', {
      ...defaults,
      overrides: [{ from: 'GR', to: 'CY', affinity: 0 }],
    });
    const none = relationEffect(setup, 'GR', 'CY', {
      ...defaults,
      strength: 0,
    });

    expect(zero.televote).toBe(zero.televoteWithout);
    expect(none.televote).toBe(none.televoteWithout);
  });

  it('are drawn once for the same settings', () => {
    const first = averagePoints(setup, 'SE', defaults);
    const random = vi.spyOn(Math, 'random');

    expect(averagePoints(setup, 'SE', { ...defaults })).toBe(first);
    expect(random).not.toHaveBeenCalled();
    random.mockRestore();
  });

  it('read as whole points, or with a decimal where those would be equal', () => {
    expect(readPair(9.7, 3.6)).toEqual([10, 4]);
    expect(readPair(1.44, 0.91)).toEqual([1.4, 0.9]);
    expect(readPair(0.02, 0.01)).toEqual([0, 0]);
  });
});
