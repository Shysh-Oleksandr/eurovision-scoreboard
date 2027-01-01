import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook, waitFor } from '@testing-library/react';

import { Design, parseDesign } from '../../model/design';

import { PhotoPicture } from './cutPhoto';
import { PhotoPlace } from './framing';
import { usePagePhotos } from './usePagePhotos';

const cutPhoto = vi.hoisted(() => vi.fn(async () => new Blob(['cut'])));
const closePhoto = vi.hoisted(() => vi.fn());
const dropImage = vi.hoisted(() => vi.fn());
const count = vi.hoisted(() => ({ stored: 0 }));

vi.mock('./cutPhoto', () => ({ cutPhoto, closePhoto, openPhoto: vi.fn() }));
vi.mock('../../assets/localAssets', () => ({
  dropImage,
  storeImage: async () => {
    count.stored += 1;

    return `asset:cut-${count.stored}`;
  },
}));

const PATH = 'el.photo.src';
const PORTRAIT: PhotoPlace = { w: 600, h: 900, mask: 'none', radius: 0 };
const WIDE: PhotoPlace = { w: 1200, h: 600, mask: 'none', radius: 0 };
const picture = {
  w: 3000,
  h: 4000,
  name: 'a.jpg',
  url: 'blob:a',
} as PhotoPicture;
const framing = { x: 0.4, y: 0.2, zoom: 2 };

const design: Design = parseDesign({
  schemaVersion: 1,
  version: 1,
  id: 'd',
  name: 'd',
  canvas: { width: 1080, height: 1350, background: [] },
  elements: [],
  data: { source: 'live' },
});

/** The page: its values, and a place that depends on the chosen shape. */
const openPage = () => {
  const page = { values: new Map<string, unknown>(), place: PORTRAIT };
  const onField = vi.fn((path: string, value: unknown) => {
    page.values = new Map(page.values).set(path, value);
  });
  const hook = renderHook(() =>
    usePagePhotos({
      design,
      values: page.values,
      onField,
      nodeRef: { current: null },
      photoPlace: () => page.place,
    }),
  );

  return { ...hook, page, onField };
};

type Page = ReturnType<typeof openPage>;

const addPhoto = async ({ result, onField, rerender }: Page) => {
  await act(async () => {
    onField(
      PATH,
      await result.current.cut(PATH, {
        picture,
        framing,
        place: result.current.placeOf('photo'),
        isBlackAndWhite: true,
      }),
    );
  });
  rerender();
};
const turnTo = async ({ page, rerender, onField }: Page, to: PhotoPlace) => {
  const calls = onField.mock.calls.length;

  page.place = to;
  rerender();
  await waitFor(() => expect(onField.mock.calls.length).toBe(calls + 1));
  rerender();
};

beforeEach(() => {
  vi.clearAllMocks();
  count.stored = 0;
});

describe('the photos of an open page', () => {
  it('cuts the original again when its place gets another shape', async () => {
    const page = openPage();

    await addPhoto(page);
    await turnTo(page, WIDE);
    await turnTo(page, PORTRAIT);

    // From the fan's framing each time, never from the last cut.
    expect(cutPhoto.mock.calls).toEqual([
      [picture, PORTRAIT, framing, true],
      [picture, WIDE, framing, true],
      [picture, PORTRAIT, framing, true],
    ]);
    expect(page.page.values.get(PATH)).toBe('asset:cut-3');
    expect(dropImage.mock.calls).toEqual([['asset:cut-1'], ['asset:cut-2']]);
  });

  it('leaves a photo alone that was taken away meanwhile', async () => {
    const page = openPage();

    await addPhoto(page);
    page.page.place = WIDE;
    page.rerender();
    page.onField(PATH, 'data:,');
    page.rerender();
    await waitFor(() => expect(dropImage).toHaveBeenCalledWith('asset:cut-2'));

    expect(page.page.values.get(PATH)).toBe('data:,');
  });

  it('finds the original only of what the field shows', async () => {
    const page = openPage();

    await addPhoto(page);

    expect(page.result.current.find(PATH, 'asset:cut-1')?.picture).toBe(
      picture,
    );
    expect(page.result.current.find(PATH, 'asset:other')).toBeUndefined();
  });

  it('drops everything on Start again, and keeps the cut on closing', async () => {
    const page = openPage();

    await addPhoto(page);
    page.unmount();
    expect(dropImage).not.toHaveBeenCalled();

    const other = openPage();

    await addPhoto(other);
    other.result.current.clear();
    expect(dropImage).toHaveBeenCalledWith('asset:cut-2');
    expect(other.result.current.find(PATH, 'asset:cut-2')).toBeUndefined();
  });
});
