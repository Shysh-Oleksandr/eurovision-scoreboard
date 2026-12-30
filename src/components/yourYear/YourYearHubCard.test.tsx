import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import en from '../../../messages/en.json';

import { useYourYearCardStore } from './yourYearCardStore';
import YourYearHubCard from './YourYearHubCard';

import { useFirstVisitStore } from '@/firstVisit/store';
import { useConfirmation } from '@/hooks/useConfirmation';

const confirmed = vi.hoisted(() => ({
  options: null as null | Record<string, any>,
}));

vi.mock('@/hooks/useConfirmation', () => ({
  useConfirmation: () => ({
    confirm: (options: Record<string, any>) => {
      confirmed.options = options;

      return false;
    },
  }),
}));

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-25T12:00:00Z'));
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(cleanup);

const renderCard = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="en" messages={en}>
        <YourYearHubCard />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );

describe('YourYearHubCard', () => {
  it('hides for the year after a confirmation that points to Profile', () => {
    // A clean test profile is a new fan's, whose cards wait.
    useFirstVisitStore.setState({ isNew: false });
    useYourYearCardStore.setState({ hiddenYears: [] });
    renderCard();
    expect(screen.getByText('Your 2026 in DouzePoints')).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Hide'));
    expect(confirmed.options).toMatchObject({
      key: 'hide-your-year-card',
      title: 'Hide Your 2026?',
      description:
        'It stays in your Profile: open it from there any time. The card comes back next December.',
    });

    act(() => confirmed.options!.onConfirm());
    expect(screen.queryByText('Your 2026 in DouzePoints')).toBeNull();
    expect(useYourYearCardStore.getState().hiddenYears).toEqual([2026]);
  });

  it('stays hidden for a hidden year', () => {
    useYourYearCardStore.setState({ hiddenYears: [2026] });
    renderCard();
    expect(screen.queryByText('Your 2026 in DouzePoints')).toBeNull();
    expect(useConfirmation).toBeTypeOf('function');
  });
});
