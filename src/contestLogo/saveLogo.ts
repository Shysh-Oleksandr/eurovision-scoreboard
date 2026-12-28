import type { useTranslations } from 'next-intl';

import { putDraftImage, readDraftImage } from './draftImages';
import type { DraftLogo, LogoDisplay, LogoValue } from './model';

import { api } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import { queryKeys } from '@/api/queryKeys';
import { toast } from '@/helpers/toast';
import { useGeneralStore } from '@/state/generalStore';
import { useNextYearStore } from '@/state/nextYearStore';
import type { Contest } from '@/types/contest';

/** A logo that isn't the contest's own yet. */
export type LogoToSend = Exclude<LogoValue, { kind: 'saved' }>;

/** The logo to send no longer exists: its contest or its image is gone. */
export class LogoGoneError extends Error {}

const refreshContests = (contest: Contest): Contest => {
  queryClient.setQueryData(queryKeys.user.contestById(contest._id), contest);
  [
    queryKeys.user.contests(),
    queryKeys.user.savedContests(),
    ['public', 'contests'],
  ].forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));

  return contest;
};

const fileOf = (dataUrl: string): File => {
  const [head, body] = dataUrl.split(',');
  const type = /^data:([^;]+)/.exec(head)?.[1] ?? 'image/png';
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));

  return new File([bytes], `logo.${type.split('/')[1]}`, { type });
};

const uploadLogo = async (
  id: string,
  dataUrl: string,
  display: LogoDisplay,
): Promise<Contest> => {
  const form = new FormData();

  form.append('file', fileOf(dataUrl));
  form.append('display', JSON.stringify(display));
  const { data } = await api.post(`/contests/${id}/logo`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

  return refreshContests(data as Contest);
};

const copyLogo = async (
  id: string,
  { fromContestId, display }: Extract<DraftLogo, { kind: 'copy' }>,
): Promise<Contest> => {
  let contest: Contest;

  try {
    const { data } = await api.post(`/contests/${id}/logo/copy`, {
      from: fromContestId,
    });

    contest = data as Contest;
  } catch (error) {
    const { response } = error as { response?: { status?: number } };

    throw response?.status === 404 ? new LogoGoneError() : error;
  }
  // "Show the contest name" changed since: the copy has the source's.
  if (
    contest.logoDisplay &&
    contest.logoDisplay.showName !== display?.showName
  ) {
    const { data } = await api.patch(`/contests/${id}`, {
      // Sent along: a details-only save would clear a missing description.
      description: contest.description ?? '',
      logoShowName: display?.showName ?? null,
    });

    contest = data as Contest;
  }

  return refreshContests(contest);
};

/** Gives a saved contest this logo; answers with the contest as it is now. */
export const sendLogo = async (
  id: string,
  logo: LogoToSend,
): Promise<Contest> => {
  if (logo.kind === 'copy') return copyLogo(id, logo);
  const dataUrl =
    logo.kind === 'picked' ? logo.dataUrl : await readDraftImage(logo.key);

  if (!dataUrl) throw new LogoGoneError();

  return uploadLogo(id, dataUrl, logo.display);
};

export const clearLogo = async (id: string): Promise<Contest> => {
  const { data } = await api.delete(`/contests/${id}/logo`);

  return refreshContests(data as Contest);
};

/** Sent as it is: the library card crops it (docs/contest-logo.md §1). */
export const sendBanner = async (id: string, file: File): Promise<Contest> => {
  const form = new FormData();

  form.append('file', file);
  const { data } = await api.post(`/contests/${id}/banner`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

  return refreshContests(data as Contest);
};

export const clearBanner = async (id: string): Promise<Contest> => {
  const { data } = await api.delete(`/contests/${id}/banner`);

  return refreshContests(data as Contest);
};

/** What the Logo field holds as something this device can keep. */
export const toDraftLogo = async (logo: LogoToSend): Promise<DraftLogo> =>
  logo.kind === 'picked'
    ? {
        kind: 'image',
        key: await putDraftImage(logo.dataUrl, [
          useGeneralStore.getState().draftLogo,
          useNextYearStore.getState().chain?.lastLogo,
        ]),
        display: logo.display,
      }
    : logo;

export interface AttachedLogo {
  contest: Contest;
  /** Still to send: the upload failed, the next save tries again. */
  draft: DraftLogo | null;
  problem: 'gone' | 'failed' | null;
}

/**
 * Gives a contest that was just saved its logo. The contest is safe by
 * then, so this never throws: a logo that couldn't be sent stays on the
 * device for the next save.
 */
export const attachLogo = async (
  contest: Contest,
  logo: LogoToSend | null,
): Promise<AttachedLogo> => {
  if (!logo) return { contest, draft: null, problem: null };

  try {
    return {
      contest: await sendLogo(contest._id, logo),
      draft: null,
      problem: null,
    };
  } catch (error) {
    if (error instanceof LogoGoneError) {
      return { contest, draft: null, problem: 'gone' };
    }

    return { contest, draft: await toDraftLogo(logo), problem: 'failed' };
  }
};

export const toastLogoProblem = (
  problem: AttachedLogo['problem'],
  t: ReturnType<typeof useTranslations>,
) => {
  if (problem === 'gone') toast.warning(t('contestLogo.gone'));
  if (problem === 'failed') toast.error(t('contestLogo.notUploaded'));
};
