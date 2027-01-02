import { describe, expect, it } from 'vitest';

import { planSideTimeline, SIDE_TIMING, SideTimelineInput } from './timeline';

const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;

  return seed / 2147483647;
};

const plan = (input: Partial<SideTimelineInput> = {}, seed = 7) =>
  planSideTimeline({
    way: 'count',
    needed: 89,
    received: 51,
    speed: 1,
    linear: false,
    random: seeded(seed),
    ...input,
  });

const SEEDS = [1, 7, 42, 1234, 99999];
const steps = (to: number) =>
  Array.from({ length: Math.ceil(to / 0.02) }, (_, i) => i * 0.02);

describe('counting up', () => {
  it.each(SEEDS)(
    'only climbs, in whole points, to the exact total (%i)',
    (seed) => {
      [0, 1, 51, 88, 89, 90, 312].forEach((received) => {
        const line = plan({ received }, seed);
        let before = 0;

        steps(line.endAt).forEach((t) => {
          const gained = line.gainedAt(t);

          if (gained === null) {
            expect(t).toBeLessThan(line.pointsAt);

            return;
          }
          expect(Number.isInteger(gained)).toBe(true);
          expect(gained).toBeGreaterThanOrEqual(before);
          before = gained;
        });
        expect(line.gainedAt(line.verdictAt)).toBe(received);
        expect(line.gainedAt(line.endAt)).toBe(received);
        expect(line.isWinner).toBe(received >= 89);
      });
    },
  );

  it.each(SEEDS)('moves the same whoever wins, until it stops (%i)', (seed) => {
    const win = plan({ received: 200 }, seed);
    const loss = plan({ received: 70 }, seed);
    // The last second before it settles is where a loss may leave the climb.
    const leavesAt =
      steps(loss.endAt).find((t) => (loss.gainedAt(t) ?? 0) >= 62) ?? 0;

    steps(leavesAt - 1).forEach((t) => {
      expect(loss.gainedAt(t)).toBe(win.gainedAt(t));
      expect(loss.phaseAt(t)).toBe(win.phaseAt(t));
      expect(loss.closenessAt(t)).toBeCloseTo(win.closenessAt(t), 6);
    });
  });

  it('marks the winner after the numbers have stopped', () => {
    [51, 89, 200].forEach((received) => {
      const line = plan({ received });

      expect(line.gainedAt(line.verdictAt - 0.3)).toBe(received);
      expect(line.phaseAt(line.verdictAt - 0.01)).toBe('points');
      expect(line.phaseAt(line.verdictAt)).toBe('verdict');
    });
  });

  it("keeps Even pace at Junior 2026's speed", () => {
    // France got 51 of the 89 points it needed in about 5 s.
    const line = plan({ linear: true });
    const countedAt = steps(line.endAt).find((t) => line.gainedAt(t) === 51)!;

    expect(countedAt - line.pointsAt).toBeGreaterThan(4.5);
    expect(countedAt - line.pointsAt).toBeLessThan(6.5);
  });
});

describe('all at once', () => {
  it('pauses as long for a win as for a loss', () => {
    const win = plan({ way: 'once', received: 200 });
    const loss = plan({ way: 'once', received: 0 });

    expect(win.pointsAt).toBe(loss.pointsAt);
    expect(win.verdictAt).toBe(loss.verdictAt);
    expect(win.pointsAt).toBeCloseTo(SIDE_TIMING.settle + SIDE_TIMING.pause);
  });

  it('gives everything in one step', () => {
    const line = plan({ way: 'once' });

    expect(line.phaseAt(0)).toBe('waiting');
    expect(line.phaseAt(1)).toBe('lit');
    expect(line.gainedAt(line.pointsAt - 0.01)).toBeNull();
    expect(line.gainedAt(line.pointsAt)).toBe(51);
    expect(line.phaseAt(line.pointsAt)).toBe('points');
  });
});

it('divides the climb and the pause by the speed', () => {
  const lengthOf = (input: Partial<SideTimelineInput>) => {
    const line = plan({ linear: true, ...input });

    return line.verdictAt - SIDE_TIMING.settle;
  };

  (['count', 'once'] as const).forEach((way) => {
    expect(lengthOf({ way, speed: 0.5 }) / lengthOf({ way })).toBeCloseTo(2, 1);
  });
});
