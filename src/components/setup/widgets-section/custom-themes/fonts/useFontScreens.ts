import { useCallback, useState } from 'react';

import type { Font, FontUploadResponse } from '@/types/font';

/** What the fonts place shows: the list, the drop area, or one own font. */
export type FontScreen =
  | { name: 'list' }
  /** `files`: dropped on the list, uploaded right away. */
  | { name: 'upload'; files?: File[] }
  | {
      name: 'edit';
      font: Font;
      /** What the server decided about a font just uploaded. */
      upload?: Pick<FontUploadResponse, 'warnings' | 'warningCodes'>;
    };

const LIST: FontScreen = { name: 'list' };

export interface FontScreens {
  screen: FontScreen;
  show: (screen: FontScreen) => void;
  back: () => void;
}

/** Held above the fonts place: the window's footer and × depend on it. */
export const useFontScreens = (): FontScreens => {
  const [screen, show] = useState<FontScreen>(LIST);
  const back = useCallback(() => show(LIST), []);

  return { screen, show, back };
};
