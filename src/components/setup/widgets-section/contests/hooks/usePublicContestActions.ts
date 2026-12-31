import { useTranslations } from 'next-intl';

import {
  useToggleLikeContestMutation,
  useToggleSaveContestMutation,
} from '@/api/contests';
import { toastWithAction } from '@/components/common/ToastBody';
import { toast } from '@/helpers/toast';

export function usePublicContestActions() {
  const t = useTranslations();
  const { mutateAsync: toggleLike } = useToggleLikeContestMutation();
  const { mutateAsync: toggleSave } = useToggleSaveContestMutation();

  const handleLike = async (id: string) => {
    try {
      // The thumb's own state confirms it.
      await toggleLike(id);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('common.didntGoThrough'));
    }
  };

  const handleSave = async (id: string, savedByMe: boolean) => {
    try {
      const res = await toggleSave(id);

      if (!savedByMe) {
        toast.success(t('widgets.contests.contestSavedSuccessfully'));
      } else if (!res.saved) {
        toastWithAction({
          message: t('confirm.savedContestRemoved'),
          action: t('confirm.undo'),
          doneLabel: t('confirm.undone'),
          onAction: () => toggleSave(id),
        });
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('common.didntGoThrough'));
    }
  };

  return { handleLike, handleSave };
}
