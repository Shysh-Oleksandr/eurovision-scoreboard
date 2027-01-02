const QUALITY = 0.86;

/**
 * A small JPEG of a large picture, as a data URL: a list that showed the
 * pictures themselves would hold 25 MB of pixels for each.
 */
export async function smallCopy(
  picture: Blob | HTMLImageElement,
  width: number,
): Promise<string> {
  const bitmap = await createImageBitmap(picture);
  const canvas = document.createElement('canvas');

  try {
    const scale = Math.min(1, width / bitmap.width);

    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');

    if (!context) throw new Error('no-canvas');
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL('image/jpeg', QUALITY);
  } finally {
    bitmap.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}
