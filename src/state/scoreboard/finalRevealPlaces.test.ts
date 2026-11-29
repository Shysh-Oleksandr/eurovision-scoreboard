import { describe, expect, it } from 'vitest';

import { getFinalRevealPlaces, placeAtPoints } from './finalRevealPlaces';
import { createCountriesComparator, getFinalRevealInfo } from './helpers';
import { buildStageTiebreak } from './tiebreak';
import type { Vote } from './types';

import { Country, EventStage, StageVotingMode } from '@/models';

const country = (
  code: string,
  points: number,
  televotePoints: number,
  isVotingFinished = true,
): Country =>
  ({
    code,
    name: code.toUpperCase(),
    points,
    juryPoints: points - televotePoints,
    televotePoints,
    lastReceivedPoints: null,
    isVotingFinished,
  } as Country);

// Shaped like the reference clip: the leader on 170, the last country 8th
// on 93 with no televote yet.
const reference = () => [
  country('th', 170, 90),
  country('a', 140, 70),
  country('b', 130, 60),
  country('c', 120, 60),
  country('d', 110, 50),
  country('e', 100, 50),
  country('f', 95, 40),
  country('ph', 93, 0, false),
  country('g', 80, 40),
];

const stageOf = (countries: Country[], runningOrder?: string[]) =>
  ({
    id: 'final',
    isLastStage: true,
    isJuryVoting: false,
    isOver: false,
    votingMode: StageVotingMode.JURY_AND_TELEVOTE,
    countries,
    runningOrder,
  } as unknown as EventStage);

describe('getFinalRevealPlaces', () => {
  it('ranks the start and every pass with the board tiebreak', () => {
    const places = getFinalRevealPlaces(reference(), 'ph')!;

    expect(places.leaderCode).toBe('th');
    expect(places.leaderPoints).toBe(170);
    expect(places.totalPlaces).toBe(9);
    expect(places.startPlace).toBe(8);
    // Level on points, the bigger televote wins: on 95 the last country has
    // 2 televote points against f's 40, so it passes f on 96, and so on.
    expect(places.passes).toEqual([
      { points: 96, place: 7 },
      { points: 101, place: 6 },
      { points: 111, place: 5 },
      { points: 121, place: 4 },
      { points: 131, place: 3 },
      { points: 141, place: 2 },
      { points: 171, place: 1 },
    ]);
    expect(places.winAt).toBe(171);
  });

  it('gives the place for any running total', () => {
    const places = getFinalRevealPlaces(reference(), 'ph')!;

    expect(placeAtPoints(places, 93)).toBe(8);
    expect(placeAtPoints(places, 120)).toBe(5);
    expect(placeAtPoints(places, 121)).toBe(4);
    expect(placeAtPoints(places, 170)).toBe(2);
    expect(placeAtPoints(places, 171)).toBe(1);
    expect(placeAtPoints(places, 400)).toBe(1);
  });

  it('wins on a tie when the running televote beats the leader', () => {
    const countries = reference().map((c) =>
      c.code === 'th' ? country('th', 170, 50) : c,
    );
    const places = getFinalRevealPlaces(countries, 'ph')!;

    // On 170 the last country has 77 televote points against 50.
    expect(places.winAt).toBe(170);
    expect(placeAtPoints(places, 169)).toBe(2);
    expect(placeAtPoints(places, 170)).toBe(1);
  });

  it('falls back to the running order when the televote is level too', () => {
    const countries = [country('th', 50, 20), country('ph', 30, 0, false)];

    // On 50 both have 20 televote points: earlier in the running order wins.
    expect(getFinalRevealPlaces(countries, 'ph', ['ph', 'th'])!.winAt).toBe(50);
    expect(getFinalRevealPlaces(countries, 'ph', ['th', 'ph'])!.winAt).toBe(51);
  });

  describe('level on points and televote (same jury points)', () => {
    // th: 30 jury + 20 televote from three countries. ph: 30 jury.
    const countries = [country('th', 50, 20), country('ph', 30, 0, false)];
    const thBallots: [string, string, number][] = [
      ['x1', 'th', 12],
      ['x2', 'th', 6],
      ['x3', 'th', 2],
    ];
    const tiebreakWith = (phBallots: [string, string, number][]) => {
      const televote: Record<string, Vote[]> = {};

      [...thBallots, ...phBallots].forEach(([voter, code, points]) => {
        (televote[voter] ??= []).push({
          countryCode: code,
          points,
          pointsId: points,
          showDouzePointsAnimation: false,
        });
      });

      return buildStageTiebreak(StageVotingMode.JURY_AND_TELEVOTE, {
        televote,
      });
    };

    it('settles a tie at the real total with the ballots, as the board will', () => {
      // ph's real televote is 20 from four countries: a tie it wins, though
      // it performed later.
      const tiebreak = tiebreakWith([
        ['x1', 'ph', 8],
        ['x2', 'ph', 6],
        ['x3', 'ph', 4],
        ['ww', 'ph', 2],
      ]);
      const runningOrder = ['th', 'ph'];
      const places = getFinalRevealPlaces(
        countries,
        'ph',
        runningOrder,
        tiebreak,
      )!;

      expect(places.winAt).toBe(50);

      const landed = [countries[0], country('ph', 50, 20)];

      expect(
        landed.sort(createCountriesComparator(runningOrder, tiebreak))[0].code,
      ).toBe('ph');
    });

    it('leaves a tie at any other total to the running order', () => {
      // ph's real televote is 30: on 50 it would hold 20 points nobody gave.
      const tiebreak = tiebreakWith([
        ['x1', 'ph', 12],
        ['x2', 'ph', 10],
        ['x3', 'ph', 8],
      ]);

      expect(
        getFinalRevealPlaces(countries, 'ph', ['th', 'ph'], tiebreak)!.winAt,
      ).toBe(51);
      expect(
        getFinalRevealPlaces(countries, 'ph', ['ph', 'th'], tiebreak)!.winAt,
      ).toBe(50);
    });
  });

  it('collapses countries passed on the same total into one move', () => {
    const countries = [
      country('l', 200, 100),
      country('x', 120, 60),
      country('y', 120, 60),
      country('z', 120, 10),
      country('ph', 100, 0, false),
    ];
    const places = getFinalRevealPlaces(countries, 'ph')!;

    expect(places.startPlace).toBe(5);
    // z falls on the tie (20 > 10), x and y one point later.
    expect(places.passes).toEqual([
      { points: 120, place: 4 },
      { points: 121, place: 2 },
      { points: 201, place: 1 },
    ]);
  });

  it('starts right under the leader without any passes', () => {
    const countries = [country('l', 150, 80), country('ph', 140, 0, false)];
    const places = getFinalRevealPlaces(countries, 'ph')!;

    expect(places.startPlace).toBe(2);
    expect(places.passes).toEqual([{ points: 151, place: 1 }]);
  });

  it('counts a televote-only stage the same way', () => {
    // Televote only: points are the televote, so the running total is too.
    const countries = [
      country('l', 120, 120),
      country('m', 60, 60),
      country('ph', 0, 0, false),
    ];
    const places = getFinalRevealPlaces(countries, 'ph')!;

    expect(places.startPlace).toBe(3);
    expect(places.winAt).toBe(121);
  });
});

describe('getFinalRevealInfo', () => {
  it('picks the leader with the board tiebreak', () => {
    const countries = [
      country('th', 170, 90),
      country('x', 170, 95),
      country('ph', 93, 0, false),
    ];

    expect(getFinalRevealInfo(stageOf(countries), true, undefined)).toEqual({
      leaderCode: 'x',
      lastCode: 'ph',
      pointsNeeded: 78,
    });
  });

  it('asks for one point less when a tie would win', () => {
    const countries = [country('th', 170, 50), country('ph', 93, 0, false)];

    expect(
      getFinalRevealInfo(stageOf(countries), true, undefined)?.pointsNeeded,
    ).toBe(77);
  });

  it('skips the reveal when the last country already leads', () => {
    const countries = [country('th', 90, 50), country('ph', 93, 0, false)];

    expect(getFinalRevealInfo(stageOf(countries), true, undefined)).toBeNull();
  });
});
