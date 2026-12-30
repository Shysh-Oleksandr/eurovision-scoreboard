import { createContext, useContext, useEffect } from 'react';

/** A neighbouring page in the top bar: its arrow and, from 576 px, its text. */
export type FrameArrow = { to: string; label: string; short: string };

/** What a page tells History's frame that its URL doesn't say (Yours, §13). */
export type PageFrame = {
  /** The top bar's title: a name the frame doesn't know. */
  title?: string;
  previous?: FrameArrow | null;
  next?: FrameArrow | null;
  /** What Share sends, for a page that isn't public itself. */
  link?: { url: string; title: string } | null;
};

export const PageFrameContext = createContext<
  (frame: PageFrame | null) => void
>(() => {});

/** Sets the frame while the page is open (memoize it). */
export const usePageFrame = (frame: PageFrame | null) => {
  const setFrame = useContext(PageFrameContext);

  useEffect(() => {
    setFrame(frame);

    return () => setFrame(null);
  }, [frame, setFrame]);
};
