import { create } from 'zustand';

import { playHaptic } from '@/native/haptics';
import { useConfirmationStore } from '@/state/confirmationStore';

export interface ConfirmationOptions {
  key: string;
  title: string;
  description?: string;
  type?: 'alert' | 'info' | 'danger';
  onConfirm: () => Promise<void> | void;
  /** The confirm button's words (default: Confirm). */
  confirmText?: string;
  /** A second way on, as a quieter button above the bar. */
  secondaryAction?: { text: string; onSelect: () => void };
}

interface ConfirmationState {
  currentConfirmation: ConfirmationOptions | null;
  setCurrentConfirmation: (confirmation: ConfirmationOptions | null) => void;
  confirm: (options: ConfirmationOptions) => boolean;
  closeModal: () => void;
  handleConfirm: (dontShowAgainChecked: boolean) => void;
  handleCancel: () => void;
  handleSecondary: () => void;
}

const useConfirmationStoreInternal = create<ConfirmationState>((set, get) => ({
  currentConfirmation: null,

  setCurrentConfirmation: (confirmation) => {
    set({ currentConfirmation: confirmation });
  },

  confirm: (options: ConfirmationOptions) => {
    const { shouldShowConfirmation } = useConfirmationStore.getState();

    if (shouldShowConfirmation(options.key)) {
      // A destructive or cautionary dialog is felt as it opens.
      if (options.type !== 'info') playHaptic({ id: 'warning' });
      get().setCurrentConfirmation(options);

      return false; // Modal will be shown
    }
    // Directly execute action if "don't show again" was selected
    options.onConfirm();

    return true; // Action was executed immediately
  },

  closeModal: () => {
    get().setCurrentConfirmation(null);
  },

  handleConfirm: (dontShowAgainChecked: boolean) => {
    const { currentConfirmation } = get();
    const { setDontShowAgain } = useConfirmationStore.getState();

    if (currentConfirmation) {
      const { key } = currentConfirmation;

      // Update the preference if "don't show again" was checked
      if (dontShowAgainChecked) {
        setDontShowAgain(key, true);
      }

      // Execute the action; onConfirm may queue another confirmation
      currentConfirmation.onConfirm();

      // Only close if a chained confirm() did not replace the current dialog
      if (get().currentConfirmation === currentConfirmation) {
        get().closeModal();
      }
    }
  },

  handleCancel: () => {
    get().closeModal();
  },

  handleSecondary: () => {
    const { currentConfirmation } = get();

    get().closeModal();
    currentConfirmation?.secondaryAction?.onSelect();
  },
}));

export const useConfirmation = () => {
  const {
    currentConfirmation,
    confirm,
    closeModal,
    handleConfirm,
    handleCancel,
    handleSecondary,
  } = useConfirmationStoreInternal();

  return {
    currentConfirmation,
    confirm,
    closeModal,
    handleConfirm,
    handleCancel,
    handleSecondary,
  };
};
