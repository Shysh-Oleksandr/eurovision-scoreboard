import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from './client';
import { queryKeys } from './queryKeys';

import { useIsOffline } from '@/state/connectivityStore';
import type { RecapAi, YearRecap } from '@/yourYear/types';

/**
 * "Your year in DouzePoints" (`.scratch/your-year/spec.md` §7.3). The
 * server builds the recap on the first read and refreshes it at most every
 * six hours, so a few minutes of staleness costs nothing. Both queries are
 * kept on the device (`persistedQueries.ts`): offline, a recap opened
 * before still shows, and nothing is fetched.
 */
const STALE_MS = 5 * 60 * 1000;

export function useYourYearQuery(year: number | null, enabled = true) {
  const offline = useIsOffline();

  return useQuery<YearRecap>({
    queryKey: queryKeys.user.yourYear(year ?? 0),
    queryFn: async () => {
      const { data } = await api.get<YearRecap>(`/your-year/${year}`);

      return data;
    },
    enabled: enabled && year !== null && !offline,
    staleTime: STALE_MS,
    retry: 1,
  });
}

/** The years with a recap that has something in it, newest first. */
export function useYourYearYearsQuery(enabled = true) {
  const offline = useIsOffline();

  return useQuery<Array<{ year: number }>>({
    queryKey: queryKeys.user.yourYearYears(),
    queryFn: async () => {
      const { data } = await api.get<Array<{ year: number }>>('/your-year');

      return data;
    },
    enabled: enabled && !offline,
    staleTime: STALE_MS,
  });
}

/**
 * The AI text for the open recap (issue 06): written once per facts and
 * language on the server, put into the cached recap here. A `null` answer
 * (basic tier, moderated, budget, quota, API down) leaves the templates.
 */
export function useYourYearBlurbsMutation(year: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (locale: string) => {
      const { data } = await api.post<{ ai: RecapAi | null; reason?: string }>(
        `/your-year/${year}/blurbs`,
        { locale },
      );

      return data;
    },
    onSuccess: ({ ai }) => {
      if (!ai) return;
      queryClient.setQueryData<YearRecap>(
        queryKeys.user.yourYear(year),
        (recap) => (recap ? { ...recap, ai } : recap),
      );
    },
  });
}

/** "Show on my profile" (issue 07). */
export function useYourYearVisibilityMutation(year: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (isPublic: boolean) => {
      const { data } = await api.patch<YearRecap>(`/your-year/${year}`, {
        isPublic,
      });

      return data;
    },
    onSuccess: (recap) => {
      queryClient.setQueryData<YearRecap>(
        queryKeys.user.yourYear(year),
        (current) =>
          current ? { ...current, isPublic: recap.isPublic } : recap,
      );
    },
  });
}

/** Someone's public recap: read only, never built by viewing it. */
export function usePublicYourYearQuery(
  userId: string | null,
  year: number | null,
) {
  const offline = useIsOffline();

  return useQuery<YearRecap>({
    queryKey: queryKeys.user.publicYourYear(userId ?? '', year ?? 0),
    queryFn: async () => {
      const { data } = await api.get<YearRecap>(
        `/your-year/${year}/user/${userId}`,
      );

      return data;
    },
    enabled: !!userId && year !== null && !offline,
    staleTime: STALE_MS,
    retry: false,
  });
}

/** The years someone shows on their profile. */
export function usePublicYourYearYearsQuery(userId: string | null) {
  const offline = useIsOffline();

  return useQuery<Array<{ year: number }>>({
    queryKey: queryKeys.user.publicYourYearYears(userId ?? ''),
    queryFn: async () => {
      const { data } = await api.get<Array<{ year: number }>>(
        `/your-year/user/${userId}`,
      );

      return data;
    },
    enabled: !!userId && !offline,
    staleTime: STALE_MS,
  });
}
