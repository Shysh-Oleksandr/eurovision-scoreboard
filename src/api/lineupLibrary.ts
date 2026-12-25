import {
  queryOptions,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  UseQueryResult,
} from '@tanstack/react-query';

import { api } from './client';
import { queryKeys } from './queryKeys';

import type {
  EntryQueue,
  EntrySuggestionInput,
  LineupMatches,
  LineupSuggestionInput,
  LineupSummary,
  MySuggestion,
  OfficialEntry,
  OfficialList,
  OfficialLineup,
  QueueGroup,
} from '@/types/lineupLibrary';

/*
 * The national final library (`/lineups`,
 * `.scratch/seasons/lineup-library-api.md`): suggestions, the official
 * lineups and entries fans start from, and the admin's review queue.
 */

/** The error code of a failed library call, if the server named one. */
export const lineupErrorCode = (error: unknown): string | undefined =>
  (error as { response?: { data?: { code?: string } } })?.response?.data?.code;

/** The `lineupLibrary.suggest` message for a failed suggestion. */
export const suggestionErrorKey = (
  code: string | undefined,
): 'dailyLimit' | 'tooLarge' | 'failed' =>
  code === 'suggestion_daily_limit'
    ? 'dailyLimit'
    : code === 'lineup_too_large'
    ? 'tooLarge'
    : 'failed';

// ── suggestions ─────────────────────────────────────────────────────────

export function useMySuggestionsQuery(enabled: boolean) {
  return useQuery<MySuggestion[]>({
    queryKey: queryKeys.user.lineupSuggestions(),
    queryFn: async () => {
      const { data } = await api.get('/lineups/suggestions/mine');

      return data as MySuggestion[];
    },
    enabled,
    staleTime: 60_000,
  });
}

export function useSuggestLineupMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: LineupSuggestionInput) => {
      const { data } = await api.post('/lineups/suggestions/lineup', input);

      return data as MySuggestion;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.user.lineupSuggestions(),
      }),
  });
}

export function useSuggestEntryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: EntrySuggestionInput) => {
      const { data } = await api.post('/lineups/suggestions/entry', input);

      return data as MySuggestion;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.user.lineupSuggestions(),
      }),
  });
}

/** "Already in the library": official lineups and suggestions like this one. */
export function useLineupMatchesQuery(params: {
  name: string;
  countryCode: string;
  year: number;
  enabled: boolean;
}) {
  const { name, countryCode, year, enabled } = params;
  const query = { name: name.trim(), countryCode, year };

  return useQuery<LineupMatches>({
    queryKey: queryKeys.user.lineupMatches(query),
    queryFn: async () => {
      const q = new URLSearchParams({
        name: query.name,
        countryCode,
        year: String(year),
      });
      const { data } = await api.get(`/lineups/matches?${q}`);

      return data as LineupMatches;
    },
    enabled: enabled && !!countryCode && year > 0,
    staleTime: 60_000,
  });
}

// ── the library ─────────────────────────────────────────────────────────

export function useOfficialLineupYearsQuery(enabled = true) {
  return useQuery<{ year: number; count: number }[]>({
    queryKey: queryKeys.public.officialLineupYears(),
    queryFn: async () => {
      const { data } = await api.get('/lineups/official/years');

      return data as { year: number; count: number }[];
    },
    enabled,
    staleTime: 5 * 60_000,
  });
}

const officialLineupsOptions = (year: number | null, enabled: boolean) =>
  queryOptions<LineupSummary[]>({
    queryKey: queryKeys.public.officialLineups({ year: year ?? 0 }),
    queryFn: async () => {
      const { data } = await api.get(`/lineups/official?year=${year}`);

      return data as LineupSummary[];
    },
    enabled: enabled && !!year,
    staleTime: 5 * 60_000,
  });

export function useOfficialLineupsQuery(year: number | null, enabled = true) {
  return useQuery(officialLineupsOptions(year, enabled));
}

// Outside the hook, so the combined result only changes with the data.
const combineLineups = (results: UseQueryResult<LineupSummary[]>[]) => ({
  lineups: results.flatMap((r) => r.data ?? []),
  isLoading: results.some((r) => r.isLoading),
});

/** Several years' official lineups in one list (the picker's search). */
export function useOfficialLineupsOfYearsQuery(
  years: number[],
  enabled = true,
) {
  return useQueries({
    queries: years.map((year) => officialLineupsOptions(year, enabled)),
    combine: combineLineups,
  });
}

export const fetchOfficialLineup = async (
  id: string,
): Promise<OfficialLineup> => {
  const { data } = await api.get(`/lineups/official/${id}`);

  return data as OfficialLineup;
};

export const fetchOfficialEntries = async (
  year: number,
): Promise<OfficialEntry[]> => {
  const { data } = await api.get(`/lineups/entries?year=${year}`);

  return data as OfficialEntry[];
};

/** A year's official entries (a plain setup and seasons show them as songs). */
export function useOfficialEntriesQuery(year: number | null, enabled = true) {
  return useQuery<OfficialEntry[]>({
    queryKey: queryKeys.public.officialEntries(year ?? 0),
    queryFn: () => fetchOfficialEntries(year as number),
    enabled: enabled && !!year,
    staleTime: 10 * 60_000,
  });
}

// ── the admin's queue ───────────────────────────────────────────────────

export function useLineupQueueQuery(kind: 'lineup' | 'entry', enabled = true) {
  return useQuery<QueueGroup[] | EntryQueue>({
    queryKey: queryKeys.moderation.lineupQueue(kind),
    queryFn: async () => {
      const { data } = await api.get(`/lineups/admin/queue?kind=${kind}`);

      return data as QueueGroup[] | EntryQueue;
    },
    enabled,
  });
}

/** Everything official, for the admin's Official tab. */
export function useOfficialListQuery(enabled = true) {
  return useQuery<OfficialList>({
    queryKey: queryKeys.moderation.officialList(),
    queryFn: async () => {
      const { data } = await api.get('/lineups/admin/official');

      return data as OfficialList;
    },
    enabled,
  });
}

/**
 * Takes an official lineup (every version) or entry out of the library:
 * the suggestions chosen for it become not chosen, the ones it closed go
 * back to the queue.
 */
export function useRemoveOfficialMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      kind,
      id,
    }: {
      kind: 'lineup' | 'entry';
      id: string;
    }) => {
      await api.delete(
        `/lineups/admin/official/${
          kind === 'lineup' ? 'lineups' : 'entries'
        }/${id}`,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.moderation.officialList(),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.moderation.lineupQueueAll(),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.public.lineups(),
      });
    },
  });
}

export function useDecideSuggestionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      decision,
    }: {
      id: string;
      decision: 'official' | 'not-chosen';
    }) => {
      const { data } = await api.post(
        `/lineups/admin/suggestions/${id}/${decision}`,
      );

      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.moderation.lineupQueueAll(),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.public.lineups(),
      });
    },
  });
}
