import {
  keepPreviousData,
  type QueryClient,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { api } from './client';
import { queryKeys } from './queryKeys';

import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';
import type { SoundLibraryResponse, SoundSet } from '@/types/soundLibrary';
import type {
  AdminLibraryResponse,
  AdminSound,
  AdminSoundTheme,
  AdminSoundThemesResponse,
  CandidatesFilter,
  CandidatesResponse,
  OfficialDraft,
  OfficialSoundRefs,
  OfficialThemeSummary,
  SoundImpact,
  SoundRef,
  SoundRefs,
} from '@/types/soundLibraryAdmin';

/*
 * The sound library (`/sounds`, docs/sound-library.md): the sounds and sets
 * the theme editor offers, and the admin page that fills it.
 */

/** The error code of a failed call, if the server named one. */
export const soundErrorCode = (error: unknown): string | undefined =>
  (error as { response?: { data?: { code?: string } } })?.response?.data?.code;

const soundLibraryOptions = queryOptions<SoundLibraryResponse>({
  queryKey: queryKeys.public.soundLibrary(),
  queryFn: async () => (await api.get('/sounds')).data,
  staleTime: 5 * 60_000,
  refetchOnMount: true,
});

export const useSoundLibraryQuery = () => useQuery(soundLibraryOptions);

/** The library as it is now, past every cache: for a check before saving. */
export const refetchSoundLibrary = (queryClient: QueryClient) =>
  queryClient.fetchQuery({
    ...soundLibraryOptions,
    queryFn: async () =>
      (await api.get('/sounds', { params: { at: Date.now() } }))
        .data as SoundLibraryResponse,
    staleTime: 0,
    retry: false,
  });

// ── the admin page ──────────────────────────────────────────────────────

/** Its tabs mount on their own: each refetches what changed meanwhile. */
const ADMIN_QUERY = { staleTime: 60_000, refetchOnMount: true } as const;

export const useSoundCandidatesQuery = (filter: CandidatesFilter) =>
  useQuery<CandidatesResponse>({
    ...ADMIN_QUERY,
    queryKey: queryKeys.moderation.soundCandidates({ ...filter }),
    queryFn: async () =>
      (await api.get('/sounds/admin/candidates', { params: { ...filter } }))
        .data,
    placeholderData: keepPreviousData,
  });

export const useAdminSoundLibraryQuery = () =>
  useQuery<AdminLibraryResponse>({
    ...ADMIN_QUERY,
    queryKey: queryKeys.moderation.soundLibrary(),
    queryFn: async () => (await api.get('/sounds/admin/library')).data,
  });

export const useAdminSoundThemesQuery = (page: number) =>
  useQuery<AdminSoundThemesResponse>({
    ...ADMIN_QUERY,
    queryKey: queryKeys.moderation.soundThemes(page),
    queryFn: async () =>
      (await api.get('/sounds/admin/themes', { params: { page } })).data,
    placeholderData: keepPreviousData,
  });

export const useOfficialSoundsListQuery = () =>
  useQuery<{ themes: OfficialThemeSummary[] }>({
    ...ADMIN_QUERY,
    queryKey: queryKeys.moderation.soundOfficialList(),
    queryFn: async () => (await api.get('/sounds/admin/official')).data,
  });

export const useOfficialSoundsDraftQuery = (themeId: string | undefined) =>
  useQuery<OfficialDraft>({
    ...ADMIN_QUERY,
    queryKey: queryKeys.moderation.soundOfficialDraft(themeId ?? ''),
    queryFn: async () =>
      (await api.get(`/sounds/admin/official/${themeId}`)).data,
    enabled: !!themeId,
  });

/** The library changed: its own lists, not the candidates being reviewed. */
const libraryChanged = (queryClient: QueryClient) => {
  void queryClient.invalidateQueries({
    queryKey: queryKeys.moderation.soundLibrary(),
  });
  void queryClient.invalidateQueries({
    queryKey: queryKeys.public.soundLibrary(),
  });
};

/** Everything on the admin page may read differently now. */
const everythingChanged = (queryClient: QueryClient) => {
  void queryClient.invalidateQueries({
    queryKey: queryKeys.moderation.sounds(),
  });
  void queryClient.invalidateQueries({
    queryKey: queryKeys.public.soundLibrary(),
  });
};

export function useRefreshCandidatesMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      await api.post('/sounds/admin/refresh');
    },
    onSuccess: () => everythingChanged(queryClient),
  });
}

export const useSkipSoundMutation = () =>
  useMutation({
    mutationFn: async (input: { hash: string; skipped: boolean }) => {
      await api.post('/sounds/admin/skip', input);
    },
  });

/** Evens out, trims and copies the file: takes a few seconds. */
export function useAddSoundMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      hash: string;
      moments?: ThemeSoundEventId[];
      year?: string;
      name?: string;
    }) => (await api.post('/sounds/admin/add', input)).data as AdminSound,
    onSuccess: () => libraryChanged(queryClient),
  });
}

export function useUpdateSoundMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...changes
    }: {
      id: string;
      name?: string | null;
      moments?: ThemeSoundEventId[];
      year?: string | null;
      status?: 'listed' | 'removed';
    }) =>
      (await api.patch(`/sounds/admin/sounds/${id}`, changes))
        .data as AdminSound,
    onSuccess: () => libraryChanged(queryClient),
  });
}

export const fetchSoundImpact = async (hash: string): Promise<SoundImpact> =>
  (await api.get('/sounds/admin/impact', { params: { hash } })).data;

/** Remove everywhere: silent in every theme that has it, from now on. */
export function useBlockSoundMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (hash: string) =>
      (await api.post('/sounds/admin/block', { hash })).data as {
        themes: number;
      },
    onSuccess: () => everythingChanged(queryClient),
  });
}

export interface AddingProgress {
  /** The one being added, from 1. */
  current: number;
  total: number;
}

type OnAdding = (progress: AddingProgress) => void;

interface NewClip {
  hash: string;
  /** What it was suggested for: no fan's theme may show it. */
  pickedFor?: ThemeSoundEventId;
  pickedForTheme?: string;
}

const newClips = (hashes: string[]): NewClip[] =>
  [...new Set(hashes)].map((hash) => ({ hash }));

/**
 * Puts clips that aren't in the library into it, one request each. A set of
 * ten new sounds takes a minute or more: in one request it would time out.
 */
export const addClips = async (
  clips: readonly NewClip[],
  onAdding?: OnAdding,
) => {
  const ids = new Map<string, string>();

  for (const [index, clip] of clips.entries()) {
    onAdding?.({ current: index + 1, total: clips.length });

    const { data } = await api.post<AdminSound>('/sounds/admin/add', clip);

    ids.set(clip.hash, data._id);
  }

  return ids;
};

/** The same sounds, all by their library id. */
const refsInLibrary = async <T extends SoundRef>(
  refs: Partial<Record<ThemeSoundEventId, T>>,
  onAdding?: OnAdding,
) => {
  const entries = Object.entries(refs) as [ThemeSoundEventId, T][];
  const ids = await addClips(
    newClips(
      entries.flatMap(([, ref]) => (ref.librarySoundId ? [] : ref.hash ?? [])),
    ),
    onAdding,
  );

  return Object.fromEntries(
    entries.map(([moment, { hash, ...ref }]) => [
      moment,
      {
        ...ref,
        librarySoundId: ref.librarySoundId ?? ids.get(hash ?? ''),
      },
    ]),
  );
};

export interface SoundSetInput {
  name?: string | null;
  year?: string | null;
  sounds?: SoundRefs;
}

/** Creates a set, or changes the one with `id`. */
export function useSaveSoundSetMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      sounds,
      ...input
    }: SoundSetInput & { id?: string }) => {
      const body = {
        ...input,
        ...(sounds && { sounds: await refsInLibrary(sounds) }),
      };
      const { data } = id
        ? await api.patch<SoundSet>(`/sounds/admin/sets/${id}`, body)
        : await api.post<SoundSet>('/sounds/admin/sets', body);

      return data;
    },
    // Sounds may have been added even when the set itself failed.
    onSettled: () => everythingChanged(queryClient),
  });
}

export function useDeleteSoundSetMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/sounds/admin/sets/${id}`);
    },
    onSuccess: () => libraryChanged(queryClient),
  });
}

/** Adds what the theme has and the library doesn't: takes a while. */
export function useMakeSetFromThemeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      theme,
      onAdding,
    }: {
      theme: AdminSoundTheme;
      onAdding?: OnAdding;
    }) => {
      await addClips(
        newClips(
          theme.sounds.flatMap(({ gone, hash }) => (gone ? [] : hash ?? [])),
        ),
        onAdding,
      );

      return (await api.post(`/sounds/admin/themes/${theme._id}/set`))
        .data as SoundSet;
    },
    onSettled: () => everythingChanged(queryClient),
  });
}

/** Approves an official theme's sounds; none takes its sound away. */
export function useApproveOfficialSoundsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      themeId,
      sounds,
      onAdding,
    }: {
      themeId: string;
      sounds: OfficialSoundRefs;
      onAdding?: OnAdding;
    }) =>
      (
        await api.put(`/sounds/admin/official/${themeId}`, {
          sounds: await refsInLibrary(sounds, onAdding),
        })
      ).data as OfficialDraft,
    onSettled: () => everythingChanged(queryClient),
    onSuccess: (draft) => {
      queryClient.setQueryData(
        queryKeys.moderation.soundOfficialDraft(draft.id),
        draft,
      );
    },
  });
}
