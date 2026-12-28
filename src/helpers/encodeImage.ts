/** A PNG up to this size stays a PNG: flat colours keep their clean edges. */
export const PNG_ENOUGH_BYTES = 200 * 1024;

const toBlob = (
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * PNG for a small result, WebP otherwise. Safari can't encode WebP (it gives
 * back a PNG), so a photo becomes a JPEG there; JPEGs have no transparency
 * to lose.
 */
export async function encodeImage(
  canvas: HTMLCanvasElement,
  sourceType: string,
): Promise<Blob | null> {
  const isJpeg = sourceType === 'image/jpeg';
  const png = isJpeg ? null : await toBlob(canvas, 'image/png');

  if (png && png.size <= PNG_ENOUGH_BYTES) return png;

  const webp = await toBlob(canvas, 'image/webp', 0.9);

  if (webp?.type === 'image/webp') return webp;

  return isJpeg ? toBlob(canvas, 'image/jpeg', 0.9) : png;
}
