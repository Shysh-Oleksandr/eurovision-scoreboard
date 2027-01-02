import { loadAsset } from '../../assets/localAssets';
import { FELL_BACK } from '../../elements/FlagElement';
import {
  exportNode,
  forgetDrawnPictures,
  isImageReadable,
} from '../../export/exportNode';
import { dataUrlToBlob } from '../../export/imageActions';
import {
  isEmptyPhoto,
  localAssetIds,
  THEME_BG_SRC,
} from '../../model/assetRefs';
import type { Design } from '../../model/design';
import { findElement } from '../../model/elements';

import { FailReason, MadePicture, PictureError } from './runner';
import { smallCopy } from './smallCopy';

import { crc32 } from '@/helpers/crc32';

/**
 * One picture from the node that's on the page (docs/graphics-studio.md §16).
 * The same node for all of them: WebKit keeps the pixels of every photo a
 * discarded `<img>` has shown, 25 MB each.
 */

export interface PictureJob {
  design: Design;
  /** Where the entry's own photo goes, to say it was the photo. */
  photoId: string | null;
  scale: number;
  /** Puts the entry into the node, before it returns. */
  show: () => void;
  getNode: () => HTMLElement | null;
  /** A content-sized design's size, once it's measured. */
  measured: () => { width: number; height: number } | null;
}

/** As long as a picture may take to settle, in frames the page was seen. */
const MAX_FRAMES = 900;
/** Nothing changed for this many frames: it's drawn. */
const CALM_FRAMES = 2;
/** Wide enough for a tile, and in the large one's place for a moment. */
const TILE_WIDTH = 640;

const nextFrame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });

const isSettled = (node: HTMLElement) =>
  !node.querySelector('[data-fit-pending]') &&
  Array.from(node.querySelectorAll('img')).every((img) => img.complete) &&
  document.fonts.status === 'loaded';

/**
 * Until the node shows the entry as it will stay: its pictures loaded, its
 * texts fitted in their own font. Counted in frames and not in seconds, which
 * also pass while the page is out of sight.
 */
async function untilSettled(
  getNode: PictureJob['getNode'],
): Promise<HTMLElement> {
  let node: HTMLElement | null = null;
  let calm = 0;
  const observer = new MutationObserver(() => {
    calm = 0;
  });

  try {
    for (let i = 0; i < MAX_FRAMES; i += 1) {
      const now = getNode();

      if (now !== node) {
        observer.disconnect();
        node = now;
        calm = 0;
        if (node) {
          observer.observe(node, {
            attributes: true,
            characterData: true,
            childList: true,
            subtree: true,
          });
        }
      }
      // eslint-disable-next-line no-await-in-loop
      await nextFrame();
      calm = node?.isConnected && isSettled(node) ? calm + 1 : 0;
      if (node && calm > CALM_FRAMES) return node;
    }
  } finally {
    observer.disconnect();
  }
  throw new PictureError('other');
}

/** What an export left out, by its own words (`exportNode`). */
const isLoss = (warning: string) =>
  /^(img (not inlined|error|timeout)|background not inlined)/.test(warning) ||
  /^snapdom \(retry\): image-fallback/.test(warning);

const isThemePicture = (design: Design, img: HTMLImageElement) => {
  const id = img.closest<HTMLElement>('[data-element-id]')?.dataset.elementId;
  const el = id ? findElement(design.elements, id)?.el : undefined;

  if (el) return el.type === 'image' && el.src === THEME_BG_SRC;

  return design.canvas.background.some((fill) => fill.kind === 'theme-bg');
};

/** What couldn't be read; null when it's only the theme's picture. */
async function lostIn(
  node: HTMLElement,
  { design, photoId }: Pick<PictureJob, 'design' | 'photoId'>,
): Promise<FailReason | null> {
  const lost: HTMLImageElement[] = [];

  await Promise.all(
    Array.from(node.querySelectorAll('img')).map(async (img) => {
      const isThere = img.complete && img.naturalWidth > 0;

      if (!isThere || !(await isImageReadable(img.currentSrc || img.src))) {
        lost.push(img);
      }
    }),
  );
  const theirs = lost.filter((img) => !isThemePicture(design, img));

  if (!lost.length) return 'other';
  if (!theirs.length) return null;
  const ids = theirs.map(
    (img) =>
      img.closest<HTMLElement>('[data-element-id]')?.dataset.elementId ?? '',
  );

  if (photoId && ids.includes(photoId)) return 'photo';

  return ids.some((id) => findElement(design.elements, id)?.el.type === 'flag')
    ? 'flag'
    : 'picture';
}

/** Uploaded photos are read before the node needs them. */
async function loadPhotos({
  design,
  photoId,
}: Pick<PictureJob, 'design' | 'photoId'>): Promise<void> {
  const photo = photoId ? findElement(design.elements, photoId)?.el : undefined;

  await Promise.all(
    localAssetIds(design).map(async (id) => {
      if (await loadAsset(id)) return;
      throw new PictureError(
        photo?.type === 'image' &&
        !isEmptyPhoto(photo.src) &&
        photo.src.endsWith(id)
          ? 'photo'
          : 'picture',
      );
    }),
  );
}

/** Draws and exports the entry; throws `PictureError` when it isn't whole. */
export async function makePicture(
  job: PictureJob,
): Promise<Omit<MadePicture, 'key'>> {
  const { design, scale, show, getNode, measured } = job;

  await loadPhotos(job);
  show();
  let node = await untilSettled(getNode);
  const { canvas } = design;
  const takeIt = () => {
    const size = (canvas.autoSize ? measured() : null) ?? canvas;

    if (node.querySelector(FELL_BACK)) throw new PictureError('flag');

    return exportNode(node, {
      width: size.width,
      height: size.height,
      scale,
      format: 'png',
    });
  };
  const out = await takeIt().catch(async (err) => {
    // A phone was turned: the page is laid out anew, with another node.
    if (node.isConnected) throw err;
    node = await untilSettled(getNode);

    return takeIt();
  });

  if (out.warnings.some(isLoss)) {
    const reason = await lostIn(node, job);

    if (reason) throw new PictureError(reason);
  }
  await forgetDrawnPictures();
  const blob = await dataUrlToBlob(out.dataUrl);

  return {
    blob,
    thumb: await smallCopy(blob, TILE_WIDTH),
    width: out.width,
    height: out.height,
    crc: crc32(new Uint8Array(await blob.arrayBuffer())),
  };
}
