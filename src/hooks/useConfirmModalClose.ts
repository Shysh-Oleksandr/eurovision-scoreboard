import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { useConfirmation } from '@/hooks/useConfirmation';

type UseConfirmModalCloseOptions = {
  onClose: () => void;
  confirmKey: string;
  title: string;
  description?: string;
  /** The closing modal's own `dataTheme`: this hook runs outside of it. */
  dataTheme?: string;
};

export function useConfirmModalClose({
  onClose,
  confirmKey,
  title,
  description,
  dataTheme,
}: UseConfirmModalCloseOptions) {
  const { confirm } = useConfirmation();
  const t = useTranslations('confirm');

  const onClickOutside = useCallback(() => {
    confirm({
      key: confirmKey,
      title,
      description,
      confirmText: t('closeUnsaved'),
      cancelText: t('keepEditing'),
      onConfirm: onClose,
      dataTheme,
    });
  }, [confirm, confirmKey, title, description, onClose, dataTheme, t]);

  return { onClickOutside };
}
