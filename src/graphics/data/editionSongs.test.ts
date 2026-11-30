import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchEditionSongs } from './editionSongs';

describe('fetchEditionSongs', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads the songs out of either lineup file shape', async () => {
    const files: Record<string, unknown> = {
      countries: [
        { name: 'Sweden', code: 'SE', artist: 'Loreen', song: 'Tattoo' },
      ],
      junior: {
        countries: [
          { name: 'France', code: 'FR', artist: 'Zoé', song: 'Coeur' },
        ],
      },
    };

    vi.stubGlobal(
      'fetch',
      async (url: string) =>
        new Response(
          JSON.stringify(
            url.includes('junior') ? files.junior : files.countries,
          ),
          { status: 200 },
        ),
    );

    expect(await fetchEditionSongs('2023', 'esc')).toEqual({
      SE: { artist: 'Loreen', song: 'Tattoo' },
    });
    expect(await fetchEditionSongs('2023', 'jesc')).toEqual({
      FR: { artist: 'Zoé', song: 'Coeur' },
    });
  });

  it('gives none when the edition has no file', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 404 }));

    expect(await fetchEditionSongs('2015', 'jesc')).toEqual({});
  });
});
