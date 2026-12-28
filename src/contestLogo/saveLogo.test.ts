import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readDraftImage } from './draftImages';
import type { DraftLogo } from './model';
import { attachLogo, toDraftLogo } from './saveLogo';

import { useGeneralStore } from '@/state/generalStore';
import { getChainDefaults, useNextYearStore } from '@/state/nextYearStore';
import type { Contest } from '@/types/contest';

const { api, assets } = vi.hoisted(() => ({
  api: { post: vi.fn(), patch: vi.fn(), delete: vi.fn(), get: vi.fn() },
  assets: new Map<string, unknown>(),
}));

vi.mock('@/api/client', () => ({ api }));
vi.mock('@/helpers/indexedDB', async (original) => ({
  ...(await original<object>()),
  readAppAsset: async (key: string) => assets.get(key),
  writeAppAsset: async (key: string, value: unknown) => {
    assets.set(key, value);
  },
  deleteAppAssets: async (prefix: string, keep: Set<string>) => {
    [...assets.keys()].forEach((key) => {
      if (key.startsWith(prefix) && !keep.has(key)) assets.delete(key);
    });
  },
}));

const PNG = `data:image/png;base64,${btoa('png')}`;
const display = { aspect: 2, backing: false };
const contest = { _id: 'new', name: 'Nordlys' } as Contest;
const picked = { kind: 'picked' as const, dataUrl: PNG, display };
const copy: DraftLogo = {
  kind: 'copy',
  fromContestId: 'old',
  url: 'https://cdn/old.png',
  display,
};
const general = () => useGeneralStore.getState();

describe('attachLogo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    assets.clear();
    useGeneralStore.setState({ draftLogo: null, activeContest: null });
    useNextYearStore.setState({ chain: null });
    api.post.mockResolvedValue({ data: { ...contest, logoUrl: 'saved' } });
  });

  it('uploads a picked image with how it’s drawn', async () => {
    const result = await attachLogo(contest, {
      ...picked,
      display: { ...display, showName: true },
    });
    const [url, form] = api.post.mock.calls[0] as [string, FormData];

    expect(url).toBe('/contests/new/logo');
    expect((form.get('file') as File).type).toBe('image/png');
    expect(JSON.parse(form.get('display') as string)).toEqual({
      aspect: 2,
      backing: false,
      showName: true,
    });
    expect(result).toMatchObject({
      contest: { logoUrl: 'saved' },
      draft: null,
      problem: null,
    });
  });

  it('does nothing without a logo', async () => {
    expect(await attachLogo(contest, null)).toEqual({
      contest,
      draft: null,
      problem: null,
    });
    expect(api.post).not.toHaveBeenCalled();
  });

  it('keeps an image that didn’t upload for the next save', async () => {
    api.post.mockRejectedValueOnce(new Error('offline'));
    const failed = await attachLogo(contest, picked);

    expect(failed).toMatchObject({ contest, problem: 'failed' });
    expect(failed.draft).toMatchObject({ kind: 'image', display });

    const again = await attachLogo(contest, failed.draft);

    expect(again).toMatchObject({ draft: null, problem: null });
    expect(api.post).toHaveBeenCalledTimes(2);
  });

  it('copies another contest’s logo, and the name choice made since', async () => {
    api.post.mockResolvedValue({ data: { ...contest, logoDisplay: display } });
    await attachLogo(contest, copy);
    expect(api.post).toHaveBeenCalledWith('/contests/new/logo/copy', {
      from: 'old',
    });
    expect(api.patch).not.toHaveBeenCalled();

    api.patch.mockResolvedValue({ data: contest });
    await attachLogo(contest, {
      ...copy,
      display: { ...display, showName: true },
    });
    expect(api.patch).toHaveBeenCalledWith(
      '/contests/new',
      expect.objectContaining({ logoShowName: true }),
    );
  });

  it('gives up on a logo that no longer exists', async () => {
    api.post.mockRejectedValueOnce({ response: { status: 404 } });
    expect(await attachLogo(contest, copy)).toEqual({
      contest,
      draft: null,
      problem: 'gone',
    });
    // An image the browser dropped with the site's data.
    expect(
      await attachLogo(contest, {
        kind: 'image',
        key: 'contestLogo:x',
        display,
      }),
    ).toMatchObject({ draft: null, problem: 'gone' });
  });
});

describe('the logo of a contest that isn’t saved', () => {
  const saved = (id: string) => ({ _id: id, name: id } as Contest);

  beforeEach(() => {
    assets.clear();
    useGeneralStore.setState({ draftLogo: null, activeContest: null });
    useNextYearStore.setState({ chain: null });
  });

  const keep = async () => {
    general().setDraftLogo(await toDraftLogo(picked));

    return general().draftLogo as Extract<DraftLogo, { kind: 'image' }>;
  };

  it('is kept over a reload: the key in the store, the image beside it', async () => {
    const { key } = await keep();
    const stored = JSON.parse(localStorage.getItem('general-storage')!);

    expect(stored.state.draftLogo).toEqual({ kind: 'image', key, display });
    expect(JSON.stringify(stored)).not.toContain(PNG);
    expect(await readDraftImage(key)).toBe(PNG);
  });

  it('goes when another contest is opened or an edition picked', async () => {
    await keep();
    general().setActiveContest(saved('a'));
    expect(general().draftLogo).toBeNull();

    await keep();
    general().setActiveContest({ ...saved('a'), isPublic: true } as Contest);
    expect(general().draftLogo).not.toBeNull();
    general().setActiveContest(null);
    expect(general().draftLogo).toBeNull();

    await keep();
    // The line-up itself can't load here.
    general()
      .setYear('2024')
      .catch(() => undefined);
    expect(general().draftLogo).toBeNull();
  });

  it('drops images nothing uses, not last year’s', async () => {
    const lastYear = await keep();

    useNextYearStore.setState({
      chain: {
        name: 'N',
        year: '2027',
        groupId: '',
        isPublic: true,
        lastLogo: lastYear,
      },
    });
    general().setDraftLogo(null);
    const second = await keep();
    const third = await keep();

    expect([...assets.keys()].sort()).toEqual(
      [lastYear.key, second.key, third.key].sort(),
    );
    general().setDraftLogo(null);
    const last = await keep();

    expect([...assets.keys()].sort()).toEqual([lastYear.key, last.key].sort());
    expect(
      getChainDefaults({ contestName: 'N', contestYear: '2027' })?.lastLogo,
    ).toEqual(lastYear);
    expect(
      getChainDefaults({ contestName: 'N', contestYear: '2028' }),
    ).toBeNull();
  });
});
