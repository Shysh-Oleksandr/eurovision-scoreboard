import React, { createContext, use, useState } from 'react';

import type { ThemePreviewLook } from '../preview/PreviewScene';

import { useDraftLook } from './useDraftLook';

const LookContext = createContext<ThemePreviewLook | null>(null);

/**
 * What the board is drawn from, for the preview and the sections. A context,
 * so a dragged colour draws only them again and not the window around them:
 * its header measures itself after every render.
 */
export const PreviewLookProvider: React.FC<{
  onBackgroundVideoError: (url: string) => void;
  children: React.ReactNode;
}> = ({ onBackgroundVideoError, children }) => {
  const look = useDraftLook(onBackgroundVideoError);

  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
};

export const usePreviewLook = (): ThemePreviewLook => {
  const look = use(LookContext);

  if (!look) throw new Error('No PreviewLookProvider around this');

  return look;
};

/** The look for a section: while another one is open it stays as it was. */
export const SectionLook: React.FC<{
  isOpen: boolean;
  children: React.ReactNode;
}> = ({ isOpen, children }) => {
  const look = usePreviewLook();
  const [kept, setKept] = useState(look);

  if (isOpen && kept !== look) setKept(look);

  return (
    <LookContext.Provider value={isOpen ? look : kept}>
      {children}
    </LookContext.Provider>
  );
};
