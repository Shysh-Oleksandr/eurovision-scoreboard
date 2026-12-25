import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { seasonApi, type SeasonListParams, type SeasonPage } from './seasonApi';
import { idbSeasonDevice } from './seasonDevice';
import { seasonFacts, seasonLogo } from './seasonFacts';
import { useSeasonStore } from './seasonStore';
import type { ContestSeason } from './types';

import { queryKeys } from '@/api/queryKeys';
import type { PickerItem } from '@/components/setup/hub/picker/pickerItems';
import { SEASON_PREFIX } from '@/components/setup/hub/picker/pickerItems';
import { useAuthStore } from '@/state/useAuthStore';

/** The account's seasons (signed in). */
export const useMySeasonsQuery = (enabled = true) => {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: queryKeys.user.seasons(),
    queryFn: seasonApi.mine,
    enabled: !!user && enabled,
    staleTime: 60_000,
  });
};

/** The seasons kept on this device (all of them signed out). */
export const useDeviceSeasonsQuery = () => {
  // Refetched when the open season changes, so a new one shows at once.
  const openId = useSeasonStore((state) => state.seasonId);

  return useQuery({
    queryKey: queryKeys.device.seasons(openId),
    queryFn: async () =>
      (await idbSeasonDevice.listSeasons()).map((copy) => copy.season),
    staleTime: 0,
  });
};

/** The account's and the device's seasons, once each, newest first. */
export const useAllMySeasons = (): ContestSeason[] => {
  const account = useMySeasonsQuery();
  const device = useDeviceSeasonsQuery();

  return useMemo(() => {
    const byId = new Map<string, ContestSeason>();

    (device.data ?? []).forEach((s) => byId.set(s._id, s));
    (account.data ?? []).forEach((s) => byId.set(s._id, byId.get(s._id) ?? s));

    return [...byId.values()].sort((a, b) =>
      (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''),
    );
  }, [account.data, device.data]);
};

/** Seasons in the contest picker's quick select. */
export const useSeasonPickerItems = (): PickerItem[] => {
  const t = useTranslations('seasons');
  const seasons = useAllMySeasons();

  return useMemo(
    () =>
      seasons.map((season) => {
        const main = season.contests.find(
          (c) => c._id === season.mainContestId,
        );
        const { logo, isExisting } = seasonLogo(
          season.logoUrl,
          main?.hostingCountryCode,
        );

        return {
          value: `${SEASON_PREFIX}${season._id}`,
          name: season.name,
          // "Season, 3 of 14 national finals finished": it reads as a
          // season, and how far it got, without opening it.
          caption: (() => {
            const facts = seasonFacts(season);

            return facts.finals === 0
              ? t('library.kind', { count: 0 })
              : t('picker.caption', {
                  finished: facts.finishedFinals,
                  total: facts.finals,
                });
          })(),
          imageUrl: logo,
          isHeart: isExisting,
        };
      }),
    [seasons, t],
  );
};

/** Community: everyone's public seasons (blocked owners hidden by the server). */
export const usePublicSeasonsQuery = (
  params: SeasonListParams,
  enabled = true,
) =>
  useQuery({
    queryKey: queryKeys.public.seasons({ ...params }),
    queryFn: () => seasonApi.publicList(params),
    enabled,
    placeholderData: keepPreviousData,
  });

/** Saved: the fan's saved seasons that are still public. */
export const useSavedSeasonsQuery = (
  params: SeasonListParams,
  enabled = true,
) => {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: queryKeys.user.savedSeasons({ ...params }),
    queryFn: () => seasonApi.saved(params),
    enabled: !!user && enabled,
    placeholderData: keepPreviousData,
  });
};

/** Someone's public season (a `?season=` link), or the fan's own. */
export const useSeasonQuery = (id: string | null) =>
  useQuery({
    queryKey: queryKeys.public.season(id ?? ''),
    queryFn: () => seasonApi.get(id!),
    enabled: !!id,
  });

/** Which of these seasons the fan liked and saved. */
export const useSeasonsStateQuery = (ids: string[]) => {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: queryKeys.user.seasonsState(ids),
    queryFn: () => seasonApi.state(ids),
    enabled: !!user && ids.length > 0,
  });
};

/** Like / save a season; its counts change in every list that shows it. */
export const useToggleSeasonMutation = (what: 'like' | 'save') => {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (
      id: string,
    ): Promise<{
      on: boolean;
      count: { likes: number } | { saves: number };
    }> => {
      if (what === 'like') {
        const res = await seasonApi.like(id);

        return { on: res.liked, count: { likes: res.likes } };
      }
      const res = await seasonApi.save(id);

      return { on: res.saved, count: { saves: res.saves } };
    },
    onSuccess: ({ count }, id) => {
      for (const [key, data] of qc.getQueriesData<SeasonPage>({
        queryKey: ['public', 'seasons'],
      })) {
        if (!data) continue;
        qc.setQueryData(key, {
          ...data,
          seasons: data.seasons.map((s) =>
            s._id === id ? { ...s, ...count } : s,
          ),
        });
      }
      qc.setQueryData<ContestSeason>(queryKeys.public.season(id), (s) =>
        s ? { ...s, ...count } : s,
      );
      qc.invalidateQueries({ queryKey: ['user', 'seasons-state'] });
      if (what === 'save')
        qc.invalidateQueries({ queryKey: ['user', 'saved-seasons'] });
    },
  });
};
