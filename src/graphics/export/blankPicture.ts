/**
 * Whether a design's thumbnail came out empty: one flat colour, often with a
 * black band where the snapshot's square ended (docs/graphics-studio.md §9,
 * "Thumbnails"). Measured on all 728 public designs: the 44 blank thumbnails
 * spread by 17 at most, the flattest right one by 38.
 */
const FLAT = 24;

/** The longer side the picture is looked at in; enough for its texts to show. */
const SAMPLE = 160;

/** The largest difference between two pixels in any one channel. */
export function isBlankPicture(
  { data }: Pick<ImageData, 'data'>,
  width: number,
  height: number,
): boolean {
  // The band is as wide as the sides differ, halved.
  const left = width > height ? Math.ceil((width - height) / 2) + 2 : 0;
  const top = height > width ? Math.ceil((height - width) / 2) + 2 : 0;
  const low = [255, 255, 255];
  const high = [0, 0, 0];

  for (let y = top; y < height; y += 1) {
    for (let x = left; x < width; x += 1) {
      const at = (y * width + x) * 4;

      for (let c = 0; c < 3; c += 1) {
        low[c] = Math.min(low[c], data[at + c]);
        high[c] = Math.max(high[c], data[at + c]);
      }
    }
    if (high.some((value, c) => value - low[c] > FLAT)) return false;
  }

  return true;
}

/** The same for an exported picture. One that can't be read counts as blank. */
export async function isBlankDataUrl(dataUrl: string): Promise<boolean> {
  const img = new Image();

  img.src = dataUrl;
  try {
    await img.decode();
  } catch {
    return true;
  }
  const scale = Math.min(
    1,
    SAMPLE / Math.max(img.naturalWidth, img.naturalHeight),
  );
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');

  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });

  if (!context) return false;
  context.drawImage(img, 0, 0, width, height);

  return isBlankPicture(
    context.getImageData(0, 0, width, height),
    width,
    height,
  );
}
