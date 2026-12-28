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
  within,
} from '@testing-library/react';

import messages from '../../../../../messages/en.json';

import CreateContestModal from './CreateContestModal';

import { queryClient } from '@/api/queryClient';
import { useGeneralStore } from '@/state/generalStore';
import { useNextYearStore } from '@/state/nextYearStore';
import { useAuthStore } from '@/state/useAuthStore';
import type { Contest } from '@/types/contest';

const { api, prepareLogo } = vi.hoisted(() => ({
  api: { post: vi.fn(), patch: vi.fn(), delete: vi.fn(), get: vi.fn() },
  prepareLogo: vi.fn(),
}));

vi.mock('@/api/client', () => ({ api }));
vi.mock('@/contestLogo/prepareLogo', async (original) => ({
  ...(await original<object>()),
  prepareLogo,
}));
vi.mock('@/helpers/contestSnapshot', async (original) => ({
  ...(await original<object>()),
  buildContestSnapshotFromStores: () => ({ setup: { stages: [] } }),
}));

const URL_ = 'https://cdn.example/logo.png';
const wide = { aspect: 3, backing: false };
const mine = {
  _id: 'c1',
  userId: 'me',
  name: 'Nordlys',
  year: 2026,
  hostingCountryCode: 'NO',
  isPublic: true,
} as Contest;
const banner = { ...mine, logoUrl: URL_ };
const withLogo = { ...banner, logoDisplay: wide };

const show = (contest: Contest | null, mode: 'new' | 'details') => {
  useGeneralStore.setState((state) => ({
    activeContest: contest,
    settings: {
      ...state.settings,
      contestName: 'Nordlys',
      contestYear: '2026',
      hostingCountryCode: 'NO',
      winterEffects: 'off',
    },
  }));
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QueryClientProvider client={queryClient}>
        <CreateContestModal
          isOpen
          onClose={() => undefined}
          mode={mode}
          contest={mode === 'details' ? contest! : undefined}
        />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
};
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));
const pick = async () => {
  const input = document.querySelector('input[type=file]')!;

  await act(async () => {
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] },
    });
  });
};
const save = async (name: RegExp) => {
  await act(async () => click(name));
  await waitFor(() =>
    expect(api.post.mock.calls.length + api.patch.mock.calls.length).not.toBe(
      0,
    ),
  );
};
const logoCalls = () =>
  [...api.post.mock.calls, ...api.delete.mock.calls]
    .map(([url]) => url as string)
    .filter((url) => url.includes('/logo'));

describe('the logo in the contest dialogs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.matchMedia = (() => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as never;
    queryClient.clear();
    api.get.mockResolvedValue({ data: [] });
    api.patch.mockImplementation(async () => ({
      data: useGeneralStore.getState().activeContest,
    }));
    api.delete.mockResolvedValue({ data: mine });
    api.post.mockImplementation(async (url: string) => ({
      data: url === '/contests' ? { ...mine, _id: 'new' } : withLogo,
    }));
    prepareLogo.mockResolvedValue({
      dataUrl: 'data:image/png;base64,eA==',
      display: wide,
    });
    useGeneralStore.setState({ draftLogo: null });
    useNextYearStore.setState({ chain: null });
    useAuthStore.setState({ user: { _id: 'me', username: 'me' } as never });
  });
  afterEach(cleanup);

  it('uploads one when the details are saved, not before', async () => {
    show(mine, 'details');
    await pick();
    expect(logoCalls()).toEqual([]);
    await save(/save details/i);
    await waitFor(() => expect(logoCalls()).toEqual(['/contests/c1/logo']));
    await waitFor(() =>
      expect(useGeneralStore.getState().activeContest).toEqual(withLogo),
    );
  });

  it('removes one', async () => {
    show(withLogo, 'details');
    click('Remove');
    await save(/save details/i);
    await waitFor(() => expect(api.delete).toHaveBeenCalledOnce());
  });

  it('sends only the name’s choice when only that changed', async () => {
    show(withLogo, 'details');
    click(/Show the contest name/);
    await save(/save details/i);
    expect(api.patch.mock.calls[0][1]).toMatchObject({ logoShowName: true });
    expect(logoCalls()).toEqual([]);
  });

  it('leaves an untouched logo alone', async () => {
    show(withLogo, 'details');
    await save(/save details/i);
    expect(api.patch.mock.calls[0][1]).not.toHaveProperty('logoShowName');
    expect(logoCalls()).toEqual([]);
  });

  describe('the banner', () => {
    const FILE = new File(['x'], 'b.png', { type: 'image/png' });
    const field = () => screen.getByRole('group', { name: 'Banner' });
    const shown = () => field().querySelector('img')?.getAttribute('src');
    const pickBanner = async () => {
      fireEvent.change(field().querySelector('input[type=file]')!, {
        target: { files: [FILE] },
      });
      await waitFor(() => expect(shown()).toMatch(/^data:/));
    };
    const inField = (name: string) =>
      fireEvent.click(within(field()).getByRole('button', { name }));
    const bannerCalls = () =>
      [
        ...api.post.mock.calls.map(([url]) => `POST ${url}`),
        ...api.delete.mock.calls.map(([url]) => `DELETE ${url}`),
      ].filter((call) => /\/(logo|banner)/.test(call));

    it('from before logos is still the banner, and stays untouched', async () => {
      show(banner, 'details');
      expect(shown()).toBe(URL_);
      expect(
        screen.getByRole('button', { name: /Upload a logo/ }),
      ).toBeTruthy();
      await save(/save details/i);
      expect(bannerCalls()).toEqual([]);
    });

    it('is added as it is, without touching the logo', async () => {
      show(withLogo, 'details');
      expect(shown()).toBeUndefined();
      await pickBanner();
      await save(/save details/i);
      await waitFor(() =>
        expect(bannerCalls()).toEqual(['POST /contests/c1/banner']),
      );
      expect((api.post.mock.calls[0][1] as FormData).get('file')).toBe(FILE);
      expect(prepareLogo).not.toHaveBeenCalled();
    });

    it('is replaced', async () => {
      show(banner, 'details');
      await pickBanner();
      await save(/save details/i);
      await waitFor(() =>
        expect(bannerCalls()).toEqual(['POST /contests/c1/banner']),
      );
    });

    it('is removed, and the logo stays', async () => {
      show({ ...withLogo, bannerUrl: 'https://cdn.example/b.png' }, 'details');
      expect(shown()).toBe('https://cdn.example/b.png');
      inField('Remove');
      await save(/save details/i);
      await waitFor(() =>
        expect(bannerCalls()).toEqual(['DELETE /contests/c1/banner']),
      );
    });

    it('stays when a logo is added', async () => {
      show(banner, 'details');
      await pick();
      await save(/save details/i);
      await waitFor(() =>
        expect(bannerCalls()).toEqual(['POST /contests/c1/logo']),
      );
    });

    it('goes up with a new contest, which is saved without it if it fails', async () => {
      api.post.mockImplementation(async (url: string) => {
        if (url === '/contests') return { data: { ...mine, _id: 'new' } };
        throw new Error('offline');
      });
      show(null, 'new');
      await pickBanner();
      await save(/save contest/i);
      await waitFor(() =>
        expect(bannerCalls()).toEqual(['POST /contests/new/banner']),
      );
      await waitFor(() =>
        expect(useGeneralStore.getState().activeContest?._id).toBe('new'),
      );
    });

    it('isn’t taken over by a copy', async () => {
      show({ ...banner, _id: 'theirs', userId: 'other' }, 'new');
      expect(shown()).toBeUndefined();
      await save(/save a copy/i);
      await waitFor(() =>
        expect(useGeneralStore.getState().activeContest?._id).toBe('new'),
      );
      expect(bannerCalls()).toEqual([]);
    });
  });

  it('says when an image can’t be read', async () => {
    prepareLogo.mockRejectedValueOnce(new Error('x'));
    show(mine, 'details');
    await pick();
    expect(screen.getByRole('alert').textContent).toMatch(/can't be read/);
  });

  describe('Save a copy', () => {
    const theirs = { ...withLogo, _id: 'theirs', userId: 'other' };

    it('copies the original’s', async () => {
      show(theirs, 'new');
      await save(/save a copy/i);
      await waitFor(() =>
        expect(api.post).toHaveBeenCalledWith('/contests/new/logo/copy', {
          from: 'theirs',
        }),
      );
    });

    it('doesn’t when it was replaced or removed', async () => {
      show(theirs, 'new');
      await pick();
      await save(/save a copy/i);
      await waitFor(() => expect(logoCalls()).toEqual(['/contests/new/logo']));

      cleanup();
      vi.clearAllMocks();
      show(theirs, 'new');
      click('Remove');
      await save(/save a copy/i);
      await waitFor(() =>
        expect(useGeneralStore.getState().activeContest?._id).toBe('new'),
      );
      expect(logoCalls()).toEqual([]);
    });
  });

  it('saves the contest when its logo fails, and keeps the logo', async () => {
    api.post.mockImplementation(async (url: string) => {
      if (url === '/contests') return { data: { ...mine, _id: 'new' } };
      throw new Error('offline');
    });
    show(null, 'new');
    await pick();
    await save(/save contest/i);
    await waitFor(() =>
      expect(useGeneralStore.getState().activeContest?._id).toBe('new'),
    );
    expect(useGeneralStore.getState().draftLogo).toMatchObject({
      kind: 'image',
      display: wide,
    });
  });

  it('offers last year’s to the contest Next year started', async () => {
    useNextYearStore.setState({
      chain: {
        name: 'Nordlys',
        year: '2026',
        groupId: '',
        isPublic: true,
        lastLogo: {
          kind: 'copy',
          fromContestId: 'last',
          url: URL_,
          display: wide,
        },
      },
    });
    show(null, 'new');
    click(/Use last year's logo/);
    await save(/save contest/i);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/contests/new/logo/copy', {
        from: 'last',
      }),
    );
  });
});
