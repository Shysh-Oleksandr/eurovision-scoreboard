import { encodeImage, PNG_ENOUGH_BYTES } from './encodeImage';

/**
 * The longest side an uploaded flag keeps. Rows show flags 26–50 px wide and
 * the winner screens and Graphics larger ones, so this stays sharp at 2–3×.
 */
export const MAX_FLAG_SIDE = 800;

/**
 * A flag image scaled down to `MAX_FLAG_SIDE` before it's uploaded. The size
 * limit is in bytes, and a flat flag of 3940 × 2304 px fits in it, yet takes
 * 36 MB once decoded: a board full of them decodes them again on every
 * repaint and freezes for hundreds of milliseconds (docs/entry-overrides.md
 * §5). SVGs, small images and anything the browser can't redraw go up as
 * they are.
 */
export async function shrinkFlagImage(file: File): Promise<File> {
  if (file.type === 'image/svg+xml') return file;

  let bitmap: ImageBitmap | null = null;

  try {
    bitmap = await createImageBitmap(file);

    const scale = MAX_FLAG_SIDE / Math.max(bitmap.width, bitmap.height);

    if (scale >= 1) return file;

    const canvas = document.createElement('canvas');

    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));

    const context = canvas.getContext('2d');

    if (!context) return file;

    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await encodeImage(canvas, file.type);

    // The upload limit was checked on the original: never go over it.
    if (!blob || blob.size > Math.max(file.size, PNG_ENOUGH_BYTES)) return file;

    const extension = blob.type.replace('image/', '').replace('jpeg', 'jpg');

    return new File(
      [blob],
      `${file.name.replace(/\.[^.]+$/, '')}.${extension}`,
      { type: blob.type },
    );
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}
