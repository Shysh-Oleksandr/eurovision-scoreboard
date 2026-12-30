import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { act, cleanup, renderHook } from '@testing-library/react';

import { useShowSound } from './useShowSound';

import type { Country } from '@/models';
import { useScoreboardStore } from '@/state/scoreboardStore';

const calls = vi.hoisted(() => [] as string[]);

vi.mock('@/theme/sound/player', () => ({
  playSound: (moment: string) => calls.push(moment),
  endWinnerSound: () => calls.push('end'),
  prepareSounds: vi.fn(),
  stopAllSounds: vi.fn(),
  stopEffects: vi.fn(),
  syncMusic: vi.fn(),
}));
vi.mock('@/theme/sound/moments', () => ({
  watchSoundMoments: () => () => {},
}));
vi.mock('@/theme/sound/officialSoundsStore', () => ({
  useOfficialSoundsStore: () => null,
  getOfficialSounds: () => undefined,
  loadOfficialSounds: () => Promise.resolve(),
}));

const win = (code: string | null) =>
  act(() =>
    useScoreboardStore.setState({
      winnerCountry: code ? ({ code } as Country) : null,
    }),
  );
const show = (celebrationOpen: boolean) =>
  renderHook(({ open }) => useShowSound(true, open), {
    initialProps: { open: celebrationOpen },
  });

afterEach(cleanup);
beforeEach(() => {
  useScoreboardStore.setState({
    winnerCountry: null,
    isWinnerAnimationAlreadyDisplayed: false,
  });
});

it('waits for the final reveal to finish', () => {
  const { rerender } = show(false);

  calls.length = 0;
  win('SE');
  expect(calls).toEqual([]);

  rerender({ open: true });
  expect(calls).toEqual(['winner']);

  // Back from the reveal to the board, and there again.
  rerender({ open: false });
  rerender({ open: true });
  expect(calls).toEqual(['winner']);
});

it('plays at once without a reveal, and again for the next winner', () => {
  show(true);
  calls.length = 0;
  win('SE');
  win(null);
  win('SE');

  expect(calls).toEqual(['winner', 'end', 'winner']);
});

it('says nothing for a winner already celebrated before a reload', () => {
  useScoreboardStore.setState({
    winnerCountry: { code: 'SE' } as Country,
    isWinnerAnimationAlreadyDisplayed: true,
  });
  calls.length = 0;
  show(true);

  expect(calls).toEqual([]);
});
