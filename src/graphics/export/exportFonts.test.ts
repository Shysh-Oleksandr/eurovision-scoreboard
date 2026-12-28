import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { loadExportFonts } from './exportFonts';

import { ensureFontFacesInjected } from '@/theme/customFonts';

const snapshot = (id: string) => ({
  _id: id,
  name: id,
  isVariable: true,
  faces: [
    {
      url: `https://cdn.test/${id}.woff2`,
      format: 'woff2' as const,
      weight: 400,
      weightRange: [400, 700] as [number, number],
    },
  ],
});

describe('loadExportFonts', () => {
  let node: HTMLDivElement;

  beforeEach(() => {
    node = document.createElement('div');
    node.innerHTML = `<span style="font-family: 'dp-font-used', sans-serif">Å</span>`;
    document.body.appendChild(node);
  });

  afterEach(() => {
    node.remove();
    document.head.innerHTML = '';
    vi.unstubAllGlobals();
  });

  it('reads the uploaded fonts the picture uses, and only those', async () => {
    ensureFontFacesInjected(snapshot('used'));
    ensureFontFacesInjected(snapshot('other'));
    const fetchMock = vi.fn(
      async () => new Response(new Blob(['font'], { type: 'font/woff2' })),
    );

    vi.stubGlobal('fetch', fetchMock);
    const warnings: string[] = [];
    const fonts = await loadExportFonts(node, warnings);

    expect(fonts).toHaveLength(1);
    expect(fonts[0]).toMatchObject({
      family: 'dp-font-used',
      weight: '400 700',
      style: 'normal',
    });
    expect(fonts[0].src).toMatch(/^data:/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(warnings).toEqual([]);
  });

  it('tries twice, then leaves the font out and says so', async () => {
    node.innerHTML = `<b style="font-family: 'dp-font-dead'">x</b>`;
    ensureFontFacesInjected(snapshot('dead'));
    const fetchMock = vi.fn(async () => {
      throw new Error('offline');
    });

    vi.stubGlobal('fetch', fetchMock);
    const warnings: string[] = [];

    expect(await loadExportFonts(node, warnings)).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(warnings).toHaveLength(1);
  });
});
