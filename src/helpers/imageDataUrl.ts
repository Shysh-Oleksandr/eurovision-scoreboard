import { IS_NATIVE_APP } from '@/native/platform';

export const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

const fetchDataUrl = (url: string, init?: RequestInit): Promise<string> =>
  fetch(url, init)
    .then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${url}`);

      return r.blob();
    })
    .then(blobToDataUrl);

const isCrossOrigin = (url: string) => {
  try {
    return new URL(url, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
};

/**
 * An image's bytes as a data URL, for reading or inlining its pixels:
 * through native HTTP in the apps, with a proxy fallback on the website.
 */
export async function loadImageDataUrl(url: string): Promise<string> {
  // No cache mode for blob: URLs (Firefox is strict about it).
  if (url.startsWith('blob:')) return fetchDataUrl(url);
  if (!isCrossOrigin(url)) return fetchDataUrl(url, { cache: 'force-cache' });

  // Native apps: no /api/image-proxy route, and their origin
  // (capacitor://localhost, https://localhost) is on no CDN's CORS
  // allowlist. Native HTTP is not subject to CORS, so read the bytes there.
  if (IS_NATIVE_APP) {
    const { Capacitor } = await import('@capacitor/core');

    if (Capacitor.isNativePlatform()) {
      const { fetchImageDataUrlNatively } = await import(
        '@/native/nativeImage'
      );

      return fetchImageDataUrlNatively(url);
    }
  }

  // The preview already loaded this image without CORS (CSS background,
  // plain <img>), so its HTTP cache entry has no Access-Control-Allow-Origin.
  // A cache-first CORS fetch reuses that entry and fails; `no-cache`
  // revalidates with an Origin header and the CDN answers with CORS headers.
  try {
    return await fetchDataUrl(url, { mode: 'cors', cache: 'no-cache' });
  } catch (e) {
    if (!url.startsWith('https://')) throw e;

    // Origin not on the host's CORS allowlist (R2 allows only some app
    // origins): go through the same-origin proxy instead.
    return fetchDataUrl(`/api/image-proxy?url=${encodeURIComponent(url)}`, {
      cache: 'force-cache',
    });
  }
}
