import { loadAsset } from '../assets/localAssets';
import { isBlankDataUrl } from '../export/blankPicture';
import { exportNode, ExportResult } from '../export/exportNode';
import { dataUrlToBlob } from '../export/imageActions';
import { localAssetIds, rewriteAssetRefs } from '../model/assetRefs';
import { Design, walkElements } from '../model/design';
import type { DesignKind } from '../templates/designKind';

import {
  createDesign,
  updateDesign,
  uploadDesignAsset,
  uploadDesignThumbnail,
} from '@/api/designs';
import { noteCrumb } from '@/native/crashWatch/crumbs';
import type { CloudDesign } from '@/types/design';

export interface PublishOptions {
  design: Design;
  name: string;
  description: string;
  /** Public = listed in Community; otherwise unlisted (link only). */
  isPublic: boolean;
  kind: DesignKind;
  /** Update this cloud record instead of creating one. */
  cloudId: string | null;
  /** Source template id for provenance (first publish only). */
  remixedFrom?: string;
  /** The design node, for the thumbnail (optional). */
  node?: HTMLDivElement | null;
  /**
   * Called as soon as a cloud record exists (before assets upload) so the
   * caller can remember its id even if a later step fails.
   */
  onCreated?: (id: string) => void;
}

/** A referenced upload is no longer in this browser's storage. */
export class MissingAssetError extends Error {
  constructor(public readonly assetId: string) {
    super('missing-asset');
  }
}

const isNotFound = (err: unknown) =>
  (err as { response?: { status?: number } })?.response?.status === 404;

const THUMB_WIDTH = 640;

export { localAssetIds, rewriteAssetRefs };

/** What a thumbnail is exported as; the script that redraws them, too. */
export const exportThumb = (
  node: HTMLElement,
  size: { width: number; height: number },
): Promise<ExportResult> =>
  exportNode(node, {
    ...size,
    scale: Math.min(1, THUMB_WIDTH / size.width),
    format: 'jpeg',
    quality: 0.82,
  });

/** Anything drawn besides the background and the brand mark. */
const hasVisibleElements = (design: Design): boolean => {
  let found = false;

  walkElements(design.elements, (el) => {
    if (!el.hidden && el.type !== 'branding' && el.type !== 'stack') {
      found = true;
    }
  });

  return found;
};

/**
 * JPEG thumbnail of the stage node, or null when it can't be taken: the
 * record then keeps the one it has. Taken before any request, because the
 * editor may be closed while those run. A picture that came out empty is
 * taken once more.
 */
export async function takeThumb(
  node: HTMLDivElement,
  design: Design,
): Promise<Blob | null> {
  try {
    const { width, height } = design.canvas;
    const size = {
      width: node.offsetWidth || width,
      height: node.offsetHeight || height,
    };
    const take = () => exportThumb(node, size);
    const isWrong = async ({ dataUrl, ...out }: ExportResult) =>
      Math.abs(out.width / out.height / (size.width / size.height) - 1) >
        0.02 ||
      (hasVisibleElements(design) && (await isBlankDataUrl(dataUrl)));
    let result = await take();

    if (await isWrong(result)) {
      noteCrumb('export:thumb again');
      result = await take();
      if (await isWrong(result)) {
        noteCrumb('export:thumb kept the old one');

        return null;
      }
    }

    return await dataUrlToBlob(result.dataUrl);
  } catch (err) {
    console.error('Thumbnail failed', err);

    return null;
  }
}

/** Failures only log (the record stands, with its old thumbnail). */
async function uploadThumb(
  record: CloudDesign,
  thumb: Blob | null,
): Promise<CloudDesign> {
  if (!thumb) return record;
  try {
    return await uploadDesignThumbnail(record._id, thumb);
  } catch (err) {
    console.error('Thumbnail upload failed', err);

    return record;
  }
}

/** Upload the given local assets to the record; returns id → public URL. */
async function uploadAssets(
  recordId: string,
  dataUrls: Map<string, string>,
): Promise<Map<string, string>> {
  const urls = new Map<string, string>();

  for (const [id, dataUrl] of dataUrls) {
    // eslint-disable-next-line no-await-in-loop
    const blob = await dataUrlToBlob(dataUrl);
    const ext = blob.type === 'image/jpeg' ? 'jpg' : 'png';
    // eslint-disable-next-line no-await-in-loop
    const uploaded = await uploadDesignAsset(recordId, blob, `${id}.${ext}`);

    urls.set(id, uploaded.url);
  }

  return urls;
}

/** Every `asset:` image the design references, as data URLs; throws on a missing one. */
async function resolveAssets(design: Design): Promise<Map<string, string>> {
  const dataUrls = new Map<string, string>();

  for (const id of localAssetIds(design)) {
    // eslint-disable-next-line no-await-in-loop
    const dataUrl = await loadAsset(id);

    if (!dataUrl) throw new MissingAssetError(id);
    dataUrls.set(id, dataUrl);
  }

  return dataUrls;
}

/**
 * Push the current document to its published record without touching the
 * publish settings (description, visibility, fields): new `asset:` images
 * are uploaded first, then `design` (and the name) is replaced and the
 * thumbnail refreshed. Resolves `null` when the record no longer exists
 * (unpublished elsewhere) so the caller can forget the `cloudId`.
 */
export async function syncPublishedDesign(options: {
  design: Design;
  cloudId: string;
  node?: HTMLDivElement | null;
}): Promise<CloudDesign | null> {
  const { design, cloudId, node } = options;
  const dataUrls = await resolveAssets(design);
  const thumb = node ? await takeThumb(node, design) : null;

  try {
    const urls = await uploadAssets(cloudId, dataUrls);
    let record = await updateDesign(cloudId, {
      name: design.name,
      design: rewriteAssetRefs(design, urls),
    });

    record = await uploadThumb(record, thumb);

    return record;
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

/**
 * Publish a design: create (or update) the cloud record, upload the locally
 * stored images it references and rewrite them to their R2 URLs, then
 * upload a JPEG thumbnail of the stage. The local draft keeps its
 * `asset:` references; only the cloud copy is rewritten.
 *
 * Failure modes: an upload that was already removed from this browser
 * throws `MissingAssetError` before anything is sent; a `cloudId` whose
 * record was deleted (unpublished elsewhere) falls back to creating a new
 * record; while assets are still uploading the record stays unlisted, so a
 * failure mid-way never leaves a public design with `asset:` references.
 */
export async function publishDesign(
  options: PublishOptions,
): Promise<CloudDesign> {
  const {
    design,
    name,
    description,
    isPublic,
    kind,
    cloudId,
    remixedFrom,
    node,
    onCreated,
  } = options;
  const named = { ...design, name };

  // Resolve every upload first so a missing one fails before any request.
  const dataUrls = await resolveAssets(design);
  const thumb = node ? await takeThumb(node, design) : null;
  const needsRewrite = dataUrls.size > 0;

  const base = {
    name,
    description,
    isPublic: needsRewrite ? false : isPublic,
    kind,
    design: named,
  };
  let record: CloudDesign | null = null;

  if (cloudId) {
    try {
      record = await updateDesign(cloudId, base);
    } catch (err) {
      // Unpublished from the gallery in the meantime: publish afresh.
      if (!isNotFound(err)) throw err;
    }
  }
  if (!record) {
    record = await createDesign({ ...base, remixedFrom });
    onCreated?.(record._id);
  }

  if (needsRewrite) {
    const urls = await uploadAssets(record._id, dataUrls);

    record = await updateDesign(record._id, {
      isPublic,
      design: rewriteAssetRefs(named, urls),
    });
  }

  return uploadThumb(record, thumb);
}
