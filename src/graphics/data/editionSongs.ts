import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/api/queryKeys';
import type { Year } from '@/config';
import type { ContestType } from '@/data/contestTypes';
import { buildCountriesUrl } from '@/data/countries/countriesDataUrl';
import { EntrySongs, splitLineupSongs } from '@/data/countries/entrySongs';

/**
 * An edition's real artists and songs, read from its lineup file (the same
 * cached URL the setup loads). No file (a Junior year without one): none.
 */
export const fetchEditionSongs = async (
  year: string,
  contestType: ContestType,
): Promise<EntrySongs> => {
  const res = await fetch(buildCountriesUrl(year as Year, contestType), {
    cache: 'force-cache',
  });

  if (!res.ok) return {};
  const json = await res.json();
  const countries = Array.isArray(json) ? json : json?.countries ?? [];

  return splitLineupSongs(countries).songs;
};

/** The songs of a saved contest's base edition, for designs bound to it. */
export const useEditionSongsQuery = (
  year: string | undefined,
  contestType: ContestType,
  enabled: boolean,
) =>
  useQuery({
    queryKey: queryKeys.public.editionSongs(contestType, year ?? ''),
    queryFn: () => fetchEditionSongs(year as string, contestType),
    enabled: enabled && !!year,
    staleTime: Infinity,
  });
