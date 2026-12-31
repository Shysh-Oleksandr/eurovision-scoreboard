'use client';

import React, { useEffect, useState } from 'react';

import {
  fromDeviceDraft,
  isThemeChangedSince,
  readDeviceDraft,
} from './draft/deviceDraft';
import { draftFromTheme, isDirty, type ThemeDraftMode } from './draft/model';
import { createThemeDraftStore, type ThemeDraftStore } from './draft/store';
import { ThemeDraftProvider } from './draft/ThemeDraftProvider';
import type { RestoredDraft } from './editor/DraftNotice';
import ThemeEditor from './editor/ThemeEditor';

import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';
import type { CustomTheme } from '@/types/customTheme';

interface CustomizeThemeModalProps {
  onClose: () => void;
  /** The theme to edit, or to make a copy of. */
  initialTheme?: CustomTheme;
  isEditMode?: boolean;
}

interface OpenedDraft {
  store: ThemeDraftStore;
  restored: RestoredDraft | null;
}

const openDraft = async (
  theme: CustomTheme | undefined,
  mode: ThemeDraftMode,
  subject: string,
): Promise<OpenedDraft> => {
  const start = draftFromTheme(
    theme,
    mode,
    useGeneralStore.getState().themeYear,
  );
  const userId = useAuthStore.getState().user?._id;
  const stored = userId ? await readDeviceDraft(userId, subject) : null;

  if (stored) {
    try {
      const draft = fromDeviceDraft(stored, start);

      if (isDirty(draft, start)) {
        return {
          store: createThemeDraftStore(start, draft),
          restored: {
            writtenAt: stored.writtenAt,
            hasLostVideo: stored.hasLostVideo,
            isThemeChanged: !!theme && isThemeChangedSince(stored, start),
          },
        };
      }
    } catch (error) {
      // A draft that can't be read is no draft.
      console.error(error);
    }
  }

  return { store: createThemeDraftStore(start), restored: null };
};

/** The theme editor. Mounted while it's open: one draft per visit. */
const CustomizeThemeModal: React.FC<CustomizeThemeModalProps> = ({
  onClose,
  initialTheme,
  isEditMode = false,
}) => {
  const mode: ThemeDraftMode = isEditMode
    ? 'edit'
    : initialTheme
    ? 'remix'
    : 'new';
  const subject = !initialTheme
    ? 'new'
    : isEditMode
    ? initialTheme._id
    : `remix:${initialTheme._id}`;
  const [opened, setOpened] = useState<OpenedDraft | null>(null);

  useEffect(() => {
    let isGone = false;
    let store: ThemeDraftStore | undefined;

    void openDraft(initialTheme, mode, subject).then((next) => {
      if (isGone) return;
      ({ store } = next);
      setOpened(next);
    });

    return () => {
      isGone = true;
      store?.fileUrls.revokeAll();
    };
    // Once per visit: the draft is the editor's from here on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!opened) return null;

  return (
    <ThemeDraftProvider store={opened.store}>
      <ThemeEditor
        onClose={onClose}
        source={initialTheme}
        mode={mode}
        draftSubject={subject}
        restored={opened.restored}
      />
    </ThemeDraftProvider>
  );
};

export default CustomizeThemeModal;
