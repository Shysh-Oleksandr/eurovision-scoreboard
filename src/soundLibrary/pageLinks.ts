/** Sites whose links open a page, never a sound file; as in the backend. */
const PAGE_SITES: Record<string, string> = {
  'youtube.com': 'YouTube',
  'youtu.be': 'YouTube',
  'youtube-nocookie.com': 'YouTube',
  'spotify.com': 'Spotify',
  'spotify.link': 'Spotify',
  'spoti.fi': 'Spotify',
  'tiktok.com': 'TikTok',
  'google.com': 'Google',
  'goo.gl': 'Google',
  'share.google': 'Google',
};

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
};

/** "cdn.example.com", for a link that has no other name. */
export const linkSite = (url: string) => hostOf(url).replace(/^www\./, '');

/** The site ("YouTube") whose page the link opens; null for anything else. */
export const pageLinkSite = (url: string): string | null => {
  const host = hostOf(url);
  const domain = Object.keys(PAGE_SITES).find(
    (d) => host === d || host.endsWith(`.${d}`),
  );

  return domain ? PAGE_SITES[domain] : null;
};
