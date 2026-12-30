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
  /**
   * The edition's logo, not the contest's own (docs/edition-logos.md): the
   * contest's name always shows beside it.
   */
  isEdition?: boolean;
  /** A picture without a backing: rounded corners. */
  round?: boolean;
}

/** A logo until it fails to load. */
export const useLoadable = (
  view: ContestLogoView | null,
): ContestLogoView | null => {
  const src = view?.src;
  const failed = useFailedLogos((state) => !!src && state.failed.has(src));

  return failed ? null : view;
};

/** Whether a logo can be drawn: it's for the scoreboard and it loads. */
export const useLogoView = (logo: LogoValue | null): ContestLogoView | null => {
  const src = useLogoSrc(logo);

  return useLoadable(
    logo?.display && src !== null ? { src, display: logo.display } : null,
  );
};

/**
 * The open contest's own logo, or null. One on this device only comes before
 * the saved one. To draw what the scoreboard shows, use `useScoreboardLogo`:
 * without a logo of its own the edition's comes next.
 */
export const useContestLogo = (): ContestLogoView | null => {
  const draft = useGeneralStore((state) => state.draftLogo);
  const contest = useGeneralStore((state) => state.activeContest);

  return useLogoView(draft?.display ? draft : savedLogo(contest));
};
