/**
 * Deterministic DOM → image export.
 *
 * Sequence: inline every <img> and CSS background-image under `node` as data
 * URLs and wait for them to be decoded; read the uploaded fonts it uses
 * (`exportFonts.ts`); await `document.fonts.ready` and two
 * animation frames; snapshot once. snapdom is the default engine; it reports
 * degradations (`image-fallback` = an image could not be inlined and a grey
 * placeholder was drawn), which triggers at most one re-capture with its
 * resource cache invalidated. If snapdom throws, html-to-image runs as the
 * fallback engine. This replaces the old five-attempt loop that compared
 * output sizes because it had no signal for "an image is missing".
 *
 * Proven in the Phase 0 PoC on Chrome, Safari, Firefox and iOS; numbers in
 * docs/plans/graphics-poc-results.md.
 */

import { ExportFontFace, loadExportFonts } from './exportFonts';
import { cappedExportScale, readExportCapLevel } from './exportSize';

import { loadImageDataUrl } from '@/helpers/imageDataUrl';
import { noteCrumb } from '@/native/crashWatch/crumbs';

export type ExportEngine = 'snapdom' | 'html-to-image';

export interface ExportOptions {
  /** Design size of `node` (its CSS size before any preview scaling). */
  width: number;
  height: number;
  /** Output multiplier (2 = "high quality"). */
  scale?: number;
  format?: 'png' | 'jpeg';
  /** JPEG quality 0..1. */
  quality?: number;
  engine?: ExportEngine;
  /** Disable the html-to-image fallback (tests, diagnostics). */
  noFallback?: boolean;
}

export interface ExportResult {
  dataUrl: string;
  width: number;
  height: number;
  /** The scale used: the one asked for, or less on a phone (./exportSize.ts). */
  scale: number;
  engine: ExportEngine;
  /** Verified retries (snapdom `image-fallback` → one re-capture). */
  retries: number;
  /** Whether the fallback engine produced the result. */
  usedFallback: boolean;
  warnings: string[];
  durationMs: number;
}

const DEFAULT_ENGINE: ExportEngine = 'snapdom';

/* ------------------------------------------------------------------ */
/* Resource inlining                                                   */
/* ------------------------------------------------------------------ */

const dataUrlCache = new Map<string, Promise<string>>();

async function toDataUrl(url: string): Promise<string> {
  if (url.startsWith('data:')) return url;
  let pending = dataUrlCache.get(url);

  if (!pending) {
    pending = loadImageDataUrl(url);
    // Blob URLs are revoked by their owners; never cache them.
    if (!url.startsWith('blob:')) dataUrlCache.set(url, pending);
    pending.catch(() => dataUrlCache.delete(url));
  }

  return pending;
}

/**
 * Whether an export could draw this picture: offline, or from an address that
 * refuses, it would come out grey.
 */
export const isImageReadable = (url: string): Promise<boolean> =>
  toDataUrl(url).then(
    () => true,
    () => false,
  );

const URL_RE = /url\((['"]?)(.*?)\1\)/g;

const waitForImage = (img: HTMLImageElement, timeoutMs: number) =>
  new Promise<'ok' | 'error' | 'timeout'>((resolve) => {
    if (img.complete && img.naturalWidth) {
      resolve('ok');

      return;
    }
    const timer = setTimeout(() => resolve('timeout'), timeoutMs);
    const done = (result: 'ok' | 'error') => () => {
      clearTimeout(timer);
      resolve(result);
    };

    img.addEventListener('load', done('ok'), { once: true });
    img.addEventListener('error', done('error'), { once: true });
  });

/** Wider than any picture is drawn in an export at 2×. */
const DRAWN_MAX = 3000;

/**
 * A picture the page shows but can't read again: the website keeps no flags in
 * its cache, so offline they're only on the page. Null for one that isn't
 * loaded, or from an address that forbids it.
 */
function pixelsOf(img: HTMLImageElement): string | null {
  const { naturalWidth: w, naturalHeight: h } = img;

  if (!img.complete || !w || !h) return null;
  // A vector picture's own size can be small: as large as it's shown, twice.
  const scale = Math.min(
    Math.max(1, (img.offsetWidth * 2) / w, (img.offsetHeight * 2) / h),
    DRAWN_MAX / Math.max(w, h),
  );
  const canvas = document.createElement('canvas');

  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  try {
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

/**
 * Inline images under `node` and wait until they are decoded. Mutates the
 * live DOM; React only re-sets `src`/`style` on prop changes, so the
 * temporary edits survive until `restore()`.
 */
export async function inlineResources(
  node: HTMLElement,
  warnings: string[],
): Promise<() => void> {
  const restores: Array<() => void> = [];
  const imgs = Array.from(node.querySelectorAll('img'));

  await Promise.all(
    imgs.map(async (img) => {
      const src = img.currentSrc || img.src;

      if (!src) return;
      const prevSrc = img.getAttribute('src');
      const prevSrcset = img.getAttribute('srcset');
      const prevSizes = img.getAttribute('sizes');
      const prevLoading = img.getAttribute('loading');

      try {
        const dataUrl = await toDataUrl(src).catch((e) => {
          const drawn = pixelsOf(img);

          if (!drawn) throw e;

          return drawn;
        });

        img.removeAttribute('srcset');
        img.removeAttribute('sizes');
        img.setAttribute('loading', 'eager');
        img.src = dataUrl;
        await img.decode().catch(() => undefined);
        const state = await waitForImage(img, 3000);

        if (state !== 'ok') warnings.push(`img ${state}: ${src.slice(0, 80)}`);
        restores.push(() => {
          if (prevSrc !== null) img.setAttribute('src', prevSrc);
          if (prevSrcset !== null) img.setAttribute('srcset', prevSrcset);
          if (prevSizes !== null) img.setAttribute('sizes', prevSizes);
          if (prevLoading !== null) img.setAttribute('loading', prevLoading);
          else img.removeAttribute('loading');
        });
      } catch (e) {
        warnings.push(`img not inlined: ${String(e)}`);
      }
    }),
  );

  // CSS backgrounds are inlined too, but Safari drops url() backgrounds from
  // the first render of a snapshot (no warning; only a second, different
  // snapshot paints them). Image fills therefore render as <img> (see
  // render/fills.tsx); this pass covers what is left.
  const all = [node, ...Array.from(node.querySelectorAll<HTMLElement>('*'))];

  await Promise.all(
    all.map(async (el) => {
      const bg = getComputedStyle(el).backgroundImage;

      if (!bg || bg === 'none' || !bg.includes('url(')) return;
      const urls = Array.from(bg.matchAll(URL_RE)).map((m) => m[2]);

      if (!urls.length || urls.every((u) => u.startsWith('data:'))) return;
      const prevInline = el.style.backgroundImage;

      try {
        let next = bg;

        for (const u of urls) {
          // eslint-disable-next-line no-await-in-loop
          const d = await toDataUrl(u);

          next = next.replace(u, d);
        }
        el.style.backgroundImage = next;
        restores.push(() => {
          el.style.backgroundImage = prevInline;
        });
      } catch (e) {
        warnings.push(`background not inlined: ${String(e)}`);
      }
    }),
  );

  return () => restores.reverse().forEach((fn) => fn());
}

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Longest wait for texts and boards that are still being fitted. */
const FIT_TIMEOUT_MS = 3000;

/** Elements that settle their own size say so (`data-fit-pending`). */
async function waitForFit(node: HTMLElement): Promise<void> {
  const until = performance.now() + FIT_TIMEOUT_MS;

  while (
    node.querySelector('[data-fit-pending]') &&
    performance.now() < until
  ) {
    // eslint-disable-next-line no-await-in-loop
    await nextFrame();
  }
}

/* ------------------------------------------------------------------ */
/* Engines                                                             */
/* ------------------------------------------------------------------ */

/**
 * Holds the node at its design size, without the preview's scale, for the
 * length of a capture (the preview's wrapper clips it, nothing around it
 * moves). A rule in `styles.css` does it (`[data-exporting]`, `!important`),
 * not the node's own styles: the preview writes those again whenever it
 * redraws (a window resized, a phone turned), and a capture that met the scale
 * halfway drew everything two or three times too big.
 *
 * The size is held too: in the copy snapdom lays out, a content-sized node
 * can come out a few px narrower, which left a see-through strip.
 */
export const holdForExport = (
  node: HTMLElement,
  width: number,
  height: number,
): (() => void) => {
  node.style.setProperty('--export-w', `${width}px`);
  node.style.setProperty('--export-h', `${height}px`);
  node.setAttribute('data-exporting', '');

  return () => {
    node.removeAttribute('data-exporting');
    node.style.removeProperty('--export-w');
    node.style.removeProperty('--export-h');
  };
};

interface Capture {
  canvas: HTMLCanvasElement;
  retries: number;
}

async function captureHtmlToImage(
  node: HTMLElement,
  width: number,
  height: number,
  scale: number,
): Promise<Capture> {
  const mod = await import('html-to-image');
  const toCanvas = (mod as any).toCanvas ?? mod.default?.toCanvas;
  const canvas: HTMLCanvasElement = await toCanvas(node, {
    width,
    height,
    canvasWidth: Math.round(width * scale),
    canvasHeight: Math.round(height * scale),
    pixelRatio: 1,
    style: { transform: 'none' },
    includeQueryParams: true,
    cacheBust: false,
  });

  return { canvas, retries: 0 };
}

export const loadEngine = () => import('@zumer/snapdom');

/**
 * snapdom keeps the last 50–150 pictures it drew, each with a copy of its own:
 * hundreds of MB once every export has another photo. Empties that; the next
 * export is the same without it. Between two exports only.
 */
export async function forgetDrawnPictures(): Promise<void> {
  const { snapdom } = await loadEngine();
  const nothing = document.createElement('div');

  nothing.style.cssText = 'position:fixed;width:1px;height:1px';
  document.body.append(nothing);
  try {
    // The option empties its caches before it draws.
    await snapdom(nothing, { cache: 'disabled' });
  } finally {
    nothing.remove();
  }
}

async function captureSnapdom(
  node: HTMLElement,
  width: number,
  height: number,
  scale: number,
  warnings: string[],
  fonts: ExportFontFace[],
): Promise<Capture> {
  const { snapdom } = await loadEngine();
  // Tables and inline text can re-wrap once fonts are embedded; snapdom can
  // verify the layout (`reconcile`) at roughly twice the capture time. Only
  // pay for it where it matters.
  const reconcile = node.querySelector('table') !== null;
  const run = (invalidate: boolean) =>
    snapdom(node, {
      width,
      height,
      dpr: 1,
      embedFonts: true,
      localFonts: fonts,
      fast: true,
      reconcile,
      invalidate,
    });
  const release = holdForExport(node, width, height);

  try {
    let retries = 0;
    let capture = await run(false);
    const collect = (label: string) =>
      capture.warnings.forEach((w) =>
        warnings.push(`snapdom${label}: ${w.code} — ${w.message}`),
      );

    collect('');
    if (capture.warnings.some((w) => w.code === 'image-fallback')) {
      retries = 1;
      capture = await run(true);
      collect(' (retry)');
    }
    const canvas = await capture.toCanvas({ dpr: scale, width });

    return { canvas, retries };
  } finally {
    release();
  }
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

/**
 * The node left the page before or during the capture (the editor was
 * closed): there is nothing to measure, and the picture would be blank.
 */
export class NodeGoneError extends Error {
  constructor() {
    super('export-node-gone');
  }
}

const assertOnPage = (node: HTMLElement) => {
  if (!node.isConnected) throw new NodeGoneError();
};

/** The export running on a node, if any. */
const running = new WeakMap<HTMLElement, Promise<unknown>>();

/**
 * One export at a time per node: an export changes the live node (inlined
 * pictures, no zoom) and puts it back, so a second one that starts meanwhile
 * (a thumbnail while the fan saves the picture) waits for it.
 */
export function exportNode(
  node: HTMLElement,
  options: ExportOptions,
): Promise<ExportResult> {
  const before = running.get(node);
  const mine = before
    ? before.catch(() => undefined).then(() => exportNow(node, options))
    : exportNow(node, options);

  running.set(node, mine);
  const done = () => {
    if (running.get(node) === mine) running.delete(node);
  };

  mine.then(done, done);

  return mine;
}

async function exportNow(
  node: HTMLElement,
  options: ExportOptions,
): Promise<ExportResult> {
  const {
    width,
    height,
    scale: requestedScale = 1,
    format = 'png',
    quality = 0.92,
    engine = DEFAULT_ENGINE,
    noFallback = false,
  } = options;
  const warnings: string[] = [];
  const t0 = performance.now();

  assertOnPage(node);
  const scale = cappedExportScale(width, height, requestedScale);

  // The apps' crash reports (an export is the most memory a page asks for).
  const capLevel = readExportCapLevel();

  noteCrumb(
    `export:${width}x${height}@${scale}${
      scale !== requestedScale ? ` (asked ${requestedScale})` : ''
    }${capLevel ? ` cap${capLevel}` : ''}`,
  );

  await waitForFit(node);
  const [restore, fonts] = await Promise.all([
    inlineResources(node, warnings),
    loadExportFonts(node, warnings),
  ]);

  try {
    await document.fonts.ready;
    await nextFrame();
    await nextFrame();

    let usedEngine = engine;
    let usedFallback = false;
    let capture: Capture;

    try {
      capture =
        engine === 'snapdom'
          ? await captureSnapdom(node, width, height, scale, warnings, fonts)
          : await captureHtmlToImage(node, width, height, scale);
    } catch (e) {
      assertOnPage(node);
      if (noFallback) throw e;
      warnings.push(`${engine} failed, falling back: ${String(e)}`);
      usedEngine = engine === 'snapdom' ? 'html-to-image' : 'snapdom';
      usedFallback = true;
      capture =
        usedEngine === 'snapdom'
          ? await captureSnapdom(node, width, height, scale, warnings, fonts)
          : await captureHtmlToImage(node, width, height, scale);
    }

    assertOnPage(node);
    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const { canvas } = capture;
    const dataUrl = canvas.toDataURL(mime, quality);
    const result: ExportResult = {
      dataUrl,
      width: canvas.width,
      height: canvas.height,
      scale,
      engine: usedEngine,
      retries: capture.retries,
      usedFallback,
      warnings,
      durationMs: performance.now() - t0,
    };

    // WebKit holds a canvas's pixels until garbage collection, and iOS
    // counts them against a page-wide canvas limit: let them go now.
    canvas.width = 0;
    canvas.height = 0;
    noteCrumb(
      `export:done ${result.width}x${result.height} ${Math.round(
        dataUrl.length / 1024,
      )}KB ${Math.round(result.durationMs)}ms`,
    );

    return result;
  } catch (error) {
    noteCrumb('export:failed');
    throw error;
  } finally {
    restore();
  }
}
