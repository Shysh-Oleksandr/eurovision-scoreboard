import { beforeEach, describe, expect, it, vi } from 'vitest';

import { draftFromTheme, type ThemeDraft } from './model';
import { PLAIN } from './payloadCases';
import {
  saveDraft,
  type SaveApi,
  savedPart,
  SaveStepError,
  startSave,
} from './saveSteps';

import type { CustomTheme } from '@/types/customTheme';

const file = (name: string) => new File(['x'], name);
const theme = (patch: Partial<CustomTheme> = {}): CustomTheme => ({
  ...PLAIN,
  _id: 'made',
  ...patch,
});

const calls: string[] = [];
let failing: string | null = null;

const step = (name: string, result: CustomTheme) => {
  calls.push(name);
  if (failing === name) throw new Error('no');

  return Promise.resolve(result);
};
const update = vi.fn(async () => step('update', theme()));
const api: SaveApi = {
  create: async () => step('create', theme()),
  update,
  uploadBackground: async (slot) => step(slot, theme()),
  uploadSound: async (moment) =>
    step(moment, theme({ themeSounds: { [moment]: { url: 'https://a/b' } } })),
};

const draft: ThemeDraft = {
  ...draftFromTheme(null, 'new', '2026'),
  backgrounds: {
    image: { url: '', file: file('a.png') },
    portrait: { url: '', file: null },
    video: { url: '', file: file('b.mp4') },
  },
  sounds: { winner: { url: '', file: file('c.mp3'), delayMs: 300 } },
};

const failAt = async (name: string, from = startSave(null)) => {
  failing = name;
  const error = await saveDraft(draft, from, api).catch((e) => e);

  failing = null;
  expect(error).toBeInstanceOf(SaveStepError);

  return error as SaveStepError;
};

beforeEach(() => {
  calls.length = 0;
  update.mockClear();
});

describe('saving a theme', () => {
  it('creates it, sends the files, then a sound’s delay', async () => {
    const done = await saveDraft(draft, startSave(null), api);

    expect(calls).toEqual(['create', 'image', 'video', 'winner', 'update']);
    expect(update).toHaveBeenCalledWith({
      id: 'made',
      themeSounds: { winner: { url: 'https://a/b', delayMs: 300 } },
    });
    expect(done.theme._id).toBe('made');
  });

  it('goes on with the same theme from the upload that failed', async () => {
    const { step: failed, progress } = await failAt('video');

    expect(failed).toEqual({ kind: 'video' });
    calls.length = 0;
    await saveDraft(draft, progress, api);

    expect(calls).toEqual(['video', 'winner', 'update']);
  });

  it('sends what was changed since, and keeps the image that is up', async () => {
    const { progress } = await failAt('video');

    calls.length = 0;
    await saveDraft({ ...draft, hue: 5 }, progress, api);

    expect(calls).toEqual(['update', 'video', 'winner', 'update']);
    const [[body]] = update.mock.calls as unknown as [[object]];

    expect(body).toMatchObject({ id: 'made', hue: 5 });
    // '' would take the uploaded image off the theme.
    expect(body).not.toHaveProperty('backgroundImageUrl');
  });

  it('sends another file picked for the same place', async () => {
    const { progress } = await failAt('video');
    const other: ThemeDraft = {
      ...draft,
      backgrounds: {
        ...draft.backgrounds,
        image: { url: '', file: file('other.png') },
      },
    };

    calls.length = 0;
    await saveDraft(other, progress, api);

    expect(calls.slice(0, 3)).toEqual(['update', 'image', 'video']);
  });

  it('creates it again when even that failed', async () => {
    const { progress } = await failAt('create');

    calls.length = 0;
    await saveDraft(draft, progress, api);

    expect(calls[0]).toBe('create');
  });

  it('knows what the server has after a save that stopped halfway', async () => {
    const { progress } = await failAt('video');
    const saved = savedPart(draft, progress);

    expect(saved.backgrounds.image).toBe(draft.backgrounds.image);
    expect(saved.backgrounds.video).toEqual({ url: '', file: null });
    expect(saved.sounds).toEqual({});
  });
});
