import { fontFacesStyleId } from '@/theme/customFonts';

/*
 * Uploaded fonts for an export. snapdom downloads the fonts it embeds itself,
 * but gives each 3 seconds, says nothing when one doesn't arrive, and keeps
 * the picture's fonts as they came out: on a slow connection the image fell
 * back to the built-in font, and so did every one after it. So the uploaded
 * faces are read here first and handed over as data URLs.
 */

export interface ExportFontFace {
  family: string;
  /** A data URL. */
  src: string;
  /** A weight or a range ("400 700"), as in the `@font-face` rule. */
  weight: string;
  style: string;
}

interface FaceSource {
  family: string;
  url: string;
  weight: string;
  style: string;
}

/** Per try. An uploaded font is up to 4 MB. */
const FONT_TIMEOUT_MS = 20000;

const unquote = (family: string) => family.trim().replace(/^['"]|['"]$/g, '');

/** The font families an element or anything in it is set in. */
const usedFamilies = (node: HTMLElement): Set<string> => {
  const used = new Set<string>();

  [node, ...Array.from(node.querySelectorAll('*'))].forEach((el) =>
    getComputedStyle(el)
      .fontFamily.split(',')
      .forEach((family) => used.add(unquote(family))),
  );

  return used;
};

/** The uploaded faces (`ensureFontFacesInjected`) that `node` uses. */
export const findUploadedFaces = (node: HTMLElement): FaceSource[] => {
  const styles = Array.from(
    document.querySelectorAll<HTMLStyleElement>(
      `style[id^="${fontFacesStyleId('')}"]`,
    ),
  );

  if (styles.length === 0) return [];

  const used = usedFamilies(node);

  return styles.flatMap((style) =>
    Array.from(style.sheet?.cssRules ?? []).flatMap((rule) => {
      const face = (rule as CSSFontFaceRule).style;
      const family = unquote(face?.getPropertyValue('font-family') ?? '');
      const url = /url\((['"]?)(.*?)\1\)/.exec(
        face?.getPropertyValue('src') ?? '',
      )?.[2];

      if (!url || !used.has(family)) return [];

      return [
        {
          family,
          url,
          weight: face.getPropertyValue('font-weight') || '400',
          style: face.getPropertyValue('font-style') || 'normal',
        },
      ];
    }),
  );
};

const readAsDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

const fetchFont = async (url: string, cache: RequestCache) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FONT_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      mode: 'cors',
      cache,
      signal: controller.signal,
    });

    if (!response.ok) throw new Error(`${response.status} ${url}`);

    return await readAsDataUrl(await response.blob());
  } finally {
    clearTimeout(timer);
  }
};

const loaded = new Map<string, Promise<string>>();

const loadFont = (url: string): Promise<string> => {
  let pending = loaded.get(url);

  if (!pending) {
    // The page has the file already (the names are drawn in it), so its
    // cached copy does; a second try asks the network.
    pending = fetchFont(url, 'force-cache').catch(() =>
      fetchFont(url, 'no-cache'),
    );
    loaded.set(url, pending);
    pending.catch(() => loaded.delete(url));
  }

  return pending;
};

/**
 * The uploaded faces `node` uses, as data URLs. One that can't be read is
 * left out with a warning (snapdom then tries it itself).
 */
export const loadExportFonts = async (
  node: HTMLElement,
  warnings: string[],
): Promise<ExportFontFace[]> => {
  const faces = await Promise.all(
    findUploadedFaces(node).map(async ({ url, ...face }) => {
      try {
        return { ...face, src: await loadFont(url) };
      } catch (e) {
        warnings.push(`font not inlined: ${String(e)}`);

        return null;
      }
    }),
  );

  return faces.filter((face): face is ExportFontFace => face !== null);
};
