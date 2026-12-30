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

  const onClickOutside = useCallback(() => {
    confirm({
      key: confirmKey,
      type: 'alert',
      title,
      description,
      onConfirm: onClose,
      dataTheme,
    });
  }, [confirm, confirmKey, title, description, onClose, dataTheme]);

  return { onClickOutside };
}
