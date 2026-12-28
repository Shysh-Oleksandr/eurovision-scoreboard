import { drawnBounds, fitSide } from './logoPixels';
import type { LogoDisplay } from './model';

import { encodeImage } from '@/helpers/encodeImage';
import { blobToDataUrl } from '@/helpers/imageDataUrl';
import { measureLogo, needsLogoBacking } from '@/history/logoBacking';

/** What can be picked; it's scaled down before it's uploaded. */
export const LOGO_MAX_MB = 10;
export const LOGO_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
];

/** Sharp in the header at 3×, and large enough for Graphics. */
const MAX_SIDE = 1024;
/** Read at this size first: iOS refuses canvases over about 16 megapixels. */
const READ_SIDE = 2048;
/** The size History's backing rule was tuned at. */
const MEASURE_SIDE = 96;
/** Under the server's 2 MB. */
const MAX_UPLOAD_BYTES = 1.9 * 1024 * 1024;

/** The server's bounds. */
const MIN_ASPECT = 0.05;
const MAX_ASPECT = 20;

export type LogoProblem = 'type' | 'size' | 'unreadable';

export class LogoError extends Error {
  constructor(public readonly problem: LogoProblem) {
    super(`logo-${problem}`);
  }
}

export interface PreparedLogo {
  dataUrl: string;
  display: LogoDisplay;
}

const numberOf = (value: string | null): number | null => {
  // Percentages are relative to a page there isn't.
  if (!value || value.trim().endsWith('%')) return null;
  const number = parseFloat(value);

  return number > 0 ? number : null;
};

/**
 * An SVG with its size written out, as large as we read images: without one
 * browsers disagree (Firefox draws nothing), and a small one would be drawn
 * small. Null when it isn't an SVG or has no size to go by.
 */
export const sizedSvg = (text: string): string | null => {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const svg = doc.documentElement;

  if (svg.nodeName.toLowerCase() !== 'svg') return null;
  const box = (svg.getAttribute('viewBox') ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const hasBox = box.length === 4 && box[2] > 0 && box[3] > 0;
  const width = numberOf(svg.getAttribute('width')) ?? (hasBox ? box[2] : null);
  const height =
    numberOf(svg.getAttribute('height')) ?? (hasBox ? box[3] : null);

  if (!width || !height) return null;
  // Its drawing scales with the size only through a viewBox.
  if (!hasBox) svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const scale = MAX_SIDE / Math.max(width, height);

  svg.setAttribute('width', String(Math.max(1, width * scale)));
  svg.setAttribute('height', String(Math.max(1, height * scale)));

  return new XMLSerializer().serializeToString(doc);
};

const loadImage = async (blob: Blob): Promise<HTMLImageElement> => {
  const url = URL.createObjectURL(blob);

  try {
    return await new Promise((resolve, reject) => {
      const image = new Image();

      image.onload = () => resolve(image);
      image.onerror = () => reject(new LogoError('unreadable'));
      image.src = url;
    });
  } finally {
    // Loaded: the element keeps its pixels.
    URL.revokeObjectURL(url);
  }
};

const canvasOf = (width: number, height: number) => {
  const canvas = document.createElement('canvas');

  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });

  if (!context) throw new LogoError('unreadable');
  context.imageSmoothingQuality = 'high';

  return { canvas, context };
};

/**
 * Gets a picked image ready for the scoreboard: its empty margins cut off,
 * at most 1024 px, SVGs drawn to an image, and its proportions and backing
 * measured. Throws a `LogoError`.
 */
export async function prepareLogo(file: Blob): Promise<PreparedLogo> {
  if (!LOGO_TYPES.includes(file.type)) throw new LogoError('type');
  if (file.size > LOGO_MAX_MB * 1024 * 1024) throw new LogoError('size');

  try {
    let source = file;

    if (file.type === 'image/svg+xml') {
      const svg = sizedSvg(await file.text());

      if (!svg) throw new LogoError('unreadable');
      source = new Blob([svg], { type: file.type });
    }
    const image = await loadImage(source);
    const read = fitSide(image.naturalWidth, image.naturalHeight, READ_SIDE);

    if (!image.naturalWidth || !image.naturalHeight)
      throw new LogoError('unreadable');
    const whole = canvasOf(read.width, read.height);

    whole.context.drawImage(image, 0, 0, read.width, read.height);
    const bounds = drawnBounds(
      whole.context.getImageData(0, 0, read.width, read.height).data,
      read.width,
      read.height,
    );

    if (!bounds) throw new LogoError('unreadable');
    const crop = (side: number) => {
      const { width, height } = fitSide(bounds.width, bounds.height, side);
      const result = canvasOf(width, height);

      result.context.drawImage(
        whole.canvas,
        bounds.x,
        bounds.y,
        bounds.width,
        bounds.height,
        0,
        0,
        width,
        height,
      );

      return result;
    };
    const small = crop(MEASURE_SIDE);
    const pixels = small.context.getImageData(
      0,
      0,
      small.canvas.width,
      small.canvas.height,
    ).data;
    const backing = needsLogoBacking(
      measureLogo(pixels as unknown as Uint8Array),
    );

    // Safari has no WebP encoder, so a detailed PNG can stay too big.
    let side = MAX_SIDE;
    let blob = await encodeImage(crop(side).canvas, file.type);

    while (blob && blob.size > MAX_UPLOAD_BYTES && side > 256) {
      side = Math.round(side * 0.7);
      // eslint-disable-next-line no-await-in-loop
      blob = await encodeImage(crop(side).canvas, file.type);
    }
    if (!blob) throw new LogoError('unreadable');
    const aspect = bounds.width / bounds.height;

    return {
      dataUrl: await blobToDataUrl(blob),
      display: {
        aspect:
          Math.round(
            Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, aspect)) * 1000,
          ) / 1000,
        backing,
      },
    };
  } catch (error) {
    throw error instanceof LogoError ? error : new LogoError('unreadable');
  }
}
