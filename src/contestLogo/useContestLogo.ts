import { create } from 'zustand';

import { useDraftImage } from './draftImages';
import { type LogoDisplay, type LogoValue, savedLogo } from './model';

import { useGeneralStore } from '@/state/generalStore';

/** Logos that couldn't load (offline, deleted): the heart shows instead. */
const useFailedLogos = create<{ failed: ReadonlySet<string> }>()(() => ({
  failed: new Set(),
}));

export const markLogoFailed = (src: string) =>
  useFailedLogos.setState(({ failed }) => ({
    failed: new Set([...failed, src]),
  }));

if (typeof window !== 'undefined') {
  window.addEventListener('online', () =>
    useFailedLogos.setState({ failed: new Set() }),
  );
}

/** Where the image is; undefined while it's read from the device, null if gone. */
export const useLogoSrc = (
  logo: LogoValue | null,
): string | null | undefined => {
  const stored = useDraftImage(logo?.kind === 'image' ? logo.key : null);

  if (!logo) return null;
  if (logo.kind === 'image') return stored;

  return logo.kind === 'picked' ? logo.dataUrl : logo.url;
};

export interface ContestLogoView {
  /** Undefined for a moment while it's read from the device. */
  src: string | undefined;
  display: LogoDisplay;
}

/** Whether a logo can be drawn: it's for the scoreboard and it loads. */
export const useLogoView = (logo: LogoValue | null): ContestLogoView | null => {
  const src = useLogoSrc(logo);
  const failed = useFailedLogos((state) => !!src && state.failed.has(src));

  return logo?.display && src !== null && !failed
    ? { src, display: logo.display }
    : null;
};

/**
 * The open contest's logo as the scoreboard shows it, or null: the host's
 * heart then. One on this device only comes before the saved one. Banners
 * (docs/contest-logo.md §1) never show.
 */
export const useContestLogo = (): ContestLogoView | null => {
  const draft = useGeneralStore((state) => state.draftLogo);
  const contest = useGeneralStore((state) => state.activeContest);

  return useLogoView(draft?.display ? draft : savedLogo(contest));
};
