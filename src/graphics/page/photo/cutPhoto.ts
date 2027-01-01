import { MAX_IMAGE_BYTES } from '../../model/presets';

import {
  cropOf,
  fitFraming,
  Framing,
  outputSize,
  PhotoPlace,
  Size,
} from './framing';

import { sizedSvg } from '@/contestLogo/prepareLogo';

/** A picture as it was chosen, upright, for as long as a page is open. */
export interface PhotoPicture extends Size {
  blob: Blob;
  name: string;
  /** An object URL, until `closePhoto`. */
  url: string;
  image: HTMLImageElement;
}

const JPEG_QUALITY = 0.9;
/** How much smaller the next try is when a cut is over the limit. */
const SMALLER = 0.8;
const MAX_TRIES = 8;
/** `grayscale(1)` of CSS, which the window previews with. */
const LUMA = [0.2126, 0.7152, 0.0722] as const;

/** Reads a picture; throws when the browser can't show it. */
export async function openPhoto(
  source: Blob,
  name: string,
): Promise<PhotoPicture> {
  // The bytes, not the file: a phone may take the file back later.
  let blob = new Blob([await source.arrayBuffer()], { type: source.type });

  if (source.type === 'image/svg+xml') {
    const svg = sizedSvg(await source.text());

    if (!svg) throw new Error('svg-without-size');
    blob = new Blob([svg], { type: source.type });
  }
  const url = URL.createObjectURL(blob);

  try {
    const image = new Image();

    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('unreadable-picture'));
      image.src = url;
    });
    const { naturalWidth: w, naturalHeight: h } = image;

    if (!w || !h) throw new Error('empty-picture');

    return { blob, name, url, image, w, h };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

export const closePhoto = (picture: PhotoPicture) =>
  URL.revokeObjectURL(picture.url);

const toBlob = (canvas: HTMLCanvasElement, type: string): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('no-picture'))),
      type,
      JPEG_QUALITY,
    );
  });

/** Safari's canvases have no `filter`, and its exports drop CSS ones. */
const toBlackAndWhite = ({ data }: ImageData) => {
  for (let i = 0; i < data.length; i += 4) {
    const luma =
      data[i] * LUMA[0] + data[i + 1] * LUMA[1] + data[i + 2] * LUMA[2];

    data[i] = luma;
    data[i + 1] = luma;
    data[i + 2] = luma;
  }
};

const isSeeThrough = ({ data }: ImageData) => {
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;

  return false;
};

/**
 * What the window shows in the place, as a picture of its own: a JPEG, or a
 * PNG when it's see-through. Throws when the canvas can't be read.
 */
export async function cutPhoto(
  picture: PhotoPicture,
  place: PhotoPlace,
  framing: Framing,
  isBlackAndWhite: boolean,
): Promise<Blob> {
  const fitted = fitFraming(framing, picture, place);
  const crop = cropOf(fitted, picture, place);
  const size = outputSize(fitted, picture, place);
  const canvas = document.createElement('canvas');

  try {
    for (let scale = 1, tries = 0; tries < MAX_TRIES; tries += 1) {
      canvas.width = Math.max(1, Math.round(size.w * scale));
      canvas.height = Math.max(1, Math.round(size.h * scale));
      const context = canvas.getContext('2d', { willReadFrequently: true });

      if (!context) throw new Error('no-canvas');
      context.imageSmoothingQuality = 'high';
      context.drawImage(
        picture.image,
        crop.x,
        crop.y,
        crop.w,
        crop.h,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      const mayBeSeeThrough = picture.blob.type !== 'image/jpeg';
      const pixels =
        isBlackAndWhite || mayBeSeeThrough
          ? context.getImageData(0, 0, canvas.width, canvas.height)
          : null;

      if (pixels && isBlackAndWhite) {
        toBlackAndWhite(pixels);
        context.putImageData(pixels, 0, 0);
      }
      const blob = await toBlob(
        canvas,
        pixels && mayBeSeeThrough && isSeeThrough(pixels)
          ? 'image/png'
          : 'image/jpeg',
      );

      if (blob.size <= MAX_IMAGE_BYTES) return blob;
      scale *= SMALLER;
    }
    throw new Error('cut-too-large');
  } finally {
    // iPhones count a canvas's memory until it's gone.
    canvas.width = 0;
    canvas.height = 0;
  }
}
