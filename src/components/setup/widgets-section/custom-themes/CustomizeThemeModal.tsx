'use client';

import React, { useEffect, useState } from 'react';

import { draftFromTheme, type ThemeDraftMode } from './draft/model';
import { createThemeDraftStore } from './draft/store';
import { ThemeDraftProvider } from './draft/ThemeDraftProvider';
import ThemeEditor from './editor/ThemeEditor';

import { useGeneralStore } from '@/state/generalStore';
import type { CustomTheme } from '@/types/customTheme';

interface CustomizeThemeModalProps {
  onClose: () => void;
  /** The theme to edit, or to make a copy of. */
  initialTheme?: CustomTheme;
  isEditMode?: boolean;
}

/** The theme editor. Mounted while it's open: one draft per visit. */
const CustomizeThemeModal: React.FC<CustomizeThemeModalProps> = ({
  onClose,
  initialTheme,
  isEditMode = false,
}) => {
  const themeYear = useGeneralStore((state) => state.themeYear);
  const mode: ThemeDraftMode = isEditMode
    ? 'edit'
    : initialTheme
    ? 'remix'
    : 'new';
  const [store] = useState(() =>
    createThemeDraftStore(draftFromTheme(initialTheme, mode, themeYear)),
  );

  useEffect(() => () => store.fileUrls.revokeAll(), [store]);

  return (
    <ThemeDraftProvider store={store}>
      <ThemeEditor onClose={onClose} source={initialTheme} mode={mode} />
    </ThemeDraftProvider>
  );
};

export default CustomizeThemeModal;
