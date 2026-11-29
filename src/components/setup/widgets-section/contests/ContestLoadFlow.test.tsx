import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, cleanup, render, screen, waitFor } from '@testing-library/react';

import type { Contest } from '@/types/contest';

const mocks = vi.hoisted(() => ({
  apply: vi.fn(async () => undefined),
  applyTheme: vi.fn(async () => undefined),
  applyToProfile: vi.fn(async () => undefined),
  dirty: { value: false },
}));

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));
vi.mock('next/dynamic', () => ({
  default: () => (props: { initialMode: string }) =>
    <div data-testid="load-dialog">{props.initialMode}</div>,
}));
vi.mock('@/helpers/contestSnapshot', () => ({
  applyContestSnapshotToStores: mocks.apply,
  SimulationLoadOptions: { RESULTS: 'results', PRESENTATION: 'presentation' },
}));
vi.mock('@/helpers/contestFingerprint', () => ({
  isOpenContestDirty: () => mocks.dirty.value,
  markContestSetupClean: vi.fn(),
}));
vi.mock('./hooks/useApplyContestTheme', () => ({
  useApplyContestTheme: () => mocks.applyTheme,
}));
vi.mock('@/api/contests', () => ({
  useApplyContestMutation: () => ({ mutateAsync: mocks.applyToProfile }),
}));
vi.mock('@/helpers/toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('@/state/useAuthStore', () => ({
  useAuthStore: (select: (s: { user: null }) => unknown) =>
    select({ user: null }),
}));

const { useGeneralStore } = await import('@/state/generalStore');
const { default: ContestLoadFlow } = await import('./ContestLoadFlow');

const contest = {
  _id: 'c1',
  name: 'Neon Nights',
  standardThemeId: '2024',
  isSimulationStarted: false,
} as unknown as Contest;

describe('ContestLoadFlow', () => {
  afterEach(cleanup);

  beforeEach(() => {
    mocks.apply.mockClear();
    mocks.dirty.value = false;
    useGeneralStore.setState({ contestToLoad: null, activeContest: null });
  });

  it('opens a contest with nothing to decide in one tap', async () => {
    render(<ContestLoadFlow />);
    act(() =>
      useGeneralStore
        .getState()
        .setContestToLoad({ contest, snapshot: { setup: {} } }),
    );

    await waitFor(() =>
      expect(useGeneralStore.getState().activeContest?._id).toBe('c1'),
    );
    expect(mocks.apply).toHaveBeenCalledWith(
      { setup: {} },
      contest,
      false,
      expect.objectContaining({ setup: true, generalInfo: true }),
    );
    expect(screen.queryByTestId('load-dialog')).toBeNull();
  });

  it('asks how to open a simulated contest', () => {
    render(<ContestLoadFlow />);
    act(() =>
      useGeneralStore.getState().setContestToLoad({
        contest: { ...contest, isSimulationStarted: true },
        snapshot: { setup: {}, simulation: {} },
      }),
    );

    expect(screen.getByTestId('load-dialog')).toHaveTextContent('open');
    expect(mocks.apply).not.toHaveBeenCalled();
  });

  it('asks before replacing unsaved changes', () => {
    mocks.dirty.value = true;
    render(<ContestLoadFlow />);
    act(() =>
      useGeneralStore
        .getState()
        .setContestToLoad({ contest, snapshot: { setup: {} } }),
    );

    expect(screen.getByTestId('load-dialog')).toBeInTheDocument();
    expect(mocks.apply).not.toHaveBeenCalled();
  });

  it('always asks which parts to copy', () => {
    render(<ContestLoadFlow />);
    act(() =>
      useGeneralStore
        .getState()
        .setContestToLoad({ contest, snapshot: { setup: {} }, mode: 'copy' }),
    );

    expect(screen.getByTestId('load-dialog')).toHaveTextContent('copy');
  });
});
