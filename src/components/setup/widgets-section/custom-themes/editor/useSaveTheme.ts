import { useRef, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import type { ThemeDraft, ThemeDraftMode } from '../draft/model';
import {
  saveDraft,
  type SaveApi,
  type SaveProgress,
  SaveStepError,
  startSave,
} from '../draft/saveSteps';
import { picksGoneFromLibrary, type SoundSlots } from '../sounds/soundSlots';

import { useRefreshFontsAfterThemeSave } from '@/api/fonts';
import { refetchSoundLibrary } from '@/api/soundLibrary';
import {
  useCreateThemeMutation,
  useReportThemeDuplicateMutation,
  useUpdateThemeMutation,
  useUploadThemeBackgroundMutation,
  useUploadThemeBackgroundVideoMutation,
  useUploadThemeSoundMutation,
} from '@/api/themes';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';
import type { CustomTheme } from '@/types/customTheme';

export type SaveResult =
  | { kind: 'saved'; theme: CustomTheme; isNew: boolean }
  /** Links picked from the sound library that it no longer has. */
  | { kind: 'soundsGone'; urls: ReadonlySet<string> }
  | { kind: 'failed'; error: SaveStepError };

/**
 * Saves the editor's theme step by step (`saveSteps.ts`). The progress lives
 * as long as the editor: saving again never makes a second theme.
 */
export function useSaveTheme(
  source: CustomTheme | undefined,
  mode: ThemeDraftMode,
) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [isSaving, setIsSaving] = useState(false);
  const [videoPercent, setVideoPercent] = useState<number | null>(null);
  const progressRef = useRef<SaveProgress>(
    startSave(mode === 'edit' && source ? source : null),
  );
  const refreshFonts = useRefreshFontsAfterThemeSave();
  const { mutateAsync: create } = useCreateThemeMutation();
  const { mutateAsync: update } = useUpdateThemeMutation();
  const { mutateAsync: uploadImage } = useUploadThemeBackgroundMutation();
  const { mutateAsync: uploadVideo } = useUploadThemeBackgroundVideoMutation();
  const { mutateAsync: uploadSound } = useUploadThemeSoundMutation();
  const { mutateAsync: reportDuplicate } = useReportThemeDuplicateMutation();

  /** A new theme made from someone else's. */
  const remixOf =
    mode === 'remix' && source && user && source.userId !== user._id
      ? source
      : null;

  const api: SaveApi = {
    create: async (input) => {
      const theme = await create(input);

      if (remixOf) {
        reportDuplicate(remixOf._id).catch((error) => console.error(error));
      }

      return theme;
    },
    update,
    uploadBackground: async (slot, id, file) => {
      if (slot !== 'video') {
        return uploadImage({
          id,
          file,
          ...(slot === 'portrait' ? { variant: slot } : {}),
        });
      }

      setVideoPercent(0);
      try {
        return await uploadVideo({
          id,
          file,
          onUploadProgress: ({ percent }) => setVideoPercent(percent),
        });
      } finally {
        setVideoPercent(null);
      }
    },
    uploadSound: (moment, id, file) =>
      uploadSound({ id, eventId: moment, file }),
  };

  /** Sounds picked from the library can have left it since they were. */
  const soundsGone = async (sounds: SoundSlots) => {
    if (!Object.values(sounds).some((slot) => slot.isPick)) return [];

    try {
      const library = await refetchSoundLibrary(queryClient);

      return picksGoneFromLibrary(sounds, library).map(
        (moment) => sounds[moment]!.url,
      );
    } catch {
      // The library didn't answer: the save itself will tell.
      return [];
    }
  };

  const save = async (draft: ThemeDraft): Promise<SaveResult> => {
    setIsSaving(true);
    try {
      const gone = await soundsGone(draft.sounds);

      if (gone.length > 0) return { kind: 'soundsGone', urls: new Set(gone) };

      const isNew = !progressRef.current.theme;
      const done = await saveDraft(
        draft,
        progressRef.current,
        api,
        remixOf ? { remixedFrom: remixOf._id } : {},
      );

      progressRef.current = done;
      refreshFonts();

      // The theme in use shows what was changed at once.
      const { customTheme, applyCustomTheme } = useGeneralStore.getState();

      if (customTheme?._id === done.theme._id) applyCustomTheme(done.theme);

      return { kind: 'saved', theme: done.theme, isNew };
    } catch (error) {
      if (!(error instanceof SaveStepError)) throw error;
      progressRef.current = error.progress;

      return { kind: 'failed', error };
    } finally {
      setIsSaving(false);
    }
  };

  return { save, isSaving, videoPercent, remixOf };
}
