import type {
  ContestSeason,
  SeasonContestMeta,
  SeasonContestSummary,
  SeasonCountries,
} from './types';

import { api, isNetworkError } from '@/api/client';
import type { Contest } from '@/types/contest';
import type { ContestSnapshot } from '@/types/contestSnapshot';

/*
 * `/seasons` (backend `src/seasons/`). Every route returns the season with
 * its contests' summaries. Season contests save through `PATCH
 * /contests/:id`; both take `baseUpdatedAt` and answer a stale save with 409
 * `season_conflict` and the newer `updatedAt`.
 */

export type ContestBody = SeasonContestMeta & {
  snapshot: ContestSnapshot | Record<string, unknown>;
  isPublic?: boolean;
};

export interface CreateSeasonBody {
  name: string;
  year: number;
  description?: string;
  kind?: 'real' | 'fictional';
  mainContestId?: string;
  mainContest?: ContestBody;
  countries?: SeasonCountries;
  nationalFinals?: Array<{ countryCode: string; contest: ContestBody }>;
  /** A copy of someone's public season. */
  basedOn?: { seasonId: string };
}

/** Community and Saved (`GET /seasons/public`, `/seasons/me/saved`). */
export interface SeasonListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: 'createdAt' | 'likes' | 'saves';
  sortOrder?: 'asc' | 'desc';
  year?: number;
  kind?: 'real' | 'fictional';
}

export interface SeasonPage {
  seasons: ContestSeason[];
  total: number;
  page: number;
  totalPages: number;
}

const listQuery = (params: SeasonListParams) => ({
  page: params.page ?? 1,
  limit: params.limit ?? 20,
  ...(params.search?.trim() ? { q: params.search.trim() } : {}),
  ...(params.sortBy ? { sortBy: params.sortBy } : {}),
  ...(params.sortOrder ? { sortDir: params.sortOrder } : {}),
  ...(params.year ? { year: params.year } : {}),
  ...(params.kind ? { kind: params.kind } : {}),
});

export interface UpdateSeasonBody {
  name?: string;
  year?: number;
  description?: string;
  kind?: 'real' | 'fictional';
  /** The season and its contests (spec §12); straight to the account. */
  isPublic?: boolean;
  countries?: SeasonCountries;
  openContestId?: string;
  baseUpdatedAt?: string;
}

/** The body of a contest save: only what the API takes. */
export const contestBody = (
  meta: SeasonContestMeta,
  snapshot: ContestSnapshot | Record<string, unknown>,
): ContestBody => ({
  name: meta.name,
  description: meta.description ?? '',
  ...(meta.year !== undefined ? { year: meta.year } : {}),
  hostingCountryCode: meta.hostingCountryCode,
  ...(meta.themeId
    ? { themeId: meta.themeId }
    : meta.standardThemeId
    ? { standardThemeId: meta.standardThemeId }
    : {}),
  ...(meta.kind ? { kind: meta.kind } : {}),
  snapshot,
});

/** A season with no countries yet comes without the field (Mongo drops `{}`). */
const withCountries = (season: ContestSeason): ContestSeason => ({
  ...season,
  countries: season.countries ?? {},
});

export const seasonApi = {
  create: async (body: CreateSeasonBody) =>
    withCountries((await api.post('/seasons', body)).data),
  mine: async () =>
    ((await api.get('/seasons/me')).data as ContestSeason[]).map(withCountries),
  get: async (id: string) =>
    withCountries((await api.get(`/seasons/${id}`)).data),
  publicList: async (params: SeasonListParams) => {
    const page = (
      await api.get('/seasons/public', { params: listQuery(params) })
    ).data as SeasonPage;

    return { ...page, seasons: page.seasons.map(withCountries) };
  },
  saved: async (params: SeasonListParams) => {
    const page = (
      await api.get('/seasons/me/saved', { params: listQuery(params) })
    ).data as SeasonPage;

    return { ...page, seasons: page.seasons.map(withCountries) };
  },
  state: async (ids: string[]) =>
    (await api.get('/seasons/state', { params: { ids: ids.join(',') } }))
      .data as { likedIds: string[]; savedIds: string[] },
  like: async (id: string) =>
    (await api.post(`/seasons/${id}/like`)).data as {
      liked: boolean;
      likes: number;
    },
  save: async (id: string) =>
    (await api.post(`/seasons/${id}/save`)).data as {
      saved: boolean;
      saves: number;
    },
  update: async (id: string, body: UpdateSeasonBody) =>
    withCountries((await api.patch(`/seasons/${id}`, body)).data),
  remove: async (id: string, keepMain: boolean) => {
    await api.delete(`/seasons/${id}`, {
      params: keepMain ? { keepMain: 'true' } : {},
    });
  },
  /** All of them or none, in one request. */
  addNationalFinals: async (
    id: string,
    body: {
      finals: Array<{ countryCode: string; contest: ContestBody }>;
      baseUpdatedAt?: string;
    },
  ) =>
    withCountries(
      (await api.post(`/seasons/${id}/national-finals`, body)).data,
    ),
  removeNationalFinals: async (id: string, contestIds: string[]) =>
    withCountries(
      (await api.post(`/seasons/${id}/national-finals/remove`, { contestIds }))
        .data,
    ),
  uploadLogo: async (id: string, file: File) => {
    const form = new FormData();

    form.append('file', file);

    return (await api.post(`/seasons/${id}/logo`, form)).data as ContestSeason;
  },
  clearLogo: async (id: string) =>
    (await api.delete(`/seasons/${id}/logo`)).data as ContestSeason,
  /** A season contest's save (the contests' own route). */
  saveContest: async (
    id: string,
    body: ContestBody & { baseUpdatedAt?: string },
  ) => (await api.patch(`/contests/${id}`, body)).data as Contest,
  /** A contest's own record (for `activeContest`). */
  getContestRecord: async (id: string) =>
    (await api.get(`/contests/${id}`)).data as Contest,
  getContest: async (id: string) => {
    const [contest, snapshot] = await Promise.all([
      api.get(`/contests/${id}`),
      api.get(`/contests/${id}/snapshot`),
    ]);

    return {
      contest: contest.data as Contest,
      snapshot: snapshot.data as ContestSnapshot,
    };
  },
};

export type SeasonApi = typeof seasonApi;

/** A summary of a contest as the season lists it, from a full contest. */
export const toContestSummary = (
  contest: Contest & { seasonRole?: SeasonContestSummary['seasonRole'] },
  role: SeasonContestSummary['seasonRole'],
): SeasonContestSummary => ({
  _id: contest._id,
  name: contest.name,
  year: contest.year,
  seasonRole: contest.seasonRole ?? role,
  hostingCountryCode: contest.hostingCountryCode,
  host: contest.host,
  logoUrl: contest.logoUrl,
  stageNames: contest.stageNames ?? [],
  currentStageIndex: (contest as { currentStageIndex?: number })
    .currentStageIndex,
  isSimulationStarted: contest.isSimulationStarted,
  winner: contest.winner,
  standardThemeId: contest.standardThemeId,
  themeId: contest.themeId,
  updatedAt: contest.updatedAt,
});

/** A season or contest error's body: `{ code, limit, updatedAt, … }`. */
export const seasonErrorData = (
  error: unknown,
): { code?: string; limit?: number; updatedAt?: string } =>
  (error as { response?: { data?: Record<string, never> } })?.response?.data ??
  {};

export type SeasonErrorKind = 'conflict' | 'limit' | 'network' | 'other';

/** What went wrong with a season request, for the sync engine. */
export const seasonErrorKind = (error: unknown): SeasonErrorKind => {
  if (isNetworkError(error)) return 'network';
  const response = (error as { response?: { status?: number; data?: any } })
    ?.response;

  if (response?.status === 409 && response.data?.code === 'season_conflict')
    return 'conflict';
  if (
    response?.status === 403 &&
    (response.data?.code === 'season_limit' ||
      response.data?.code === 'national_final_limit')
  )
    return 'limit';
  if (!response || response.status === 0) return 'network';

  return 'other';
};

/** The newer version a 409 names. */
export const conflictUpdatedAt = (error: unknown): string | undefined =>
  seasonErrorData(error).updatedAt;
