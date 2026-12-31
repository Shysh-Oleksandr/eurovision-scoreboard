import { useCallback } from 'react';
import { create } from 'zustand';

import { playHaptic } from '@/native/haptics';
import { useConfirmationStore } from '@/state/confirmationStore';
import { useSurfaceTheme } from '@/theme/surfaceTheme';

export interface ConfirmationOptions {
  key: string;
  /** What will happen, as a question ("End this show?"). */
  title: string;
  /** What is lost, and what stays. */
  description?: string;
  /**
   * `danger`: deletes for good. A red button, Enter doesn't press it, and it
   * always asks.
   */
  type?: 'danger';
  /** Ask every time: no "Don't ask again". `danger` always does. */
  alwaysAsk?: boolean;
  /** Ask only the first time on this device (something to know, not to weigh). */
  once?: boolean;
  onConfirm: () => Promise<void> | void;
  /** The confirm button names the action ("Delete contest"), never Confirm. */
  confirmText: string;
  /** The way back (default Cancel), where Cancel could mean either choice. */
  cancelText?: string;
  /** A second way on, between Cancel and the main button. */
  secondaryAction?: { text: string; onSelect: () => void };
  /**
   * The theme to draw in; defaults to the theme of the modal that asks. The
   * dialog itself is mounted at the app's root (`ConfirmationProvider`).
   */
  dataTheme?: string;
}

/** Offers "Don't ask again", and a yes to it counts. */
export const canStopAsking = ({ type, alwaysAsk }: ConfirmationOptions) =>
  type !== 'danger' && !alwaysAsk;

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

    if (!canStopAsking(options) || shouldShowConfirmation(options.key)) {
      // A destructive dialog is felt as it opens.
      if (options.type === 'danger') playHaptic({ id: 'warning' });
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
      if (dontShowAgainChecked || currentConfirmation.once) {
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
    confirm: ask,
    closeModal,
    handleConfirm,
    handleCancel,
    handleSecondary,
  } = useConfirmationStoreInternal();
  const dataTheme = useSurfaceTheme();
  const confirm = useCallback(
    (options: ConfirmationOptions) =>
      ask({ ...options, dataTheme: options.dataTheme ?? dataTheme }),
    [ask, dataTheme],
  );

  return {
    currentConfirmation,
    confirm,
    closeModal,
    handleConfirm,
    handleCancel,
    handleSecondary,
  };
};
