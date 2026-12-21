import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import EntrySongsModal from './EntrySongsModal';

import { StageVotingMode } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useEntrySongsEditorStore } from '@/state/entrySongsEditorStore';
import { useGeneralStore } from '@/state/generalStore';

/*
 * The Artists and songs editor: it opens on what the contest shows (the
 * edition's songs), Save stores only what differs from them, Set all's
 * changes can be undone, and the die makes up an artist and a song.
 */

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery: () => false }));

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const field = (code: string, column: 'artist' | 'song') =>
  document.querySelector<HTMLInputElement>(
    `[data-songs-code="${code}"][data-songs-col="${column}"]`,
  )!;

const saveButton = () => screen.getByRole('button', { name: 'save' });

const openEditor = () => {
  act(() => useEntrySongsEditorStore.getState().open());
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EntrySongsModal />
    </QueryClientProvider>,
  );
};

describe('EntrySongsModal', () => {
  beforeEach(() => {
    cleanup();
    useGeneralStore.setState((state) => ({
      settings: { ...state.settings, contestYear: '2023' },
    }));
    useCountriesStore.setState({
      customCountries: [],
      entryOverrides: {},
      lineupSongs: {
        year: '2023',
        songs: {
          SE: { artist: 'Loreen', song: 'Tattoo' },
          FI: { artist: 'Käärijä', song: 'Cha Cha Cha' },
        },
      },
      contestSongs: {},
      eventAssignments: { SE: 'GF', FI: 'GF', NO: 'GF', DK: 'SF1' },
      configuredEventStages: [
        {
          id: 'SF1',
          name: 'Semi-Final 1',
          order: 0,
          votingMode: StageVotingMode.TELEVOTE_ONLY,
          countries: [],
          isOver: false,
          isJuryVoting: false,
        },
        {
          id: 'GF',
          name: 'Grand Final',
          order: 1,
          votingMode: StageVotingMode.JURY_AND_TELEVOTE,
          countries: [],
          isOver: false,
          isJuryVoting: true,
        },
      ],
    });
  });

  it('opens on the songs the contest shows and saves only what changed', () => {
    openEditor();

    expect(field('SE', 'artist').value).toBe('Loreen');
    expect(field('NO', 'song').value).toBe('');
    expect(saveButton()).toHaveProperty('disabled', true);

    fireEvent.change(field('NO', 'artist'), { target: { value: ' Nova ' } });
    fireEvent.change(field('NO', 'song'), { target: { value: 'Comet' } });
    fireEvent.change(field('FI', 'song'), { target: { value: '' } });
    fireEvent.change(field('FI', 'artist'), { target: { value: '' } });
    fireEvent.click(saveButton());

    expect(useCountriesStore.getState().contestSongs).toEqual({
      NO: { artist: 'Nova', song: 'Comet' },
      FI: null,
    });
    expect(useEntrySongsEditorStore.getState().isOpen).toBe(false);
  });

  it('keeps the songs of entries it doesn’t list', () => {
    useCountriesStore.setState({
      contestSongs: { IS: { song: 'Kept' } },
    });
    openEditor();
    fireEvent.change(field('DK', 'song'), { target: { value: 'New' } });
    fireEvent.click(saveButton());

    expect(useCountriesStore.getState().contestSongs).toEqual({
      IS: { song: 'Kept' },
      DK: { song: 'New' },
    });
  });

  it('clears everything with Set all and puts it back with Undo', () => {
    openEditor();
    fireEvent.click(screen.getByRole('button', { name: /setAll/ }));
    fireEvent.click(screen.getByText('clearAll'));

    expect(field('SE', 'artist').value).toBe('');
    expect(screen.getAllByText('doneClear').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'undo' }));
    expect(field('SE', 'artist').value).toBe('Loreen');
  });

  it('makes up an artist and a song with the die', async () => {
    openEditor();
    const [die] = screen.getAllByRole('button', { name: 'makeUpFor' });

    await act(async () => {
      fireEvent.click(die);
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    // The first row is Semi-Final 1's Denmark.
    expect(field('DK', 'artist').value).not.toBe('');
    expect(field('DK', 'song').value).not.toBe('');
  });
});
