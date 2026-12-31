import {
  keepPreviousData,
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { api } from './client';
import { queryKeys } from './queryKeys';
import { addClips, type AddingProgress } from './soundLibrary';

import type {
  MySoundSuggestion,
  OfficialSoundsRow,
  SoundSuggestionCheck,
  SoundSuggestionInput,
  SuggestedFile,
  SuggestedSet,
} from '@/types/soundSuggestions';

/*
 * Fans suggest sounds for the official themes, the admin approves
 * (docs/sound-library.md §8).
 */

export const useMySoundSuggestionsQuery = (enabled: boolean) =>
  useQuery<MySoundSuggestion[]>({
    queryKey: queryKeys.user.soundSuggestions(),
    queryFn: async () =>
      (await api.get('/sounds/suggestions/mine')).data.suggestions,
    enabled,
    staleTime: 60_000,
  });

/** What would be sent, and what's wrong with it. May listen to new clips. */
export const useSoundSuggestionCheckQuery = (
  input: SoundSuggestionInput | null,
) =>
  useQuery<SoundSuggestionCheck>({
    queryKey: queryKeys.user.soundSuggestionCheck({ ...input }),
    queryFn: async () =>
      (await api.post('/sounds/suggestions/check', input)).data,
    enabled: !!input,
    retry: false,
    staleTime: 60_000,
    gcTime: 60_000,
    // Another change: what's known stays up meanwhile.
    placeholderData: input && 'changes' in input ? keepPreviousData : undefined,
  });

/** The server listens to the file at once: a few seconds. */
export const useUploadSuggestedSoundMutation = () =>
  useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();

      formData.append('file', file);

      const { data } = await api.post('/sounds/suggestions/files', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      return data as SuggestedFile;
    },
  });

export function useSuggestSoundsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: SoundSuggestionInput) =>
      (await api.post('/sounds/suggestions', input)).data as MySoundSuggestion,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.user.soundSuggestions(),
      }),
  });
}

/** The `soundSuggestions.errors` text for a failed suggestion. */
export const suggestionErrorKey = (code: string | undefined) =>
  code === 'suggestion_files_limit'
    ? 'filesLimit'
    : code === 'sound_too_long'
    ? 'tooLong'
    : code === 'sound_unsupported' ||
      code === 'sound_unreadable' ||
      code === 'sound_silent'
    ? 'unsupported'
    : code === 'suggestion_daily_limit'
    ? 'dailyLimit'
    : code === 'suggestion_too_few'
    ? 'tooFew'
    : code === 'suggestion_no_change'
    ? 'noChange'
    : code === 'sound_blocked'
    ? 'removed'
    : 'failed';

// ── the admin page ──────────────────────────────────────────────────────

export const useOfficialRowsQuery = (enabled = true) =>
  useQuery<{ rows: OfficialSoundsRow[]; waiting: number }>({
    queryKey: queryKeys.moderation.soundSuggestions(),
    queryFn: async () => (await api.get('/sounds/admin/suggestions')).data,
    enabled,
    staleTime: 60_000,
    refetchOnMount: true,
  });

export const useOfficialRowDetailsQuery = (themeId: string, enabled: boolean) =>
  useQuery<{ row: OfficialSoundsRow; others: SuggestedSet[] }>({
    queryKey: queryKeys.moderation.soundSuggestionsOf(themeId),
    queryFn: async () =>
      (await api.get(`/sounds/admin/suggestions/${themeId}`)).data,
    enabled,
    staleTime: 60_000,
    refetchOnMount: true,
  });

const rowChanged = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: queryKeys.moderation.sounds() });

export type SuggestionDecision = 'approve' | 'refuse' | 'undo';

export function useDecideSoundsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      themeId,
      decision,
      set,
      onAdding,
    }: {
      themeId: string;
      decision: SuggestionDecision;
      set?: SuggestedSet;
      onAdding?: (progress: AddingProgress) => void;
    }) => {
      // New sounds go into the library one request each: all of them in the
      // approval would take longer than a request may.
      if (decision === 'approve' && set) {
        await addClips(
          set.sounds.flatMap(({ kept, hash, moment }) =>
            kept ? [] : { hash, pickedFor: moment, pickedForTheme: themeId },
          ),
          onAdding,
        );
      }

      const { data } = await api.post(
        `/sounds/admin/suggestions/${themeId}/${decision}`,
        set ? { key: set.key } : {},
      );

      return data as OfficialSoundsRow;
    },
    onSettled: () => rowChanged(queryClient),
  });
}
