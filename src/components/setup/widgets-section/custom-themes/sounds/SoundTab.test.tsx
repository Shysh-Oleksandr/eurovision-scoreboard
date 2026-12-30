import { NextIntlClientProvider } from 'next-intl';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';

import en from '../../../../../../messages/en.json';

import type { SoundSlots } from './soundSlots';
import SoundTab from './SoundTab';

import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';
import type { LibrarySound, SoundLibraryResponse } from '@/types/soundLibrary';

/*
 * The Sound tab: a set replaces every sound and Undo brings them back, a
 * sound from the picker lands on its moment, page links are refused, and a
 * sound that can't play says why.
 */

const mocks = vi.hoisted(() => ({
  library: undefined as unknown,
  toastWithAction: vi.fn(),
  checkSound: vi.fn(),
}));

vi.mock('@/api/soundLibrary', () => ({
  useSoundLibraryQuery: () => ({
    data: mocks.library,
    status: 'success',
    fetchStatus: 'idle',
    refetch: vi.fn(),
  }),
}));
vi.mock('@/components/common/ToastBody', () => ({
  toastWithAction: mocks.toastWithAction,
}));
vi.mock('@/soundLibrary/checkSound', async (original) => ({
  ...(await original<typeof import('@/soundLibrary/checkSound')>()),
  checkSound: mocks.checkSound,
}));
vi.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery: () => true }));
vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/components/common/Modal/FramedModal', () => ({
  default: ({
    title,
    tabs,
    renderPanel,
  }: {
    title: string;
    tabs: {
      items: { value: string; label: string }[];
      value: string;
      onChange: (value: string) => void;
    };
    renderPanel: (value: string) => React.ReactNode;
  }) => (
    <div role="dialog" aria-label={title}>
      {tabs.items.map((tab) => (
        <button key={tab.value} onClick={() => tabs.onChange(tab.value)}>
          {tab.label}
        </button>
      ))}
      {renderPanel(tabs.value)}
    </div>
  ),
}));

const sound = (
  id: string,
  moment: ThemeSoundEventId,
  year: string,
): LibrarySound => ({
  _id: id,
  url: `https://cdn.example.com/sounds/library/${id}.mp3`,
  durationMs: 12_000,
  peaks: Array(72).fill(50),
  moments: [moment],
  label: { moment, year },
  fans: 178,
});

const LIBRARY: SoundLibraryResponse = {
  sounds: [
    sound('douze25', 'douzePoints', '2025'),
    sound('douze22', 'douzePoints', '2022'),
    sound('winner25', 'winner', '2025'),
    sound('jury25', 'pointsAwarded', '2025'),
  ],
  sets: [
    {
      _id: 'set25',
      year: '2025',
      sounds: {
        douzePoints: 'douze25',
        winner: 'winner25',
        pointsAwarded: 'jury25',
      },
    },
  ],
  blockedUrls: [],
};

let latest: SoundSlots;

const Editor = ({ initial }: { initial: SoundSlots }) => {
  const [slots, setSlots] = useState(initial);

  latest = slots;

  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <SoundTab
        slots={slots}
        onChange={setSlots}
        baseThemeYear="2025"
        removedUrls={new Set()}
      />
    </NextIntlClientProvider>
  );
};

const row = (moment: ThemeSoundEventId) =>
  within(document.querySelector<HTMLElement>(`[data-moment="${moment}"]`)!);

beforeEach(() => {
  mocks.library = LIBRARY;
  mocks.checkSound.mockResolvedValue({ state: 'plays', durationMs: 5000 });
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SoundTab', () => {
  it('replaces every sound with a set, and brings them back', () => {
    const own = { url: 'https://example.com/flags.mp3', delayMs: 500 };

    render(<Editor initial={{ flagParade: own }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Change set' }));
    fireEvent.click(screen.getByRole('button', { name: 'Use 2025' }));

    expect(Object.keys(latest).sort()).toEqual([
      'douzePoints',
      'pointsAwarded',
      'winner',
    ]);
    expect(screen.getByText('This theme uses the 2025 set.')).toBeVisible();
    expect(row('douzePoints').getByText('2025, 0:12')).toBeVisible();

    const [[toast]] = mocks.toastWithAction.mock.calls;

    expect(toast.message).toBe('Sounds from 2025 added');
    React.act(() => toast.onAction());
    expect(latest).toEqual({ flagParade: own });
  });

  it('puts a sound from the library on its moment and keeps the delay', () => {
    render(
      <Editor
        initial={{ douzePoints: { url: LIBRARY.sounds[0].url, delayMs: 500 } }}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Change the sound for 12 points' }),
    );

    const dialog = within(screen.getByRole('dialog', { name: '12 points' }));

    expect(dialog.getByText('In use: 12 points 2025')).toBeVisible();
    // Only sounds made for the moment, and no Use on the one in use.
    expect(dialog.getAllByRole('button', { name: /^Use / })).toHaveLength(1);
    fireEvent.click(dialog.getByRole('button', { name: 'Start later' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Use 12 points 2022' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(latest.douzePoints).toMatchObject({
      url: LIBRARY.sounds[1].url,
      delayMs: 750,
      librarySoundId: 'douze22',
    });
    expect(
      row('douzePoints').getByText('2022, 0:12, 0.75 s later'),
    ).toBeVisible();
  });

  it('refuses a page link with the reason, and takes a direct one', async () => {
    render(<Editor initial={{}} />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Choose a sound for Winner' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Your own' }));

    const field = screen.getByLabelText('Or link to a file');

    fireEvent.change(field, { target: { value: 'https://youtu.be/abc' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'That’s a YouTube page',
    );
    expect(latest.winner).toBeUndefined();

    mocks.checkSound.mockResolvedValueOnce({ state: 'broken' });
    fireEvent.change(field, { target: { value: 'https://example.com/a' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That link doesn’t open an audio file.',
    );

    fireEvent.change(field, { target: { value: 'https://example.com/a.mp3' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() =>
      expect(latest.winner?.url).toBe('https://example.com/a.mp3'),
    );
    expect(await screen.findByText('From example.com, 0:05')).toBeVisible();
  });

  it('says why sounds can’t play, and counts them on top', async () => {
    mocks.checkSound.mockImplementation((url: string) =>
      Promise.resolve({ state: url.includes('gone') ? 'broken' : 'plays' }),
    );
    render(
      <Editor
        initial={{
          winner: { url: 'https://www.youtube.com/watch?v=1' },
          stageStart: {
            url: 'https://cdn.example.com/themes/sounds/u/gone.mp3',
          },
          flagParade: { url: 'https://example.com/fine.mp3' },
        }}
      />,
    );

    // The page link is known before anything loads.
    expect(
      row('winner').getByText(
        'This link opens a YouTube page, not an audio file',
      ),
    ).toBeVisible();
    expect(
      await row('stageStart').findByText('The file no longer exists'),
    ).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent(
      '2 sounds in this theme can’t play. Choose others for them.',
    );
    expect(
      mocks.checkSound.mock.calls.some(([url]) => url.includes('youtube')),
    ).toBe(false);
  });

  it('leaves the sets out while the library is empty', () => {
    mocks.library = { sounds: [], sets: [], blockedUrls: [] };
    render(<Editor initial={{}} />);

    expect(screen.queryByText('Sound sets')).toBeNull();
    expect(screen.getByText('Background music')).toBeVisible();
  });
});
