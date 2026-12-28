import type { useTranslations } from 'next-intl';

import { parseAxiosError } from '@/helpers/parseAxiosError';
import { toast } from '@/helpers/toast';
import { useGeneralStore } from '@/state/generalStore';
import type { Contest } from '@/types/contest';

/**
 * The theme a save stores with the contest: the custom theme if one is on,
 * else the built-in theme. Only sent together with a snapshot: a details-only
 * save never changes a contest's theme.
 */
export const getContestThemePayload = (): {
  themeId?: string;
  standardThemeId?: string;
} => {
  const { customTheme, themeYear } = useGeneralStore.getState();

  if (customTheme?._id) return { themeId: customTheme._id };

  return themeYear ? { standardThemeId: themeYear } : {};
};

/** A contest year as typed: a whole number from 1 to 9999, else null. */
export const parseContestYear = (value: string | number): number | null => {
  const text = String(value).trim();

  if (!/^\d{1,4}$/.test(text)) return null;
  const year = Number(text);

  return year >= 1 ? year : null;
};

/**
 * Whether saving over this contest would put another year in place of one
 * that already has a winner: likely a new contest started from an old one,
 * and the server keeps no earlier version to go back to.
 */
export const replacesFinishedYear = (
  saved: Pick<Contest, 'year' | 'winner'>,
  yearNow: string | number,
): boolean => {
  const year = parseContestYear(yearNow);

  return !!saved.winner && !!saved.year && year !== null && year !== saved.year;
};

/** Stage and country counts of a snapshot built from the stores. */
export const countSnapshotLineup = (snapshot: {
  setup?: { stages?: Array<{ participants?: string[] }> };
}): { stages: number; countries: number } => {
  const stages = snapshot.setup?.stages ?? [];
  const codes = new Set<string>();

  stages.forEach((stage) =>
    stage.participants?.forEach((code) => codes.add(code)),
  );

  return { stages: stages.length, countries: codes.size };
};

type Translate = ReturnType<typeof useTranslations>;

/**
 * What to say when a contest save fails: the server's contest limits in the
 * user's language (`contest_daily_limit` 429, `contest_too_large` 413), else
 * the server's message, else the generic failure.
 */
export const contestSaveErrorMessage = (
  error: unknown,
  t: Translate,
): string => {
  const data = (
    error as {
      response?: {
        data?: { code?: string; limit?: number; message?: unknown };
      };
    }
  )?.response?.data;

  if (data?.code === 'contest_daily_limit') {
    return t('widgets.contests.saveErrors.dailyLimit', {
      limit: data.limit ?? 200,
    });
  }
  if (data?.code === 'contest_too_large') {
    return t('widgets.contests.saveErrors.tooLarge');
  }

  return (
    (data?.message ? parseAxiosError(error) : '') ||
    t('widgets.contests.failedToSaveContest')
  );
};

export const toastContestSaveError = (error: unknown, t: Translate): void => {
  toast.error(contestSaveErrorMessage(error, t));
};
