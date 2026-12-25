import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import en from '../../../messages/en.json';

import YourYearModal from './YourYearModal';

import { queryKeys } from '@/api/queryKeys';
import { useAuthStore } from '@/state/useAuthStore';
import type { YearRecap } from '@/yourYear/types';

const post = vi.hoisted(() => vi.fn());

vi.mock('@/api/client', () => ({
  api: { post, get: vi.fn(), patch: vi.fn() },
}));

const recap: YearRecap = {
  id: 'r1',
  factsHash: 'h1',
  year: 2026,
  tier: 'basic',
  facts: {
    version: 1,
    year: 2026,
    tier: 'basic',
    numbers: {
      contestsMade: 2,
      contestsFinished: 1,
      stagesRun: 3,
      nationalFinals: 0,
      busiestDay: null,
      busiestMonth: null,
    },
    decoded: { contests: 2, capped: false },
    edition: null,
    champion: { code: 'SE', wins: 1, distinctWinners: 1 },
    douze: null,
    juryTelevote: null,
    closestFinish: null,
    look: { theme: null, host: null },
    made: {
      themes: 0,
      customEntries: 0,
      designs: 0,
      seasons: 0,
      calendarEvents: 0,
    },
    community: { likesReceived: 0, followersGained: 0 },
    customNames: {},
  },
  label: { id: 'regular', values: { contests: 2 } },
  ai: null,
  isPublic: false,
  moderated: false,
  frozen: false,
  computedAt: '2026-12-24T00:00:00Z',
};

const renderModal = (
  data: YearRecap,
  viewer: { userId: string; name: string } | null = null,
) => {
  const client = new QueryClient();

  client.setQueryData(
    viewer
      ? queryKeys.user.publicYourYear(viewer.userId, 2026)
      : queryKeys.user.yourYear(2026),
    data,
  );

  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={en}>
        <YourYearModal year={2026} viewer={viewer} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
};

const fullRecap: YearRecap = {
  ...recap,
  tier: 'full',
  facts: { ...recap.facts, tier: 'full' },
};

beforeAll(() => {
  // jsdom has neither; the modal frame measures and matches media queries.
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(cleanup);

describe('YourYearModal', () => {
  it('announces one call at a time, ending on the label and Share image', () => {
    renderModal(recap);

    expect(screen.getByText('Your 2026')).toBeTruthy();
    expect(screen.getByText('2 contests')).toBeTruthy();
    expect(screen.getByText('Your year in numbers')).toBeTruthy();
    expect(screen.getByText('1 finished and 3 stages run.')).toBeTruthy();
    expect(screen.getByText('1 of 3')).toBeTruthy();

    const nextButtons = screen.getAllByRole('button', { name: /^Next/ });

    fireEvent.click(nextButtons[nextButtons.length - 1]);
    expect(screen.getByText('Your champion')).toBeTruthy();
    expect(screen.getByText('2 of 3')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText('The regular')).toBeTruthy();
    expect(screen.getByText('And our 12 points go to…')).toBeTruthy();
    expect(screen.getByText('2 contests, steady all year.')).toBeTruthy();
    expect(screen.getByText('Share image')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByText('2 of 3')).toBeTruthy();
  });

  it('lists every call with Show all', () => {
    renderModal(recap);
    fireEvent.click(screen.getByText('Show all'));

    expect(screen.getByText('Your year in numbers')).toBeTruthy();
    expect(screen.getByText('Your champion')).toBeTruthy();
    expect(screen.getByText('The regular')).toBeTruthy();
    expect(screen.getByText('One at a time')).toBeTruthy();
  });

  it('says so when the year is empty', () => {
    renderModal({
      ...recap,
      tier: 'none',
      facts: { ...recap.facts, tier: 'none' },
    });

    expect(
      screen.getByText(
        'Nothing to look back on in 2026 yet. Run a contest and come back.',
      ),
    ).toBeTruthy();
  });

  it('asks once for the AI text of a full recap and shows it in place', async () => {
    post.mockResolvedValue({
      data: {
        ai: {
          locale: 'en',
          factsHash: 'h1',
          model: 'claude-haiku-5-5',
          blurbs: { numbers: 'Two contests, one finished: a quiet start.' },
          generatedAt: '2026-12-24T00:00:00Z',
        },
      },
    });
    renderModal(fullRecap);

    expect(
      await screen.findByText('Two contests, one finished: a quiet start.'),
    ).toBeTruthy();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith('/your-year/2026/blurbs', {
      locale: 'en',
    });
  });

  it('shows a fan’s recap read only, with Report and no share or switch', async () => {
    post.mockClear();
    useAuthStore.setState({
      user: { _id: 'me', username: 'me' },
    } as never);
    renderModal(fullRecap, { userId: 'u2', name: 'Ana' });

    expect(screen.getByText('Ana’s 2026')).toBeTruthy();
    expect(screen.getByLabelText('Report')).toBeTruthy();
    fireEvent.click(screen.getByText('Show all'));
    expect(screen.queryByText('Share image')).toBeNull();
    expect(screen.queryByText('Show on my profile')).toBeNull();
    await waitFor(() => expect(post).not.toHaveBeenCalled());
  });

  it('offers Show on my profile to the owner', () => {
    renderModal(recap);
    fireEvent.click(screen.getByText('Show all'));

    expect(screen.getByText('Show on my profile')).toBeTruthy();
    expect(screen.getByText('Only you can see it.')).toBeTruthy();
  });
});
