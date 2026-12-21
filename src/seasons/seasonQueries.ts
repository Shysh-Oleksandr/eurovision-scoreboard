import { useMemo } from 'react';

import { useQuery } from '@tanstack/react-query';

import { seasonApi } from './seasonApi';
import { idbSeasonDevice } from './seasonDevice';
import { useSeasonStore } from './seasonStore';
import type { ContestSeason } from './types';

import { queryKeys } from '@/api/queryKeys';
import type { PickerItem } from '@/components/setup/hub/picker/pickerItems';
import { SEASON_PREFIX } from '@/components/setup/hub/picker/pickerItems';
import { useAuthStore } from '@/state/useAuthStore';
import { getHostingCountryLogo } from '@/theme/hosting';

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
    queryKey: ['device', 'seasons', openId],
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
  const seasons = useAllMySeasons();

  return useMemo(
    () =>
      seasons.map((season) => {
        const main = season.contests.find(
          (c) => c._id === season.mainContestId,
        );
        const { logo, isExisting } = season.logoUrl
          ? { logo: season.logoUrl, isExisting: false }
          : getHostingCountryLogo(main?.hostingCountryCode ?? 'WW', true);

        return {
          value: `${SEASON_PREFIX}${season._id}`,
          name: season.name,
          imageUrl: logo,
          isHeart: isExisting,
        };
      }),
    [seasons],
  );
};
