import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cleanup, render, screen } from '@testing-library/react';

import BrandMark, { getBrandMarkWidth } from './BrandMark';
import { fitMark, type MarkRoom } from './fit';
import { LETTERS, RIBBONS } from './shapes.generated';
import {
  expectRestart,
  noteOpeningSeen,
  noteShowStart,
  playsOpening,
} from './store';
import { BRAND_MARK_MS, createBrandMarkFrames, NAME_LETTERS } from './timing';

import type { Country, EventStage } from '@/models';

describe('the shapes', () => {
  it('spells the name, with a pen for every letter and ribbon', () => {
    expect(LETTERS.map((l) => l.char).join('')).toBe('DouzePoints.app');
    expect(NAME_LETTERS.map((l) => l.char).join('')).toBe('DouzePoints');
    expect(LETTERS.every((l) => l.pens.length > 0)).toBe(true);
    expect(RIBBONS.map((r) => r.color)).toEqual([
      '#FB0C80',
      '#FB0C80',
      '#FDCD3C',
      '#FDCD3C',
      '#FDCD3C',
    ]);
  });
});

describe('the animation', () => {
  const frameAt = createBrandMarkFrames(LETTERS);

  it('starts empty and ends whole', () => {
    const first = frameAt(0);
    const last = frameAt(BRAND_MARK_MS);

    expect([...first.ribbons, ...first.strokes].every((v) => v === 0)).toBe(
      true,
    );
    expect(first.mic.opacity).toBe(0);
    [...last.ribbons, ...last.strokes].forEach((v) =>
      expect(v).toBeCloseTo(1, 6),
    );
    expect(last.mic).toEqual({ drop: 0, scale: 1, opacity: 1 });
  });

  it('only ever adds', () => {
    let before = frameAt(0);

    for (let t = 10; t <= BRAND_MARK_MS; t += 10) {
      const now = frameAt(t);

      now.ribbons.forEach((v, i) =>
        expect(v).toBeGreaterThanOrEqual(before.ribbons[i]),
      );
      now.strokes.forEach((v, i) =>
        expect(v).toBeGreaterThanOrEqual(before.strokes[i]),
      );
      before = now;
    }
  });

  it('writes one stroke at a time, after the heart is there', () => {
    for (let t = 0; t <= BRAND_MARK_MS; t += 25) {
      const { strokes, ribbons } = frameAt(t);
      const writing = strokes.filter((v) => v > 0 && v < 1);

      expect(writing.length).toBeLessThanOrEqual(1);
      // The front ribbon may still be on its last stretch.
      if (strokes[0] > 0) {
        expect(ribbons.slice(0, 4).every((v) => v > 0.99)).toBe(true);
        expect(ribbons[4]).toBeGreaterThan(0.5);
      }
    }
  });
});

describe('BrandMark', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('stands still as plain shapes', () => {
    const { container } = render(<BrandMark text="address" height={36} />);

    expect(screen.getByRole('img', { name: 'DouzePoints.app' })).toBeTruthy();
    expect(container.querySelector('mask')).toBeNull();
    expect(container.querySelectorAll('[style*="hidden"]')).toHaveLength(0);
  });

  it('is painted behind masks, with nothing on screen at first', () => {
    const { container } = render(
      <BrandMark text="name" height={36} entrance="play" />,
    );

    expect(screen.getByRole('img', { name: 'DouzePoints' })).toBeTruthy();
    expect(container.querySelectorAll('mask')).toHaveLength(5 + 11);
    container
      .querySelectorAll<SVGElement>('[data-pen], [data-ribbon-pen]')
      .forEach((pen) => expect(pen.style.visibility).toBe('hidden'));
  });

  it('fades in instead with reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const { container } = render(
      <BrandMark text="address" height={36} entrance="play" />,
    );

    expect(container.querySelector('mask')).toBeNull();
    expect(container.querySelector('.is-fading-in')).not.toBeNull();
  });
});

describe('fitMark', () => {
  const room: MarkRoom = {
    row: 1000,
    title: 400,
    buttons: 200,
    centered: false,
    inset: 0,
    widths: {
      full: getBrandMarkWidth('address', 36),
      heart: getBrandMarkWidth('none', 36),
    },
    gap: 20,
    buttonsGap: 24,
  };

  it('drops the name first, then the heart', () => {
    expect(fitMark(room).text).toBe('address');
    expect(fitMark({ ...room, title: 600 }).text).toBe('none');
    expect(fitMark({ ...room, title: 740 }).text).toBeNull();
  });

  it('gives a centred title the same room on both sides', () => {
    const centered = { ...room, buttons: 0, centered: true };

    expect(fitMark({ ...centered, title: 500 }).text).toBe('address');
    expect(fitMark({ ...centered, title: 600 }).text).toBe('none');
  });

  it("lines up with the board's edge while there's room", () => {
    const centered = { ...room, buttons: 0, centered: true };

    expect(fitMark({ ...centered, inset: 40 })).toEqual({
      text: 'address',
      inset: 40,
    });
    // A narrow board: the page's edge rather than losing the name.
    expect(fitMark({ ...centered, inset: 240 })).toEqual({
      text: 'address',
      inset: 0,
    });
  });
});

describe('when it animates', () => {
  const country = (points = 0): Country => ({
    code: 'SE',
    name: 'Sweden',
    juryPoints: points,
    televotePoints: 0,
    points,
    lastReceivedPoints: null,
  });
  const stage = (id: string, points = 0) =>
    ({
      id,
      isOver: false,
      isJuryVoting: true,
      countries: [country(points)],
    } as unknown as EventStage);
  const show = (over: Partial<Parameters<typeof playsOpening>[0]> = {}) => ({
    eventStages: [stage('SF1'), stage('GF')],
    currentStageId: 'SF1',
    votingCountryIndex: 0,
    votingPointsIndex: 0,
    televotingProgress: 0,
    ...over,
  });

  beforeEach(noteOpeningSeen);

  it('plays once when a contest starts', () => {
    expect(playsOpening(show())).toBe(false);
    noteShowStart();
    expect(playsOpening(show())).toBe(true);
    noteOpeningSeen();
    expect(playsOpening(show())).toBe(false);
  });

  it('stays still on Restart, and plays for the next contest', () => {
    expectRestart();
    noteShowStart();
    expect(playsOpening(show())).toBe(false);
    noteShowStart();
    expect(playsOpening(show())).toBe(true);
  });

  it('is too late once there are points, or in the next stage', () => {
    noteShowStart();
    expect(
      playsOpening(show({ eventStages: [stage('SF1', 12), stage('GF')] })),
    ).toBe(false);
    expect(playsOpening(show({ votingPointsIndex: 1 }))).toBe(false);
    expect(playsOpening(show({ currentStageId: 'GF' }))).toBe(false);
  });
});
