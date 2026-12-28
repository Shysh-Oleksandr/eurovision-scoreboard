import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import messages from '../../../../../messages/en.json';

import { useContestSave } from './useContestSave';

import { queryClient } from '@/api/queryClient';
import { ConfirmationProvider } from '@/components/common/ConfirmationProvider';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';
import type { Contest } from '@/types/contest';

const { api } = vi.hoisted(() => ({
  api: { post: vi.fn(), patch: vi.fn(), delete: vi.fn(), get: vi.fn() },
}));

vi.mock('@/api/client', () => ({ api }));
vi.mock('next/dynamic', () => ({
  default: () => (props: { mode: string; isOpen: boolean }) =>
    props.isOpen ? <div data-testid="save-dialog">{props.mode}</div> : null,
}));
vi.mock('@/helpers/contestSnapshot', async (original) => ({
  ...(await original<object>()),
  buildContestSnapshotFromStores: () => ({ setup: { stages: [] } }),
}));

const finished = {
  _id: 'c1',
  userId: 'me',
  name: 'Afrivision',
  year: 2025,
  hostingCountryCode: 'SC',
  isPublic: true,
  winner: { code: 'SL' },
} as Contest;

const SaveButton = () => {
  const { save, dialogElement } = useContestSave();

  return (
    <>
      <button type="button" onClick={save}>
        Card save
      </button>
      {dialogElement}
    </>
  );
};

/** Presses Save with `contest` open and `year` typed on the card. */
const pressSave = async (contest: Contest, year: string) => {
  useGeneralStore.setState((state) => ({
    activeContest: contest,
    settings: {
      ...state.settings,
      contestName: 'Asiavision',
      contestYear: year,
      winterEffects: 'off',
    },
  }));
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={queryClient}>
        <ConfirmationProvider>
          <SaveButton />
        </ConfirmationProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
  await press('Card save');
};
const press = (name: string) =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
const question = () => screen.queryByText('Save 1958 as a new contest?');

describe('Save with another year typed over a saved contest', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.matchMedia = (() => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as never;
    queryClient.clear();
    api.get.mockResolvedValue({ data: [] });
    api.patch.mockImplementation(async (_url: string, body: object) => ({
      data: { ...finished, ...body },
    }));
    useGeneralStore.setState({ draftLogo: null });
    useAuthStore.setState({ user: { _id: 'me', username: 'me' } as never });
  });
  afterEach(async () => {
    const cancel = screen.queryByRole('button', { name: 'Cancel' });

    // The question lives in a store: don't leave it for the next test.
    if (cancel) await act(async () => fireEvent.click(cancel));
    cleanup();
  });

  it('asks before replacing one that has a winner', async () => {
    await pressSave(finished, '1958');

    expect(question()).toBeInTheDocument();
    expect(
      screen.getByText(/“Afrivision” \(2025\) already has a result/),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/don't show/i)).toBeNull();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('opens the save dialog for a new contest, the saved one untouched', async () => {
    await pressSave(finished, '1958');
    await press('Save as new');

    expect(screen.getByTestId('save-dialog')).toHaveTextContent('new');
    expect(question()).toBeNull();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('saves as new on Enter, never over the old one', async () => {
    await pressSave(finished, '1958');
    await act(async () => {
      fireEvent.keyDown(window, { key: 'Enter' });
    });

    expect(screen.getByTestId('save-dialog')).toBeInTheDocument();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('replaces it when told to, and then stops asking', async () => {
    await pressSave(finished, '1958');
    await press('Replace 2025');

    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(api.patch.mock.calls[0][1]).toMatchObject({ year: 1958 });
    await waitFor(() =>
      expect(useGeneralStore.getState().activeContest?.year).toBe(1958),
    );

    await press('Card save');
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(2));
    expect(question()).toBeNull();
  });

  it('does nothing on Cancel', async () => {
    await pressSave(finished, '1958');
    await press('Cancel');

    expect(question()).toBeNull();
    expect(screen.queryByTestId('save-dialog')).toBeNull();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it.each([
    ['the same year', finished, '2025'],
    ['no winner yet', { ...finished, winner: undefined }, '1958'],
    ['no year saved', { ...finished, year: undefined }, '1958'],
    ['no year typed', finished, ''],
  ])('saves in one tap: %s', async (_case, contest, year) => {
    await pressSave(contest as Contest, year);

    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/as a new contest\?/)).toBeNull();
  });
});
