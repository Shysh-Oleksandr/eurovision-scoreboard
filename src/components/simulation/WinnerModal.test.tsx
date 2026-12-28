import { NextIntlClientProvider } from 'next-intl';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import en from '../../../messages/en.json';

import WinnerModal from './WinnerModal';

import type { Country } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

const mocks = vi.hoisted(() => ({
  finalEnd: null as null | Record<string, unknown>,
  canWatch: false,
  watch: vi.fn(),
  openNextYear: vi.fn(),
}));

vi.mock('@/components/seasons/useNationalFinalEnd', () => ({
  useNationalFinalEnd: () => mocks.finalEnd,
}));
vi.mock('@/components/seasons/useMakeItASeason', () => ({
  useMakeItASeason: () => ({
    canMake: false,
    needsConnection: false,
    isComingEurovision: false,
    making: false,
    make: vi.fn(),
  }),
}));
vi.mock('@/state/quickResultStore', () => ({
  useCanWatchQuickResult: () => mocks.canWatch,
  watchQuickResult: mocks.watch,
}));
vi.mock('@/state/nextYearStore', () => ({ openNextYear: mocks.openNextYear }));
vi.mock('@/hooks/useEntrySongs', () => ({
  useEntrySong: () => ({ artist: 'Loreen', song: 'Tattoo' }),
}));

const winner: Country = {
  code: 'SE',
  name: 'Sweden',
  juryPoints: 340,
  televotePoints: 243,
  points: 583,
  lastReceivedPoints: null,
};

const open = () => {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <WinnerModal />
    </NextIntlClientProvider>,
  );
  act(() => void vi.advanceTimersByTime(3000));
};
const buttons = () =>
  screen.getAllByRole('button').map((b) => b.textContent || b.ariaLabel);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}

      disconnect() {}
    },
  );
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  mocks.finalEnd = null;
  mocks.canWatch = false;
  mocks.openNextYear.mockClear();
  useGeneralStore.setState((state) => ({
    settings: {
      ...state.settings,
      contestName: 'Eurovision',
      contestYear: '2023',
      winnerPopupStyle: 'flag',
    },
  }));
  useScoreboardStore.setState({
    winnerCountry: winner,
    isWinnerAnimationAlreadyDisplayed: false,
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useScoreboardStore.setState({ winnerCountry: null });
});

describe('WinnerModal', () => {
  it('says who won what, with how many points and which song', () => {
    open();

    const dialog = screen.getByRole('dialog', { name: 'Sweden' });

    expect(dialog.textContent).toContain(
      'wins Eurovision 2023 with 583 points',
    );
    expect(dialog.textContent).toContain('Loreen – Tattoo');
    expect(buttons()).toEqual(['Start over', 'Next year', 'Close']);
  });

  it('waits three seconds and stays away once it was seen', () => {
    useScoreboardStore.setState({ isWinnerAnimationAlreadyDisplayed: true });
    open();

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes first, then runs one action even when tapped twice', () => {
    open();

    const nextYear = screen.getByText('Next year');

    fireEvent.click(nextYear);
    fireEvent.click(nextYear);
    expect(mocks.openNextYear).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(300));
    expect(mocks.openNextYear).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('only closes on Escape, the close button or a tap on the flag', () => {
    const setSetupOpen = vi.spyOn(
      useCountriesStore.getState(),
      'setEventSetupModalOpen',
    );

    open();
    fireEvent.click(screen.getByText('Sweden'));
    act(() => void vi.advanceTimersByTime(300));
    expect(screen.queryByRole('dialog')).not.toBeNull();

    fireEvent.keyDown(window, { key: 'Escape' });
    act(() => void vi.advanceTimersByTime(300));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(setSetupOpen).not.toHaveBeenCalled();
  });

  it('offers to watch a Quick result', () => {
    mocks.canWatch = true;
    open();

    expect(buttons()).toEqual([
      'Watch it anyway',
      'Start over',
      'Next year',
      'Close',
    ]);
  });

  it("ends a season's national final with the way on", () => {
    const goNext = vi.fn();

    mocks.finalEnd = {
      mainTitle: 'Eurovision 2027',
      countryName: 'Sweden',
      nextTitle: 'UMK 2027',
      goBack: vi.fn(),
      goNext,
    };
    open();

    expect(screen.getByText('Goes to Eurovision 2027 for Sweden')).toBeTruthy();
    expect(buttons()).toEqual([
      'Start over',
      'Back to Eurovision 2027',
      'Next: UMK 2027',
      'Close',
    ]);
    fireEvent.click(screen.getByText('Next: UMK 2027'));
    act(() => void vi.advanceTimersByTime(300));
    expect(goNext).toHaveBeenCalledTimes(1);
  });
});
