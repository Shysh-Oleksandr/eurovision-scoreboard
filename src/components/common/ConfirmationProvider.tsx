import React from 'react';

import { ConfirmationModal } from '@/components/common/Modal/ConfirmationModal';
import { useConfirmation } from '@/hooks/useConfirmation';

interface ConfirmationProviderProps {
  children: React.ReactNode;
}

export const ConfirmationProvider: React.FC<ConfirmationProviderProps> = ({
  children,
}) => {
  const { currentConfirmation, handleConfirm, handleCancel, handleSecondary } =
    useConfirmation();

  return (
    <>
      {children}
      {currentConfirmation && (
        <ConfirmationModal
          confirmation={currentConfirmation}
          onClose={handleCancel}
          onConfirm={handleConfirm}
          onSecondary={handleSecondary}
        />
      )}
    </>
  );
};
