import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';

import messages from '../../../messages/en.json';

import CountryTable from './CountryTable';

import type { PublicLeaderboardRow } from '@/types/publicLeaderboard';

vi.unmock('next-intl');

const row = (
  code: string,
  name: string,
  over: Partial<PublicLeaderboardRow>,
) => ({
  row: {
    code,
    wins: 0,
    finals: 0,
    participations: 0,
    winRate: null,
    podiums: 0,
    top5: 0,
    top10: 0,
    avgGrandFinalPoints: null,
    totalGrandFinalPoints: 0,
    ...over,
  },
  entry: { code, name },
});

const rows = [
  row('GB', 'United Kingdom', { wins: 9, podiums: 35, winRate: 0.1 }),
  row('IT', 'Italy', { wins: 9, podiums: 47, winRate: 0.2 }),
  row('AD', 'Andorra', { wins: 1 }),
];

const setup = () => {
  const onOpen = vi.fn();

  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <CountryTable
        rows={rows}
        columns={[
          { key: 'wins', label: 'Wins', value: (r) => r.wins, format: String },
          {
            key: 'winRate',
            label: 'Win rate',
            value: (r) => r.winRate,
            format: String,
          },
        ]}
        hrefOf={(code) => (code === 'AD' ? null : `/history/country/${code}`)}
        onOpen={onOpen}
        background="var(--p-950)"
      />
    </NextIntlClientProvider>,
  );

  return { onOpen };
};

const order = () =>
  screen
    .getAllByRole('rowheader')
    .map((cell) => within(cell).getByTitle(/./).textContent);
const places = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => r.children[0].textContent);

describe('CountryTable', () => {
  afterEach(cleanup);

  it('starts by wins; level countries go by who came close more often', () => {
    setup();
    expect(order()).toEqual(['Italy', 'United Kingdom', 'Andorra']);
    expect(places()).toEqual(['1', '2', '3']);
  });

  it('sorts by a header’s button, and says which way', () => {
    setup();
    const button = screen.getByRole('button', { name: 'Win rate' });

    fireEvent.click(button);
    expect(button.closest('th')?.getAttribute('aria-sort')).toBe('descending');
    expect(order()).toEqual(['Italy', 'United Kingdom', 'Andorra']);

    // A missing number is last either way.
    fireEvent.click(button);
    expect(button.closest('th')?.getAttribute('aria-sort')).toBe('ascending');
    expect(order()).toEqual(['United Kingdom', 'Italy', 'Andorra']);
  });

  it('has no places by name', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Country' }));
    expect(order()).toEqual(['Andorra', 'Italy', 'United Kingdom']);
    expect(places()).toEqual(['', '', '']);
  });

  it('opens a country with a page, and only that', () => {
    const { onOpen } = setup();

    fireEvent.click(screen.getByRole('link', { name: 'Italy' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith('/history/country/IT');

    fireEvent.click(screen.getByText('Andorra'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('link', { name: 'Andorra' })).toBeNull();
  });
});
