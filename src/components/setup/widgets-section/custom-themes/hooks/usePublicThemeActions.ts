import { useTranslations } from 'next-intl';

import { useApplyCustomTheme } from './useApplyCustomTheme';

import {
  useToggleLikeThemeMutation,
  useToggleSaveThemeMutation,
} from '@/api/themes';
import { toastWithAction } from '@/components/common/ToastBody';
import { toast } from '@/helpers/toast';

export function usePublicThemeActions() {
  const t = useTranslations();
  const { mutateAsync: toggleLike } = useToggleLikeThemeMutation();
  const { mutateAsync: toggleSave } = useToggleSaveThemeMutation();
  const handleApply = useApplyCustomTheme();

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
        toast.success(t('widgets.themes.themeSavedSuccessfully'));
      } else if (!res.saved) {
        toastWithAction({
          message: t('confirm.savedThemeRemoved'),
          action: t('confirm.undo'),
          doneLabel: t('confirm.undone'),
          onAction: () => toggleSave(id),
        });
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || t('common.didntGoThrough'));
    }
  };

  return { handleLike, handleSave, handleApply };
}
