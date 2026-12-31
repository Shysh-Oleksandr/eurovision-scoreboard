import { useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';

import { Checkbox } from '../Checkbox';

import Dialog from './Dialog';

import {
  canStopAsking,
  type ConfirmationOptions,
} from '@/hooks/useConfirmation';

interface ConfirmationModalProps {
  confirmation: ConfirmationOptions;
  onClose: () => void;
  onConfirm: (dontShowAgain: boolean) => void;
  onSecondary: () => void;
}

/** The question `useConfirmation` asks (DESIGN.md "Confirmations"). */
export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  confirmation,
  onClose,
  onConfirm,
  onSecondary,
}) => {
  const t = useTranslations('confirm');
  const [dontAskAgain, setDontAskAgain] = useState(false);
  const { type, secondaryAction, once } = confirmation;
  const isDanger = type === 'danger';

  // A chained question starts with an empty box.
  useEffect(() => setDontAskAgain(false), [confirmation]);

  // Enter confirms, as a dialog's default button does (a restart asked for
  // from the keyboard: R, then Enter). Not for danger dialogs, and not while
  // keyboard focus sits on a button or the checkbox, which take it.
  const confirmRef = useRef(() => onConfirm(dontAskAgain));

  confirmRef.current = () => onConfirm(dontAskAgain);

  useEffect(() => {
    if (isDanger) return undefined;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.repeat || event.isComposing) return;

      const target = event.target as Element | null;

      if (
        target?.closest?.('button, a[href], input[type="checkbox"]') &&
        target.matches(':focus-visible')
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      confirmRef.current();
    };

    // Capture: ahead of a field's own Enter, which would ask again.
    window.addEventListener('keydown', onKeyDown, true);

    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isDanger]);

  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={confirmation.title}
      text={confirmation.description}
      // Confirmations can be raised from any modal (the editor 1002, the load
      // dialog 1110, sign-in 1120); always sit above them.
      overlayClassName="!z-[1130]"
      dataTheme={confirmation.dataTheme}
      cancel={
        confirmation.cancelText ? { label: confirmation.cancelText } : undefined
      }
      secondary={
        secondaryAction && {
          label: secondaryAction.text,
          onClick: onSecondary,
        }
      }
      action={{
        label: confirmation.confirmText,
        onClick: () => onConfirm(dontAskAgain),
        tone: type,
      }}
    >
      {canStopAsking(confirmation) && !once && (
        <Checkbox
          id="confirmation"
          label={t('dontAskAgain')}
          checked={dontAskAgain}
          onChange={(e) => setDontAskAgain(e.target.checked)}
        />
      )}
    </Dialog>
  );
};
