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
}

export interface UpdateSeasonBody {
  name?: string;
  year?: number;
  description?: string;
  kind?: 'real' | 'fictional';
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

export const seasonApi = {
  create: async (body: CreateSeasonBody) =>
    (await api.post('/seasons', body)).data as ContestSeason,
  mine: async () => (await api.get('/seasons/me')).data as ContestSeason[],
  get: async (id: string) =>
    (await api.get(`/seasons/${id}`)).data as ContestSeason,
  update: async (id: string, body: UpdateSeasonBody) =>
    (await api.patch(`/seasons/${id}`, body)).data as ContestSeason,
  remove: async (id: string, keepMain: boolean) => {
    await api.delete(`/seasons/${id}`, {
      params: keepMain ? { keepMain: 'true' } : {},
    });
  },
  addNationalFinal: async (
    id: string,
    body: { countryCode: string; contest: ContestBody; baseUpdatedAt?: string },
  ) =>
    (await api.post(`/seasons/${id}/national-finals`, body)).data as {
      season: ContestSeason;
      contest: Contest;
    },
  removeNationalFinal: async (id: string, contestId: string) =>
    (await api.delete(`/seasons/${id}/national-finals/${contestId}`))
      .data as ContestSeason,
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
