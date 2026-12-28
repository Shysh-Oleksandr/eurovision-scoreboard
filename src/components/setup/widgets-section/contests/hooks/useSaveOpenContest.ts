import { useTranslations } from 'next-intl';
import { useCallback, useRef, useState } from 'react';

import {
  getContestThemePayload,
  parseContestYear,
  toastContestSaveError,
} from '../saveContest';

import { useUpdateContestMutation } from '@/api/contests';
import { attachLogo, toastLogoProblem } from '@/contestLogo/saveLogo';
import { computeCurrentSetupFingerprint } from '@/helpers/contestFingerprint';
import { buildContestSnapshotFromStores } from '@/helpers/contestSnapshot';
import { toast } from '@/helpers/toast';
import { useGeneralStore } from '@/state/generalStore';

/**
 * Save on the contest card when the signed-in user owns the loaded contest:
 * no dialog, it stores the setup, results, theme and the general info as they
 * are now (Edit details and Save as a new contest live in the card's ⋯ menu).
 */
export function useSaveOpenContest() {
  const t = useTranslations();
  const { mutateAsync: updateContest } = useUpdateContestMutation();
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);

  /** Resolves to whether the contest was saved. */
  const save = useCallback(async (): Promise<boolean> => {
    const { activeContest, settings } = useGeneralStore.getState();

    if (!activeContest || savingRef.current) return false;
    savingRef.current = true;
    setIsSaving(true);

    try {
      // Taken before the request: edits made while it runs stay unsaved.
      const snapshot = buildContestSnapshotFromStores();
      const fingerprint = computeCurrentSetupFingerprint();
      const year = parseContestYear(settings.contestYear);

      const updated = await updateContest({
        id: activeContest._id,
        name: settings.contestName.trim() || activeContest.name,
        description: settings.contestDescription.trim(),
        ...(year ? { year } : {}),
        ...(settings.hostingCountryCode
          ? { hostingCountryCode: settings.hostingCountryCode }
          : {}),
        ...getContestThemePayload(),
        snapshot,
      });

      // One whose upload failed when the contest was first saved.
      const logo = useGeneralStore.getState().draftLogo;
      const { contest, draft, problem } = await attachLogo(updated, logo);

      toastLogoProblem(problem, t);

      // Still the same contest (nothing else was loaded meanwhile).
      if (useGeneralStore.getState().activeContest?._id === contest._id) {
        useGeneralStore.setState({
          activeContest: contest,
          // Kept as it was when it failed again.
          draftLogo: draft && logo,
          loadedContestFingerprint: fingerprint,
        });
      }

      toast.success(
        t('widgets.contests.saveDialog.savedToast', {
          name: [contest.name, contest.year].filter(Boolean).join(' '),
        }),
      );

      return true;
    } catch (error) {
      toastContestSaveError(error, t);

      return false;
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }, [t, updateContest]);

  return { save, isSaving };
}
