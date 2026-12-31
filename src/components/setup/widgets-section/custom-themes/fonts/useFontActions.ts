import { useTranslations } from 'next-intl';

import { useDeleteFontMutation, useUpdateFontMutation } from '@/api/fonts';
import { toastAxiosError } from '@/helpers/parseAxiosError';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import type { Font } from '@/types/font';

interface UseFontActionsOptions {
  onChanged: (font: Font) => void;
  onDeleted: (id: string) => void;
}

/** What can be done to one of your fonts, from its menu or its own screen. */
export function useFontActions({
  onChanged,
  onDeleted,
}: UseFontActionsOptions) {
  const t = useTranslations('widgets.themes.fonts');
  const { confirm } = useConfirmation();
  const updateFont = useUpdateFontMutation();
  const deleteFont = useDeleteFontMutation();

  const update = async (
    font: Font,
    patch: Omit<Parameters<typeof updateFont.mutateAsync>[0], 'id'>,
  ) => {
    try {
      onChanged(await updateFont.mutateAsync({ id: font._id, ...patch }));
    } catch (error) {
      toastAxiosError(error);
    }
  };

  const setShared = (font: Font, shared: boolean) => {
    if (!shared) {
      void update(font, { isPublic: false });

      return;
    }
    // The confirmation doubles as the licence consent.
    confirm({
      key: 'publish-font',
      alwaysAsk: true,
      title: t('publishTitle'),
      description: t('publishDescription'),
      confirmText: t('share'),
      onConfirm: () => update(font, { isPublic: true, licenseAccepted: true }),
    });
  };

  const remove = (font: Font) => {
    const run = async (force: boolean) => {
      try {
        await deleteFont.mutateAsync({ id: font._id, force });
        toast.success(t('deletedSuccessfully'));
        onDeleted(font._id);
      } catch (error: any) {
        if (force || error?.response?.status !== 409) {
          toastAxiosError(error);

          return;
        }
        confirm({
          key: 'delete-font-in-use',
          type: 'danger',
          title: t('deleteInUseTitle'),
          description: t('deleteInUseDescription', {
            count: Number(error.response.data?.usedByThemesCount) || 1,
          }),
          confirmText: t('delete'),
          onConfirm: () => run(true),
        });
      }
    };

    confirm({
      key: 'delete-font',
      type: 'danger',
      title: t('deleteTitle', { name: font.name }),
      description: t('deleteDescription'),
      confirmText: t('delete'),
      onConfirm: () => run(false),
    });
  };

  return {
    update,
    setShared,
    remove,
    isBusy: updateFont.isPending || deleteFont.isPending,
  };
}
