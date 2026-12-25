import { createContext, useContext, useEffect } from 'react';

import type { Design } from '@/graphics/model/design';
import type { ShareImageAspectRatio } from '@/state/generalStore';

/** A page's (or a records list's) share image. */
export type HistoryImage = {
  /** "Ireland": the window's caption and the file's name. */
  name: string;
  design: (aspectRatio: ShareImageAspectRatio) => Design;
};

export type HistoryShare = {
  /** What the top bar's Share opens; none: it shares the page's link. */
  setPageImage: (image: HistoryImage | null) => void;
  /** Opens the share window on an image. */
  openImage: (image: HistoryImage) => void;
};

export const HistoryShareContext = createContext<HistoryShare>({
  setPageImage: () => {},
  openImage: () => {},
});

export const useHistoryShare = () => useContext(HistoryShareContext);

/** Gives the top bar's Share this page's image (memoize it) while the page is open. */
export const usePageImage = (image: HistoryImage | null) => {
  const { setPageImage } = useHistoryShare();

  useEffect(() => {
    setPageImage(image);

    return () => setPageImage(null);
  }, [image, setPageImage]);
};
